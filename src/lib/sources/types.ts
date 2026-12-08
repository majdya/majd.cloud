import type { Content } from "../content-types";

/** A place content can be loaded from. Sources run at build time only, never in the browser. */
export interface ContentSource {
  /** Name used in the CONTENT_SOURCE environment variable. */
  name: string;
  load(): Promise<Content>;
}

/** Reads a build-time setting from the environment (Netlify, a .env file, or the shell). */
export function env(key: string): string | undefined {
  return process.env[key] ?? (import.meta.env as Record<string, string | undefined>)[key];
}

export function required(key: string): string {
  const v = env(key);
  if (!v) throw new Error(`Content source needs the ${key} environment variable.`);
  return v;
}
