# majd.cloud

Personal portfolio of Majd Yaqub, built with [Astro](https://astro.build). Mobile first, static output, hosted on Netlify.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # static site in dist/
```

## Edit your content

All content lives in one file: `src/data/content.json` (SEO, profile, case studies, expertise, experience, education, AI workflow). Edit it, commit and push to publish. Each case study has a `confirm` list of evidence still missing; it never shows on the site. Empty `cvUrl`, `email` or `linkedinUrl` hide their buttons.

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

### Adding another source

Write a `ContentSource` (a `name` and an async `load()` that returns `Content`) in `src/lib/sources/`, then register it in the `SOURCES` map in `src/lib/content.ts`. Pages and types stay the same.
