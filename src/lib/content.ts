// The only module pages import for content. It picks a source by the CONTENT_SOURCE
// environment variable (default "json"), checks the result against the shared schema,
// and caches it for the rest of the build. To add a source, implement ContentSource in
// src/lib/sources/ and register it below; pages and types do not change.
import type { Content } from "./content-types";
import { env, type ContentSource } from "./sources/types";
import { jsonSource } from "./sources/json";
import { supabaseSource } from "./sources/supabase";
import { mongoSource } from "./sources/mongo";

export * from "./content-types";
export type { ContentSource } from "./sources/types";

const SOURCES: Record<string, ContentSource> = {
  json: jsonSource,
  supabase: supabaseSource,
  mongo: mongoSource,
};

const REQUIRED: (keyof Content)[] = ["seo", "profile", "expertise", "caseStudies", "experience", "earlier", "education", "workflow"];

/** Fails the build with a clear message instead of rendering a broken page. */
export function checkContent(c: unknown, from: string): Content {
  if (!c || typeof c !== "object") throw new Error(`Content from "${from}" is not an object.`);
  const missing = REQUIRED.filter((k) => !(k in (c as object)));
  if (missing.length) throw new Error(`Content from "${from}" is missing: ${missing.join(", ")}.`);
  for (const j of (c as Content).experience) {
    if (!/^\d{4}-\d{2}$/.test(j.start) || (j.end && !/^\d{4}-\d{2}$/.test(j.end))) {
      throw new Error(`Content from "${from}": "${j.title}" needs dates as YYYY-MM.`);
    }
  }
  return c as Content;
}

let cached: Promise<Content> | undefined;
export function loadContent(): Promise<Content> {
  if (!cached) {
    const name = (env("CONTENT_SOURCE") ?? "json").toLowerCase();
    const source = SOURCES[name];
    if (!source) throw new Error(`Unknown CONTENT_SOURCE "${name}". Use one of: ${Object.keys(SOURCES).join(", ")}.`);
    cached = source.load().then((c) => checkContent(c, name));
  }
  return cached;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function formatMonth(ym: string): string {
  if (!ym) return "now";
  const [y, m] = ym.split("-").map(Number);
  return `${MONTHS[(m || 1) - 1]} ${y}`;
}
/** Decimal year for timeline maths: "2019-08" -> 2019.58. Empty means today. */
export function toYear(ym: string): number {
  if (!ym) { const d = new Date(); return d.getFullYear() + d.getMonth() / 12; }
  const [y, m] = ym.split("-").map(Number);
  return y + ((m || 1) - 1) / 12;
}
