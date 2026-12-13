-- Visit log schema: the current state of Supabase project "majd-cloud" (eu-central-1), in one file.
-- It replaces reading the five applied migrations in order (visits_log, visits_people_only,
-- visits_engagement_leads, visits_channels_self_id, drop_leftovers). The parked content tables from
-- portfolio_schema were dropped on 2026-12-13; the site's content lives in src/data/content.json.
-- Written from the live database on 2026-12-13. Safe to re-run: every statement is create-or-replace or guarded.
-- Used by netlify/edge-functions/visit-log.ts (insert) and visit-engage.ts (record_engagement, record_lead).

-- 1. Raw page views. The edge function inserts with the publishable key; nobody can read through the API.
create table if not exists public.visits (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  path text not null,
  query text,
  ref text,
  utm_source text, utm_medium text, utm_campaign text, utm_content text, utm_term text,
  referrer text,
  user_agent text,
  accept_language text,
  platform text,
  mobile boolean,
  is_bot boolean not null default false,
  ip inet,
  country text, country_name text, region text, city text, postal_code text,
  latitude double precision, longitude double precision, timezone text,
  org text,                -- IPinfo network owner, e.g. "AS1680 Cellcom"
  hostname text,           -- IPinfo reverse DNS
  ipinfo jsonb,
  -- engagement beacon (record_engagement)
  seconds integer,
  scroll_pct smallint,
  actions text[],
  -- "Hiring? Let's talk" card (record_lead)
  lead_email text, lead_name text, lead_company text
);
create index if not exists visits_created_at_idx on public.visits (created_at desc);
create index if not exists visits_ip_idx on public.visits (ip);
alter table public.visits enable row level security;
grant insert on public.visits to anon;
drop policy if exists "edge function inserts visits" on public.visits;
create policy "edge function inserts visits" on public.visits for insert to anon with check (true);

-- 2. Tagged links (?ref=<tag>). A row only gives a tag a label in `leads`; any tag works without one.
create table if not exists public.ref_links (
  tag text primary key,
  who text not null,
  company text,
  sent_on date default current_date,
  note text,
  link text
);
alter table public.ref_links enable row level security;
insert into public.ref_links (tag, who, link) values
  ('linkedin', 'LinkedIn profile', 'https://www.majd.cloud/?ref=linkedin'),
  ('linkedin-post', 'LinkedIn posts', 'https://www.majd.cloud/?ref=linkedin-post'),
  ('github', 'GitHub profile', 'https://www.majd.cloud/?ref=github'),
  ('cv', 'CV', 'https://www.majd.cloud/?ref=cv'),
  ('email', 'Email signature', 'https://www.majd.cloud/?ref=email'),
  ('apply', 'Job applications', 'https://www.majd.cloud/?ref=apply')
on conflict (tag) do nothing;

-- 3. Who a visit is: 'person', 'bot' or 'data centre' (cloud hosts, VPNs).
create or replace function public.visit_kind(v public.visits)
 returns text language sql immutable set search_path to ''
as $function$
  select case
    when v.is_bot or v.accept_language is null or v.user_agent !~* '^mozilla/5\.0 \(' then 'bot'
    when coalesce(v.org, '') ~* '(amazon|google|microsoft|digitalocean|hetzner|ovh|linode|akamai|cloudflare|oracle|alibaba|tencent|hostroyale|contabo|vultr|choopa|m247|datacamp|leaseweb|scaleway|host|datacenter|data center|server|cloud|vps|dedicated|dc\M|\msrv\M|glesys|internet vikings|techties|erneuerbare|shesternin|yandex|meta platforms|ispexchange|fiba|custodian)'
      or coalesce(v.hostname, '') ~* '(compute|ec2|cloud|server|host|vps)' then 'data centre'
    else 'person'
  end
$function$;
revoke execute on function public.visit_kind(public.visits) from public, anon, authenticated;

-- 4. Keep only visits with value: people, real pages, no reload of the same page from the same IP within 30 minutes.
create or replace function public.keep_valuable_visit()
 returns trigger language plpgsql security definer set search_path to ''
as $function$
begin
  if public.visit_kind(new) <> 'person' then return null; end if;
  if not (new.path = '/' or new.path ~ '^/(privacy|thanks)/$' or new.path ~ '^/work/[a-z0-9-]+/$' or new.path ~ '^/writing/([a-z0-9-]+/)?$') then return null; end if;
  if exists (select 1 from public.visits v where v.ip = new.ip and v.path = new.path and v.created_at > now() - interval '30 minutes') then return null; end if;
  return new;
