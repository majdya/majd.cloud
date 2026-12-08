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

Experience dates are `YYYY-MM`; leave `end` empty for a current role. The job marked "featured" is the one selected first on the timeline.

## Moving content to a database later

`src/lib/content.ts` is the only module that knows where content comes from. To read from Supabase (or MongoDB), keep its types and replace the body of `loadContent()` with queries; the pages don't change. Editing would then move from `/admin` writing the JSON file to `/admin` writing the database, with a rebuild hook to publish.

## Structure

- `src/pages/index.astro`: the home page
- `src/pages/work/[slug].astro`: one page per published case study
- `src/pages/admin.astro`: the local content editor
- `src/components/Mesh.astro`: the animated pipeline in the hero (paused for visitors who prefer reduced motion)
- `src/components/Timeline.astro`: the clickable experience timeline
- `scripts/content-api.mjs`: the dev-only `/api/content` route behind the editor
