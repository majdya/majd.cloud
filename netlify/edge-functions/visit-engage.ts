// Receives the engagement beacon from src/components/Engagement.astro (POST /_v) and adds it to the
// visitor's row in Supabase public.visits through the record_engagement() function, matched by IP and
// page, and a "Hiring? Let's talk" submission (body.lead) through record_lead(). Same settings as visit-log.ts (VISITS_SUPABASE_KEY, VISITS_SUPABASE_URL, VISITS_HOSTS).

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

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
export function parseLead(raw: unknown) {
  const l = (raw as { lead?: Record<string, unknown> } | null)?.lead;
  if (!l || typeof l !== "object") return null;
  const email = str(l.email, 200);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return null;
  return { p_email: email, p_name: str(l.name, 100), p_company: str(l.company, 120), p_role: str(l.role, 120) };
}

export default async (request: Request, context: Context) => {
  const ok = new Response(null, { status: 204 });
  const hosts = (env("VISITS_HOSTS") ?? "www.majd.cloud,majd.cloud").split(",").map((s) => s.trim());
  const key = env("VISITS_SUPABASE_KEY");
  if (request.method !== "POST" || !key || !hosts.includes(new URL(request.url).hostname)) return ok;
  const text = await request.text();
  if (text.length > 4096) return ok;
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return ok; }
  const args = parse(raw);
  if (!args || !context.ip) return ok;
  const rpc = (fn: string, body: Record<string, unknown>) => fetch(`${env("VISITS_SUPABASE_URL") ?? SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ p_ip: context.ip, ...body }),
  }).then(async (r) => { if (!r.ok) console.error("visit-engage", fn, r.status, await r.text()); }).catch((e) => console.error("visit-engage", e));
  const lead = parseLead(raw);
  context.waitUntil(lead ? rpc("record_lead", { p_path: args.p_path, ...lead }) : rpc("record_engagement", args));
  return ok;
};

export const config = { path: "/_v" };
