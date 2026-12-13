// Receives the engagement beacon from src/components/Engagement.astro (POST /_v) and adds it to the
// visitor's row in Supabase public.visits through the record_engagement() function, matched by IP and
// page. Same settings as visit-log.ts (VISITS_SUPABASE_KEY, VISITS_SUPABASE_URL, VISITS_HOSTS).

declare const Netlify: { env: { get(name: string): string | undefined } };
interface Context { ip: string; waitUntil(p: Promise<unknown>): void }

const SUPABASE_URL = "https://yneacvfafqeqoriosidr.supabase.co";
const env = (k: string) => { try { return Netlify.env.get(k) || undefined; } catch { return undefined; } };
const int = (v: unknown, max: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);

export function parse(raw: unknown) {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.path !== "string" || !b.path.startsWith("/") || b.path.length > 512) return null;
  const actions = Array.isArray(b.actions) ? b.actions.filter((a): a is string => typeof a === "string" && /^[a-z0-9-]{1,40}$/.test(a)).slice(0, 20) : [];
  return { p_path: b.path, p_seconds: int(b.seconds, 3600), p_scroll: int(b.scroll, 100), p_actions: actions };
}

export default async (request: Request, context: Context) => {
  const ok = new Response(null, { status: 204 });
  const hosts = (env("VISITS_HOSTS") ?? "www.majd.cloud,majd.cloud").split(",").map((s) => s.trim());
  const key = env("VISITS_SUPABASE_KEY");
  if (request.method !== "POST" || !key || !hosts.includes(new URL(request.url).hostname)) return ok;
  const text = await request.text();
  if (text.length > 4096) return ok;
  let args;
  try { args = parse(JSON.parse(text)); } catch { return ok; }
  if (!args || !context.ip) return ok;
  context.waitUntil(
    fetch(`${env("VISITS_SUPABASE_URL") ?? SUPABASE_URL}/rest/v1/rpc/record_engagement`, {
      method: "POST",
      headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ p_ip: context.ip, ...args }),
    }).then(async (r) => { if (!r.ok) console.error("visit-engage", r.status, await r.text()); }).catch((e) => console.error("visit-engage", e)),
  );
  return ok;
};

export const config = { path: "/_v" };
