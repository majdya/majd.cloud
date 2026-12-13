---
title: Share images drawn at build time
summary: Every page on this site gets its own link-preview image, drawn during the Astro build with Satori and resvg. No headless browser, no image service, nothing at runtime.
date: 2026-12-13
tags: [Astro, Satori, resvg, Open Graph, TypeScript]
---

When a link to this site is posted on LinkedIn or in Slack, the preview shows an image made for that page: the home page has the request-flow diagram from the hero, and each case study and post has its own title card. All of them are PNGs written to `/og/` during the build, like any other static file.

## Why at build time

The site is static, and its content only changes when I merge a pull request, which triggers a new deploy. So an image can't go stale between deploys, and there's no reason to render one per request. Drawing them in the build means:

- no runtime function to keep warm, pay for or monitor;
- no third-party image service, which fits the rest of the site;
- no headless browser in the build, which keeps it fast and its dependencies small.

## Satori and resvg

[Satori](https://github.com/vercel/satori) takes a tree of elements with a subset of CSS (mostly flexbox) and lays it out to SVG, text included. [resvg](https://github.com/yisibl/resvg-js) turns that SVG into a PNG. Both are dev dependencies, so nothing ships to the browser.

In Astro, each image is a static endpoint. `getStaticPaths` lists one name per page, and `GET` returns the PNG:

```ts
export const getStaticPaths = async () => [
  { params: { name: "home" } },
  ...studies.map((c) => ({ params: { name: c.slug } })),
  ...posts.map((p) => ({ params: { name: `writing-${p.id}` } })),
];

export const GET = async ({ params }) => {
  const png = await renderPng(cardFor(params.name));
  return new Response(png, {
    headers: { "Content-Type": "image/png" },
  });
};
```

The page layout then points `og:image` and `twitter:image` at `/og/<name>.png`, with width, height and alt text.

## A tiny element builder instead of JSX

Satori usually takes JSX, which would mean a JSX setup in a project that otherwise doesn't need one. Its input is just objects of the shape `{ type, props: { style, children } }`, so a small helper is enough:

```ts
type Child = Node | string | false;
const h = (type: string, style: Style, ...children: Child[]) => ({
  type,
  props: {
    style: { display: "flex", ...style },
    children: children.filter((c) => c !== false),
  },
});
```

Every Satori element with more than one child needs an explicit `display`, so the helper defaults it to `flex`. The hero diagram goes in as an inline SVG data URL inside an `img`, which Satori draws as-is.

## Fonts

Satori needs the font files themselves, and it reads TTF and WOFF but not WOFF2. The site serves self-hosted WOFF2, so the build reads the same families as WOFF from `@fontsource` packages, again as dev dependencies. They're loaded once and reused for every image.

## Things to watch

- **Colours are duplicated.** The images can't read CSS variables, so the default theme's colours are copied into the image code with a comment to keep them in step with the stylesheet. It's a small, deliberate duplication.
- **Long titles.** There's no automatic text fitting. Longer titles get a smaller font size, and a new title is worth a look at its image before merging.
- **Caching.** An image keeps its URL when its content changes, so `/og/*` is cached for a day rather than forever like the hashed assets.
- **The networks cache too.** LinkedIn keeps its own copy of a preview. After changing an image, the LinkedIn Post Inspector fetches the page again.
