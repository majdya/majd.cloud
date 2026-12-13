// Content collections. Writing: one Markdown file per post in src/content/writing; the file name is the URL slug.
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const writing = defineCollection({
  loader: glob({ pattern: "*.md", base: "./src/content/writing" }),
  schema: z.object({
    title: z.string(),
    /** One or two sentences: the index card, the meta description and the share image. */
    summary: z.string(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    /** A draft builds in `astro dev` only, never on the live site. */
    draft: z.boolean().default(false),
  }),
});

export const collections = { writing };
