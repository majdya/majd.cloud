# majd.cloud

Personal portfolio of Majd Yaqub, built with [Astro](https://astro.build). Mobile first, static output, hosted on Netlify.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```

## Edit your content

All content lives in one file: `src/data/content.json` (SEO, profile, case studies, expertise, experience, education, AI workflow). Each case study has a `confirm` list of evidence still missing; it shows in `/admin` only, never on the site. Empty `cvUrl`, `email` or `linkedinUrl` hide their buttons.

The easy way: run `npm run dev` and open **http://localhost:4321/admin**. Edit, reorder, add or remove items, then press **Save changes**. That writes `content.json`; commit and push it to publish.

The editor only works on your machine. The deployed site is static and has no way to write content.

Experience dates are `YYYY-MM`; leave `end` empty for a current role. The timeline sorts newest first by start date.

## Where content comes from

Pages call `loadContent()` from `src/lib/content.ts`. It picks a **content source** by the `CONTENT_SOURCE` environment variable, checks the result against the shared schema in `src/lib/content-types.ts`, and fails the build with a clear message if anything is missing.

| `CONTENT_SOURCE` | Reads from | Needs |
| --- | --- | --- |
| `json` (default) | `src/data/content.json` | nothing |
| `supabase` | one JSONB row in `public.site_content` | `SUPABASE_URL`, `SUPABASE_ANON_KEY` |
| `mongo` | one document in `site_content` | `npm install mongodb`, `MONGODB_URI` |

Every source returns the same document as `content.json`, so switching is a data move, not a code change. See `.env.example` for all settings.

### Switching to Supabase or MongoDB

1. Create the table or collection. The SQL and document shape are at the top of `src/lib/sources/supabase.ts` and `src/lib/sources/mongo.ts`.
2. Copy the current `src/data/content.json` into it as the `main` document.
3. In Netlify, set `CONTENT_SOURCE` and the source's variables under Site configuration > Environment variables, then redeploy.
4. Add a Netlify build hook and call it whenever content changes in the database, because the site is static and only reads content at build time.

`/admin` still edits the JSON file. Once a database is the source, edit there (the Supabase table editor, for example), or point `/admin` at it as a follow-up.

### Adding another source

Write a `ContentSource` (a `name` and an async `load()` that returns `Content`) in `src/lib/sources/`, then register it in the `SOURCES` map in `src/lib/content.ts`. Pages and types stay the same.

## Analytics

Visits are counted with [Umami Cloud](https://cloud.umami.is) (cookieless, so no consent banner). It is the site's only third-party request. The script loads only in production builds with a website ID, never in `npm run dev` or on `/admin`, and it counts visits on www.majd.cloud only, so deploy previews send nothing.

To turn it on, set `PUBLIC_UMAMI_WEBSITE_ID` in `netlify.toml` (or in Netlify's environment variables, which win) and redeploy.

Custom events, under Events in Umami:

| Event | When | Property |
| --- | --- | --- |
| `contact-click` | Contact link in the nav, dock, hero or footer | `location` |
| `contact-form-sent` | The contact form sent successfully | `topic` |
| `case-studies-click` | Hero "Case studies" button | `location` |
| `case-study-open` | A case study card | `slug` |
| `post-open` | A Writing post card on the home page or /writing/ | `slug`, `location` |
| `linkedin-click`, `github-click`, `email-click` | Those links anywhere | `location` |
| `cv-download` | CV link (shows when `cvUrl` is set) | `location` |

To track another link, add `data-umami-event="name"` and optional `data-umami-event-<prop>="value"` attributes.

## Link previews and search

Every page has a canonical URL, a description, Open Graph and Twitter card tags, and a 1200×630 share image, so links look right on LinkedIn, Slack, WhatsApp and X. The home page also carries JSON-LD for the person and the site; each case study carries an Article and each post a BlogPosting.

- Share images are drawn at build time from `content.json` by `src/lib/og.ts` (Satori and resvg, with the fonts from `@fontsource`): `/og/home.png`, `/og/<slug>.png` per published case study and `/og/writing-<slug>.png` per post. Edit the content and the images follow on the next deploy. Colours are copied from the Ink theme in `base.css`.
- Structured data is built in `src/lib/seo.ts`. Adding `linkedinUrl` to the profile adds it to `sameAs`.
- LinkedIn caches previews: after a change, paste the URL into the [Post Inspector](https://www.linkedin.com/post-inspector/) to refresh it.

## Structure

- `src/pages/index.astro`: the home page
- `src/pages/work/[slug].astro`: one page per published case study
- `src/pages/writing/`: the Writing index and one page per post (see Writing below)
- `src/admin/admin.astro`: the local content editor, added to `npm run dev` only by `scripts/admin-route.mjs` (production has no /admin)
- `src/lib/content.ts`, `src/lib/content-types.ts`, `src/lib/sources/`: content loading, schema and sources
- `src/components/Mesh.astro`: the interactive pipeline in the hero (paused for visitors who prefer reduced motion)
- `src/components/Expertise.astro`: the expertise stack
- `src/components/Timeline.astro`: the experience timeline, newest first
- `src/styles/`: one stylesheet per feature (`base.css` holds the colour and type tokens)
- `scripts/content-api.mjs`: the dev-only `/api/content` route behind the editor
- `src/components/SectionHead.astro`, `Chips.astro`, `ProfileLink.astro`: shared pieces (section heading and lede, technology chips, profile links with their analytics events)
- `supabase/schema.sql`: the visit log database

## Writing

Posts are Markdown files in `src/content/writing/`; the file name is the URL (`/writing/<file-name>/`). Front matter:

```yaml
title: A visit log that keeps only people
summary: One or two sentences, used on the card, as the meta description and on the share image.
date: 2026-12-13
tags: [PostgreSQL, Netlify Edge Functions]
draft: true   # optional: shows in `npm run dev` only, never on the live site
```

A new post gets its page, a card on the home page (newest three) and on `/writing/`, a share image, a sitemap entry and BlogPosting JSON-LD on the next deploy. Code blocks use the theme's code colours (no syntax highlighter).

## Visit log (who visits)

Umami doesn't keep IP addresses, so a [Netlify Edge Function](netlify/edge-functions/visit-log.ts) also logs every page view on www.majd.cloud server-side, with no extra request from the browser. After the page is sent it writes one row to the Supabase table `public.visits` (project `majd-cloud`, Frankfurt): time, path, `?ref=` and `utm_` tags, referrer, user agent, language, IP, Netlify's IP location (country, region, city) and, from [IPinfo](https://ipinfo.io), the network owner (`org`, for example `AS1680 Cellcom` or a company's own network) and reverse-DNS `hostname`. Bots and link previews (LinkedInBot, Slackbot, WhatsApp) are flagged `is_bot` by the function and then dropped by the database trigger below.

Only visits with value are stored. The edge function skips anything that isn't a real page (404 scanner probes such as `/.env`), and a database trigger (`keep_valuable_visit`) drops bots, data-centre and VPN traffic (`visit_kind()`), and reloads of the same page from the same IP within 30 minutes.

To read it, open Supabase > Table editor:

| View | Shows |
| --- | --- |
| `visit_log` | time, page, tag, came_from, company, place, device, views_from_ip; newest first, Israel time |
| `leads` | one line per visitor, hottest first: heat (hot, warm, cold), score, name, email and company if they left them, source, pages, case studies read, minutes, scroll, actions |
| `visitor_orgs` | one line per business network (telecoms and ISPs hidden): views, places, tags, last seen |

**Engagement.** [Engagement.astro](src/components/Engagement.astro) sends one first-party beacon per page (`POST /_v`, handled by [visit-engage.ts](netlify/edge-functions/visit-engage.ts)) with seconds visible, scroll depth and the `data-umami-event` links used. `record_engagement()` adds it to that visit's row.

**Channels.** Every visit gets a `source`: its `?ref=` tag if the link had one, otherwise the referring site mapped to `linkedin`, `github`, `search`, `x`, `meta`, or `direct`. The `channels` view counts visitors, hot and warm leads and emails per source. Ready-made tagged links are in the `ref_links` table (`link` column): `linkedin`, `linkedin-post`, `github`, `cv`, `email`, `apply`. Rows are optional; any `?ref=` tag works without one, and a row only gives it a label. The tag is removed from the address bar after the visit is logged.

**"Hiring? Let's talk."** [LeadPrompt.astro](src/components/LeadPrompt.astro) shows a small card bottom left after 25 seconds on a case study, or 90 seconds plus half a page scrolled elsewhere; never over the contact form, and not again for 30 days once closed. It posts to Netlify Forms (form `intro`; set its email notification in Netlify like the contact form) and sends the details through `/_v` to `record_lead()`, so the visitor shows with name, email and company at the top of `leads`.

Score: left their email 30, came from a channel (not direct or search) 5, contact form sent 20, CV 8, contact or email click 6, LinkedIn or GitHub 4, each case study 3, each page 1 (up to 6), 2 per minute (up to 10 minutes), scrolled 75% or more 3. Hot is 20 or more, warm 8 or more.

The `visits` table keeps the raw fields (IP, user agent, IPinfo answer) behind those views.

The whole schema (table, trigger, functions, views, retention job) is in [supabase/schema.sql](supabase/schema.sql), one file that reflects the live database and can be re-run safely. Change the database through it.

It needs one setting: in Netlify > Site configuration > Environment variables, add `VISITS_SUPABASE_KEY` (a Supabase publishable key, from Project Settings > API Keys) and redeploy. Row level security lets that key insert rows only, never read them, and it stays out of the repo so nobody can post fake visits. Rows older than 12 months are deleted nightly (pg_cron job `visits-retention`). Deploy previews and `npm run dev` log nothing. Settings are at the top of the edge function. The [privacy page](src/pages/privacy.astro) describes all of this; keep it in step.

**Tagged links are the reliable signal.** An IP usually shows only an internet provider, so send a different link to each company or recruiter, such as `https://www.majd.cloud/?ref=acme`, and look for `acme` in the `tag` column.
