// Share images: /og/home.png for the site, /og/<case-study-slug>.png for each published case study and
// /og/writing-<post-slug>.png for each post. Drawn at build time by src/lib/og.ts; Base.astro points og:image and twitter:image at them.
import type { APIRoute, GetStaticPaths } from "astro";
import { loadContent } from "../../lib/content";
import { loadPosts } from "../../lib/writing";
import { homeCard, studyCard, postCard, renderPng } from "../../lib/og";

export const getStaticPaths: GetStaticPaths = async () => {
  const { caseStudies } = await loadContent();
  const posts = await loadPosts();
  return [
    { params: { name: "home" } },
    ...caseStudies.filter((c) => c.published).map((c) => ({ params: { name: c.slug } })),
    ...posts.map((p) => ({ params: { name: `writing-${p.id}` } })),
  ];
};

export const GET: APIRoute = async ({ params }) => {
  const { profile, caseStudies } = await loadContent();
  const study = caseStudies.find((c) => c.slug === params.name);
  const post = params.name?.startsWith("writing-") ? (await loadPosts()).find((p) => `writing-${p.id}` === params.name) : undefined;
  const png = await renderPng(study ? studyCard(study, profile) : post ? postCard(post.data, profile) : homeCard(profile));
  return new Response(png, { headers: { "Content-Type": "image/png" } });
};
