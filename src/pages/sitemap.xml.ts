// sitemap.xml for search engines: the home page, every published case study, Writing and its posts, and the privacy page.
import type { APIRoute } from "astro";
import { loadContent } from "../lib/content";
import { loadPosts } from "../lib/writing";

export const GET: APIRoute = async ({ site }) => {
  const { caseStudies } = await loadContent();
  const posts = await loadPosts();
  const paths = [
    "/",
    ...caseStudies.filter((c) => c.published).map((c) => `/work/${c.slug}/`),
    ...(posts.length ? ["/writing/", ...posts.map((p) => `/writing/${p.id}/`)] : []),
    "/privacy/",
  ];
  const urls = paths.map((p) => `  <url><loc>${new URL(p, site)}</loc></url>`).join("\n");
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, {
    headers: { "Content-Type": "application/xml" },
  });
};