end
$function$;
revoke execute on function public.keep_valuable_visit() from public, anon, authenticated;
drop trigger if exists keep_valuable_visit on public.visits;
create trigger keep_valuable_visit before insert on public.visits for each row execute function public.keep_valuable_visit();

-- 5. Engagement beacon (POST /_v): seconds visible, scroll depth, tracked links, onto the latest matching visit.
create or replace function public.record_engagement(p_ip inet, p_path text, p_seconds integer, p_scroll integer, p_actions text[])
 returns void language sql security definer set search_path to ''
as $function$
  update public.visits v set
    seconds = greatest(coalesce(v.seconds, 0), least(coalesce(p_seconds, 0), 3600)),
    scroll_pct = greatest(coalesce(v.scroll_pct, 0), least(greatest(coalesce(p_scroll, 0), 0), 100)),
    actions = (select array_agg(distinct a) from unnest(coalesce(v.actions, '{}') || coalesce(p_actions[1:20], '{}')) a where a ~ '^[a-z0-9-]{1,40}$')
  where v.id = (select id from public.visits where ip = p_ip and path = p_path and created_at > now() - interval '2 hours' order by created_at desc limit 1)
$function$;
revoke execute on function public.record_engagement(inet, text, integer, integer, text[]) from public, authenticated;
grant execute on function public.record_engagement(inet, text, integer, integer, text[]) to anon;

-- 6. Lead card submission, onto the visitor's latest visit (same page preferred).
-- p_role is accepted and ignored, so callers that still send it keep working.
create or replace function public.record_lead(p_ip inet, p_path text, p_email text, p_name text, p_company text, p_role text default null)
 returns void language sql security definer set search_path to ''
as $function$
  update public.visits v set
    lead_email = left(nullif(trim(p_email), ''), 200),
    lead_name = left(nullif(trim(p_name), ''), 100),
    lead_company = left(nullif(trim(p_company), ''), 120),
    actions = (select array_agg(distinct a) from unnest(coalesce(v.actions, '{}') || array['intro-sent']) a)
  where v.id = (select id from public.visits where ip = p_ip and created_at > now() - interval '6 hours' order by (path = p_path) desc, created_at desc limit 1)
    and p_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
$function$;
revoke execute on function public.record_lead(inet, text, text, text, text, text) from public, authenticated;
grant execute on function public.record_lead(inet, text, text, text, text, text) to anon;

-- 7. Channel of a visit: its ?ref= tag, else the referring site mapped to a channel.
create or replace function public.visit_source(p_tag text, p_referrer text)
 returns text language sql immutable set search_path to ''
as $function$
  select coalesce(p_tag, case
    when p_referrer is null or p_referrer ~ '^https?://(www\.)?majd\.cloud' then 'direct'
    when p_referrer ~* 'linkedin\.com|lnkd\.in' then 'linkedin'
    when p_referrer ~* 'github\.com' then 'github'
    when p_referrer ~* '(google|bing|duckduckgo|yahoo|yandex|ecosia|brave)\.' then 'search'
    when p_referrer ~* '://(t\.co|x\.com|twitter\.com)' then 'x'
    when p_referrer ~* 'facebook\.com|instagram\.com|whatsapp' then 'meta'
    else regexp_replace(p_referrer, '^https?://(www\.)?([^/:]+).*$', '\2') end)
$function$;

