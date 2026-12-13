// Share images: /og/home.png for the site, /og/<case-study-slug>.png for each published case study.
// Drawn at build time by src/lib/og.ts; Base.astro points og:image and twitter:image at them.
import type { APIRoute, GetStaticPaths } from "astro";
import { loadContent } from "../../lib/content";
import { homeCard, studyCard, renderPng } from "../../lib/og";

export const getStaticPaths: GetStaticPaths = async () => {
  const { caseStudies } = await loadContent();
  return [{ params: { name: "home" } }, ...caseStudies.filter((c) => c.published).map((c) => ({ params: { name: c.slug } }))];
};

export const GET: APIRoute = async ({ params }) => {
  const { profile, caseStudies } = await loadContent();
  const study = caseStudies.find((c) => c.slug === params.name);
  const png = await renderPng(study ? studyCard(study, profile) : homeCard(profile));
  return new Response(png, { headers: { "Content-Type": "image/png" } });
};
