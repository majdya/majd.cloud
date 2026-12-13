---
title: A visit log that keeps only people
summary: How this site logs page views on the server with a Netlify edge function, and lets a Postgres trigger drop bots, scanners and reloads before anything is stored.
date: 2026-12-13
tags: [Netlify Edge Functions, PostgreSQL, Supabase, Row Level Security, TypeScript]
---

This site is a static Astro build on Netlify. It runs Umami for page counts and button clicks, which is the one third-party script it loads. I also wanted a record of each visit that I could query: which page, where the visitor came from, and roughly which network they were on. And I wanted it without adding another script, another cookie or another request to the page.

The first version logged everything, and a lot of what it logged was noise: crawlers, uptime checks, link-preview fetchers, and scanners probing for `/.env` and `/.git/config`. This post is about how the second version keeps only rows worth reading.

## The shape

There are three parts, and each one has a single job:

1. **A Netlify edge function** runs in front of every page request. It lets the page through untouched and decides whether the request is worth sending to the database at all.
2. **A Postgres trigger** in Supabase decides whether the row is worth keeping. A trigger that returns `null` cancels the insert.
3. **A few read-only views** turn the raw table into something I can scan in the Supabase table editor.

## 1. The edge function never slows the page

The function asks Netlify for the static page first and returns it straight away. The database write happens after the response has gone out, through `waitUntil`, so a slow insert never delays a visitor:

```ts
export default async (request: Request, context: Context) => {
  if (!shouldLog(request, hosts)) return; // static page, untouched
  const res = await context.next();
  if (isPage(res)) {
    context.waitUntil(log(request, context).catch(console.error));
  }
  return res;
};

export const config = {
  path: "/*",
  excludedPath: ["/_astro/*", "/.netlify/*"],
  onError: "bypass",
};
```

`onError: "bypass"` matters as much as the logging. If the function itself throws, Netlify serves the page as if the function didn't exist. A bug in analytics should never take the site down.

`shouldLog` is a set of cheap checks that run before anything else:

- only `GET` requests on the production hosts, so deploy previews and local dev log nothing;
- no paths that look like files (`sitemap.xml`, `favicon.svg`);
- no prefetches (`Purpose: prefetch` or `Sec-Purpose`);
- only requests that accept HTML.

`isPage` adds one more filter after the response exists: only a `200` with an HTML content type counts. That one check removes every scanner hit, because `/.env` and `/phpinfo` are 404s on a static site.

## 2. An insert-only key

The function writes through Supabase's REST API with a publishable key. Row level security on the table allows that key to insert and nothing else:

```sql
alter table public.visits enable row level security;
grant insert on public.visits to anon;
create policy "edge function inserts visits" on public.visits
  for insert to anon with check (true);
```

There is no select policy, so even if the key leaks, nobody can read a single row with it. The key lives in a Netlify environment variable, not in the repository, because an insert-only key still lets a stranger post fake visits.

## 3. The database decides what to keep

I could have put all the filtering in the edge function. I put the "is this a person?" decision in the database instead, for two reasons. It's one rule for every writer, so a second function or a manual import goes through the same filter. And I can tighten the rule with a migration, without a site deploy.

The trigger runs before each insert and cancels the ones that aren't worth keeping:

```sql
create or replace function public.keep_valuable_visit()
 returns trigger language plpgsql
 security definer set search_path to ''
as $$
begin
  -- people only
  if public.visit_kind(new) <> 'person' then return null; end if;
  -- pages the site has (the full list is longer)
  if not (new.path = '/' or new.path ~ '^/work/[a-z0-9-]+/$')
    then return null; end if;
  -- no reload of the same page from the same IP within 30 minutes
  if exists (select 1 from public.visits v
             where v.ip = new.ip and v.path = new.path
               and v.created_at > now() - interval '30 minutes')
    then return null; end if;
  return new;
end $$;

create trigger keep_valuable_visit before insert on public.visits
  for each row execute function public.keep_valuable_visit();
```

`visit_kind` labels a row `bot`, `data centre` or `person`:

- **Bot** if the user agent matches a list of crawler and tool names, if it doesn't start with `Mozilla/5.0 (`, or if there's no `Accept-Language` header. Every mainstream browser sends one; many scripts don't.
- **Data centre** if the IP's network owner or reverse-DNS name looks like a cloud or hosting provider. A person reading a portfolio is rarely browsing from a server rack.
- **Person** otherwise.

The path check keeps only pages the site actually has, and the last check drops a reload of the same page from the same IP within 30 minutes.

## Reading it

The raw table has more than 30 columns. Day to day I read views instead: `visit_log` with one short line per visit (time, page, source, network, place, device), and `visitor_orgs` with one line per network, with consumer ISPs and mobile carriers hidden. Both are `security_invoker` views, so they run with the caller's rights and are no more readable through the API than the table is. A nightly `pg_cron` job deletes rows older than 12 months.

## Trade-offs

These are heuristics, and they fail in known directions:

- Someone browsing through a VPN or a corporate proxy in a cloud region is labelled "data centre" and dropped. I accept losing a few real visits to keep the log clean.
- Deduplicating by IP merges people behind one office network into one visit per page per half hour.
- The bot and hosting lists are regular expressions that need occasional updates. Because they live in one SQL function, that's a single migration.

Everything the site collects is listed on the [privacy page](/privacy/). The full schema, re-runnable in one file, is in the site's repository.
