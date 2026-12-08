// Supabase source. Stores the whole Content document as one JSONB row, so the schema stays the
// same as content.json and nothing else changes. Uses the REST API, so no extra dependency.
//
// Table (run once in the Supabase SQL editor):
//   create table public.site_content (id text primary key, data jsonb not null, updated_at timestamptz default now());
//   alter table public.site_content enable row level security;
//   create policy "public read" on public.site_content for select using (true);
// Seed it with the current file:  insert into public.site_content (id, data) values ('main', '<paste content.json>');
//
// Environment: CONTENT_SOURCE=supabase, SUPABASE_URL, SUPABASE_ANON_KEY (the publishable key), optional CONTENT_ID (default "main").
import type { Content } from "../content-types";
import { env, required, type ContentSource } from "./types";

export const supabaseSource: ContentSource = {
  name: "supabase",
  async load() {
    const url = required("SUPABASE_URL").replace(/\/$/, "");
    const key = required("SUPABASE_ANON_KEY");
    const id = env("CONTENT_ID") ?? "main";
    const res = await fetch(`${url}/rest/v1/site_content?id=eq.${encodeURIComponent(id)}&select=data`, {
      headers: { apikey: key, Authorization: `Bearer ${key}` },
    });
    if (!res.ok) throw new Error(`Supabase returned ${res.status} for site_content "${id}".`);
    const rows = (await res.json()) as { data: Content }[];
    if (!rows[0]) throw new Error(`No site_content row with id "${id}" in Supabase.`);
    return rows[0].data;
  },
};
