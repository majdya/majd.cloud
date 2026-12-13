// Server-side visit log. Runs on Netlify's edge in front of every page view on www.majd.cloud, lets the
// page through untouched, and after the response has gone out writes one row to Supabase table
// public.visits: time, path, ?ref / utm tags, referrer, user agent, language, IP, Netlify's IP location,
// and the IP's network owner and reverse-DNS host from IPinfo. Nothing is added to the page, so the
// browser makes no extra request. See /privacy for what visitors are told.
//
// Settings (Netlify > Site configuration > Environment variables, scope Functions):
//   VISITS_SUPABASE_KEY  required: a Supabase publishable key. Row level security lets it only INSERT
//                        into public.visits, never read. Kept out of the repo so strangers can't post
//                        fake visits. Without it nothing is logged.
//   VISITS_SUPABASE_URL  defaults to the majd-cloud project
//   IPINFO_TOKEN         free IPinfo token for higher limits; without one the public API is used.
//   VISITS_HOSTS         comma-separated hosts to log, defaults to www.majd.cloud,majd.cloud.

declare const Netlify: { env: { get(name: string): string | undefined } };
interface Geo { city?: string; country?: { code?: string; name?: string }; subdivision?: { code?: string; name?: string }; latitude?: number; longitude?: number; timezone?: string; postalCode?: string }
interface Context { ip: string; geo: Geo; waitUntil(p: Promise<unknown>): void; next(): Promise<Response> }

const SUPABASE_URL = "https://yneacvfafqeqoriosidr.supabase.co";
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|whatsapp|telegram|discord|skype|curl|wget|python|go-http|java\/|node-fetch|axios|headless|lighthouse|pingdom|uptime|monitor|scan/i;

const env = (k: string) => { try { return Netlify.env.get(k) || undefined; } catch { return undefined; } };
const cut = (v: string | null | undefined, n: number) => (v ? v.slice(0, n) : null);

async function ipinfo(ip: string): Promise<Record<string, unknown> | null> {
  if (!ip) return null;
  const token = env("IPINFO_TOKEN");
  const url = `https://ipinfo.io/${encodeURIComponent(ip)}/json${token ? `?token=${encodeURIComponent(token)}` : ""}`;
  try {
    const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(2500) });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}

async function log(request: Request, context: Context) {
  const url = new URL(request.url);
  const h = request.headers;
  const q = url.searchParams;
  const ua = h.get("user-agent");
  if (!env("VISITS_SUPABASE_KEY")) return console.error("visit-log: VISITS_SUPABASE_KEY is not set");
  const info = await ipinfo(context.ip);
  const row = {
    path: cut(url.pathname, 512),
    query: cut(url.search.slice(1), 1024),
    ref: cut(q.get("ref") ?? q.get("r"), 128),
    utm_source: cut(q.get("utm_source"), 128),
    utm_medium: cut(q.get("utm_medium"), 128),
    utm_campaign: cut(q.get("utm_campaign"), 128),
    utm_content: cut(q.get("utm_content"), 128),
    utm_term: cut(q.get("utm_term"), 128),
    referrer: cut(h.get("referer"), 1024),
    user_agent: cut(ua, 1024),
    accept_language: cut(h.get("accept-language"), 256),
    platform: cut(h.get("sec-ch-ua-platform")?.replaceAll('"', ""), 64),
    mobile: h.get("sec-ch-ua-mobile") === "?1" ? true : h.get("sec-ch-ua-mobile") === "?0" ? false : /Mobi|Android|iPhone/i.test(ua ?? "") || null,
    is_bot: !ua || BOT.test(ua),
    ip: context.ip || null,
    country: cut(context.geo?.country?.code, 8),
    country_name: cut(context.geo?.country?.name, 128),
    region: cut(context.geo?.subdivision?.name, 128),
    city: cut(context.geo?.city, 128),
    postal_code: cut(context.geo?.postalCode, 32),
    latitude: context.geo?.latitude ?? null,
    longitude: context.geo?.longitude ?? null,
    timezone: cut(context.geo?.timezone, 64),
    org: cut(typeof info?.org === "string" ? info.org : null, 256),
    hostname: cut(typeof info?.hostname === "string" ? info.hostname : null, 256),
    ipinfo: info,
  };
  const key = env("VISITS_SUPABASE_KEY")!;
  const res = await fetch(`${env("VISITS_SUPABASE_URL") ?? SUPABASE_URL}/rest/v1/visits`, {
    method: "POST",
    headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify(row),
  });
  if (!res.ok) console.error("visit-log insert failed", res.status, await res.text());
}

export function shouldLog(request: Request, hosts: string[]): boolean {
  if (request.method !== "GET") return false;
  const url = new URL(request.url);
  if (!hosts.includes(url.hostname)) return false;                 // deploy previews and local dev log nothing
  if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return false;         // files: sitemap.xml, favicon.svg, cv.pdf
  if (url.pathname.startsWith("/admin")) return false;
  const h = request.headers;
  if (h.get("purpose") === "prefetch" || h.get("sec-purpose")?.includes("prefetch")) return false;
  const accept = h.get("accept") ?? "";
  return accept === "" || accept.includes("text/html") || accept.includes("*/*");
}

// Only a real page counts: the static site must answer 200 with HTML. Scanners probing for /.env,
// /.git/config or /phpinfo get a 404 and are never stored.
export const isPage = (res: Response) => res.status === 200 && (res.headers.get("content-type") ?? "").includes("text/html");

export default async (request: Request, context: Context) => {
  const hosts = (env("VISITS_HOSTS") ?? "www.majd.cloud,majd.cloud").split(",").map((s) => s.trim());
  if (!shouldLog(request, hosts)) return; // fall through to the static page untouched
  const res = await context.next();
  if (isPage(res)) context.waitUntil(log(request, context).catch((e) => console.error("visit-log", e)));
  return res;
};

export const config = {
  path: "/*",
  excludedPath: ["/_astro/*", "/.netlify/*", "/_v"],
  onError: "bypass",
};