-- 8. Views for the Supabase table editor (security_invoker: they read with the caller's rights, so not through the API).
create or replace view public.visit_log with (security_invoker = true) as
select to_char(created_at at time zone 'Asia/Jerusalem', 'YYYY-MM-DD HH24:MI') as "time",
  path as page,
  coalesce(ref, utm_source) as tag,
  nullif(regexp_replace(referrer, '^https?://(www\.)?([^/:]+).*$', '\2'), 'majd.cloud') as came_from,
  regexp_replace(org, '^AS\d+\s+', '') as company,
  concat_ws(', ', city, country) as place,
  concat_ws(' ',
    case when user_agent ~* 'iphone|ipad' then 'iOS' when user_agent ~* 'android' then 'Android'
         when user_agent ~* 'windows' then 'Windows' when user_agent ~* 'mac os' then 'Mac'
         when user_agent ~* 'linux' then 'Linux' end,
    case when mobile then 'phone' else 'desktop' end) as device,
  count(*) over (partition by ip) as views_from_ip,
  id
from public.visits v
order by created_at desc;

-- one line per business network; telecoms and ISPs hidden
create or replace view public.visitor_orgs with (security_invoker = true) as
select company, count(*) as views,
  string_agg(distinct place, ' | ') as places,
  string_agg(distinct tag, ', ') as tags,
  max("time") as last_seen
from public.visit_log
where company !~* '(telecom|telekom|telecomunica|telefonica|vodafone|orange|verizon|comcast|at&t|t-mobile|bezeq|cellcom|partner|hot-net|hotnet|012|golan|unicom|china telecom|mobile|wireless|broadband|cable|isp|internet|online|net\M|link\M|a1\M|unitary|federal|bt\M|sky|virgin|charter|spectrum|cox)'
group by company
order by max("time") desc;

-- one line per visitor (IP), scored: email 30, channel 5, contact form 20, CV 8, contact/email 6,
-- LinkedIn/GitHub 4, 3 per case study, 1 per page (max 6), 2 per minute (max 10), scroll >= 75% 3
create or replace view public.leads with (security_invoker = true) as
with per as (
  select v.ip,
    min(v.created_at) as first_seen,
    max(v.created_at) as last_seen,
    public.visit_source(
      (array_agg(coalesce(v.ref, v.utm_source) order by v.created_at) filter (where coalesce(v.ref, v.utm_source) is not null))[1],
      (array_agg(v.referrer order by v.created_at) filter (where v.referrer is not null and v.referrer !~ '^https?://(www\.)?majd\.cloud'))[1]) as source,
    (array_agg(v.lead_email order by v.created_at desc) filter (where v.lead_email is not null))[1] as email,
    (array_agg(v.lead_name order by v.created_at desc) filter (where v.lead_name is not null))[1] as name,
    (array_agg(v.lead_company order by v.created_at desc) filter (where v.lead_company is not null))[1] as their_company,
    max(regexp_replace(v.org, '^AS\d+\s+', '')) as network,
    max(concat_ws(', ', v.city, v.country)) as place,
    count(*) as pages,
    array_agg(distinct regexp_replace(v.path, '^/work/([^/]+)/$', '\1')) filter (where v.path like '/work/%') as case_studies,
    coalesce(sum(v.seconds), 0) as seconds,
    coalesce(max(v.scroll_pct)::integer, 0) as max_scroll,
    (select array_agg(distinct a.a) from public.visits x, lateral unnest(x.actions) a(a) where x.ip = v.ip) as actions
  from public.visits v
  group by v.ip
), scored as (
  select per.*,
    case when email is not null then 30 else 0 end
    + case when source <> all (array['direct', 'search']) then 5 else 0 end
    + least(pages, 6) + 3 * coalesce(cardinality(case_studies), 0) + least(seconds / 60, 10) * 2
    + case when max_scroll >= 75 then 3 else 0 end
    + case when 'contact-form-sent' = any (actions) then 20 else 0 end
    + case when 'cv-download' = any (actions) then 8 else 0 end
    + case when actions && array['contact-click', 'email-click'] then 6 else 0 end
    + case when actions && array['linkedin-click', 'github-click'] then 4 else 0 end as score
  from per
)
select case when s.score >= 20 then 'hot' when s.score >= 8 then 'warm' else 'cold' end as heat,
  s.score, s.name, s.email, s.their_company,
  coalesce(r.who, s.source) as source,
  s.network, s.place, s.pages, s.case_studies,
  round(s.seconds::numeric / 60.0, 1) as minutes,
  s.max_scroll, s.actions,
  to_char(s.first_seen at time zone 'Asia/Jerusalem', 'YYYY-MM-DD HH24:MI') as first_seen,
  to_char(s.last_seen at time zone 'Asia/Jerusalem', 'YYYY-MM-DD HH24:MI') as last_seen,
  s.ip
from scored s
left join public.ref_links r on r.tag = s.source
order by s.score desc, s.last_seen desc;

-- visitors, hot and warm leads and emails per channel
create or replace view public.channels with (security_invoker = true) as
select source, count(*) as visitors,
  count(*) filter (where heat = 'hot') as hot,
  count(*) filter (where heat = 'warm') as warm,
  count(*) filter (where email is not null) as left_email,
  round(avg(minutes), 1) as avg_minutes,
  max(last_seen) as last_seen
from public.leads
group by source
order by count(*) filter (where heat = 'hot') desc, count(*) filter (where heat = 'warm') desc, count(*) desc;

-- 9. Retention: visit rows older than 12 months are deleted nightly (pg_cron).
select cron.schedule('visits-retention', '17 3 * * *', $$delete from public.visits where created_at < now() - interval '12 months'$$);
