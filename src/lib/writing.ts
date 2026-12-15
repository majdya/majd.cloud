// Posts for the Writing section, newest first. Drafts show in `astro dev` and are left out of builds.
import { getCollection, type CollectionEntry } from "astro:content";

export type Post = CollectionEntry<"writing">;

export async function loadPosts(): Promise<Post[]> {
  const all = await getCollection("writing", (p) => import.meta.env.DEV || !p.data.draft);
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

/** "13 Dec 2026" */
export const postDate = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** Minutes to read at about 220 words a minute (code counts as words too). */
export const readMinutes = (body = "") => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 220));
