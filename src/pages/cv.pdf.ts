// The downloadable CV, drawn at build time by src/lib/cv.ts from the same content as the site.
// content.json's profile.cvUrl points here; the links add download="<Name>-CV.pdf".
import type { APIRoute } from "astro";
import { loadContent } from "../lib/content";
import { renderCv } from "../lib/cv";

export const GET: APIRoute = async () => {
  const pdf = await renderCv(await loadContent());
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf" } });
};
