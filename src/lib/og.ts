// Share images (Open Graph / Twitter cards), drawn at build time: 1200x630 PNGs at /og/<name>.png.
// home, one per case study (/og/<slug>.png) and one per Writing post (/og/writing-<slug>.png).
// Satori lays out the text with the site's fonts, resvg turns the SVG into a PNG. Nothing runs in the browser.
// Colours are the default "Ink" theme from src/styles/base.css; keep them in step.
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { CaseStudy, Profile } from "./content-types";

export const OG_W = 1200;
export const OG_H = 630;
const C = { bg: "#f4f3ef", surface: "#ffffff", ink: "#121417", muted: "#5c6066", line: "#d8d6cf", blue: "#26355e", tint: "#e6e9f1", red: "#c93b25", lay: "#ebe9e3", wire: "#8c93a6" };

// Satori reads woff/ttf, not woff2, so the static weights come from @fontsource (a build-time dependency only).
const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => readFile(require.resolve(`@fontsource/${pkg}/files/${file}`));
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 700 | 800; style: "normal" }[]> | undefined;
const loadFonts = () => (fonts ??= Promise.all([
  font("geologica", "geologica-latin-400-normal.woff").then((data) => ({ name: "Geologica", data, weight: 400 as const, style: "normal" as const })),
  font("geologica", "geologica-latin-700-normal.woff").then((data) => ({ name: "Geologica", data, weight: 700 as const, style: "normal" as const })),
  font("geologica", "geologica-latin-800-normal.woff").then((data) => ({ name: "Geologica", data, weight: 800 as const, style: "normal" as const })),
  font("martian-mono", "martian-mono-latin-400-normal.woff").then((data) => ({ name: "Martian Mono", data, weight: 400 as const, style: "normal" as const })),
]));

// A tiny element builder, so this file needs no JSX setup.
type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: (Node | string | false | undefined)[]): Node =>
  ({ type, props: { style: { display: "flex", ...style }, children: children.filter((c) => c !== false && c !== undefined) } });
const img = (svg: string, style: Record<string, unknown>): Node =>
  ({ type: "img", props: { src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`, style } });

// The monogram from Avatar.astro ("monogram" variant), frozen with the packet parked on the M.
const monogram = (size: number) => img(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="${size}" height="${size}">
  <rect x="0.75" y="0.75" width="94.5" height="94.5" rx="21.5" fill="${C.surface}" stroke="${C.line}" stroke-width="1.5"/>
  ${[18, 33, 48, 63, 78].flatMap((y) => [18, 33, 48, 63, 78].map((x) => `<circle cx="${x}" cy="${y}" r="1" fill="${C.line}"/>`)).join("")}
  <path d="M17 66L17 30L31 48L45 30L45 66M59 30L69 46L79 30M69 46L69 66" fill="none" stroke="${C.blue}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  ${[[17, 66], [17, 30], [31, 48], [45, 30], [45, 66], [59, 30], [79, 30], [69, 66]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5" fill="${C.surface}" stroke="${C.blue}" stroke-width="2"/>`).join("")}
  <circle cx="69" cy="46" r="4.5" fill="${C.red}"/>
  <circle cx="24" cy="39" r="3" fill="${C.red}"/>
</svg>`, { width: size, height: size });

// The hero's request flow, simplified: UI > APIs > distributed systems > cloud, one request in red.
const PANEL = { x: 690, y: 92, w: 438, h: 446 };
const LANES = [
  { label: "UI", x: 0, w: 72, live: true },
  { label: "APIs", x: 82, w: 98 },
  { label: "Distributed", x: 190, w: 156 },
  { label: "Cloud", x: 356, w: 82 },
];
const N = {
  web: [36, 170], mobile: [36, 300], gateway: [131, 236], cache: [244, 138], queue: [244, 300],
  w1: [314, 238], w2: [314, 300], w3: [314, 362], db: [397, 138],
} as const;
const pipeline = () => {
  const edge = (a: readonly number[], b: readonly number[], stroke: string = C.wire, w = 1.6) =>
    `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="${stroke}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`;
  const node = ([x, y]: readonly number[], r = 9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${C.blue}"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PANEL.w} ${PANEL.h}" width="${PANEL.w}" height="${PANEL.h}">
    ${LANES.map((l) => `<rect x="${l.x + 0.75}" y="0.75" width="${l.w - 1.5}" height="${PANEL.h - 1.5}" rx="10" fill="${l.live ? C.tint : l.label === "Distributed" ? C.lay : C.bg}" stroke="${l.live ? C.blue : C.line}" stroke-width="1.5"/>
      <path d="M${l.x + 10} 44H${l.x + l.w - 10}" stroke="${C.line}" stroke-width="1.5"/>`).join("")}
    ${edge(N.mobile, N.gateway)}${edge(N.gateway, N.cache)}${edge(N.gateway, N.queue)}
    ${[N.w1, N.w2, N.w3].map((w) => edge(N.queue, w) + edge(w, N.db)).join("")}
    ${edge(N.cache, N.db)}
    ${edge(N.web, N.gateway, C.red, 2.4)}
    <rect x="${N.web[0] - 15}" y="${N.web[1] - 13}" width="30" height="26" rx="6" fill="${C.ink}"/>
    <circle cx="${N.web[0]}" cy="${N.web[1]}" r="6.5" fill="${C.red}" stroke="${C.surface}" stroke-width="2"/>
    <rect x="${N.mobile[0] - 9}" y="${N.mobile[1] - 16}" width="18" height="32" rx="4" fill="${C.ink}"/>
    ${node(N.gateway, 11)}${node(N.cache)}${node(N.db, 11)}${[N.w1, N.w2, N.w3].map((w) => node(w)).join("")}
    <rect x="${N.queue[0] - 18}" y="${N.queue[1] - 36}" width="36" height="72" rx="6" fill="${C.surface}" stroke="${C.blue}" stroke-width="1.6"/>
    <rect x="${N.queue[0] - 11}" y="${N.queue[1] + 14}" width="22" height="7" rx="2" fill="${C.red}"/>
    <circle cx="${(N.web[0] + N.gateway[0]) / 2 + 6}" cy="${(N.web[1] + N.gateway[1]) / 2 + 4}" r="7" fill="${C.red}"/>
  </svg>`;
  const mono = (text: string, x: number, y: number, w: number, color: string = C.ink, size = 14) =>
    h("div", { position: "absolute", left: x, top: y, width: w, justifyContent: "center", fontFamily: "Martian Mono", fontSize: size, color }, text);
  return h("div", { position: "absolute", left: PANEL.x, top: PANEL.y, width: PANEL.w, height: PANEL.h },
    img(svg, { position: "absolute", left: 0, top: 0, width: PANEL.w, height: PANEL.h }),
    ...LANES.map((l) => mono(l.label, l.x, 15, l.w, l.live ? C.red : C.ink, 13)),
    mono("web", N.web[0] - 40, N.web[1] + 20, 80, C.red, 12),
    mono("mobile", N.mobile[0] - 40, N.mobile[1] + 22, 80, C.muted, 12),
    mono("gateway", N.gateway[0] - 50, N.gateway[1] + 20, 100, C.muted, 12),
    mono("cache", N.cache[0] - 40, N.cache[1] - 36, 80, C.muted, 12),
    mono("queue", N.queue[0] - 40, N.queue[1] + 46, 80, C.muted, 12),
    mono("workers", N.w3[0] - 50, N.w3[1] + 20, 100, C.muted, 12),
    mono("database", N.db[0] - 50, N.db[1] - 36, 100, C.muted, 12),
  );
};

const footer = (left: string) => h("div", { position: "absolute", left: 72, right: 72, bottom: 44, alignItems: "center", justifyContent: "space-between", fontFamily: "Martian Mono", fontSize: 20, color: C.muted },
  h("div", {}, left),
  h("div", { alignItems: "center", gap: 12, color: C.ink },
    h("div", { width: 12, height: 12, borderRadius: 6, background: C.red }), "majd.cloud"));

const frame = (...children: Node[]) => h("div", { position: "relative", width: OG_W, height: OG_H, background: C.bg, fontFamily: "Geologica", color: C.ink },
  h("div", { position: "absolute", left: 0, top: 0, width: OG_W, height: 8, background: C.blue }),
  h("div", { position: "absolute", left: 72, top: 0, width: 120, height: 8, background: C.red }),
  ...children);

/** The home page card: name, title, subline and the request flow. */
export function homeCard(p: Profile): Node {
  return frame(
    h("div", { position: "absolute", left: 72, top: 84, width: 600, flexDirection: "column" },
      h("div", { alignItems: "center", gap: 20 }, monogram(76), h("div", { fontFamily: "Martian Mono", fontSize: 24, color: C.muted }, p.name)),
      h("div", { marginTop: 44, fontSize: 64, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2.4 }, p.headline),
      h("div", { marginTop: 26, fontSize: 30, fontWeight: 400, color: C.ink }, p.subheadline),
    ),
    pipeline(),
    footer("Case studies · Azure · Kubernetes · Kafka"),
  );
}

/** A case study card: company, title, summary and the first few technologies, centred above the footer. */
export function studyCard(s: CaseStudy, p: Profile): Node {
  return articleCard(`Case study · ${s.name}`, s.title, s.summary, s.technologies, p);
}

/** A Writing post card: the same layout as a case study, with the post's tags as chips. */
export function postCard(post: { title: string; summary: string; tags: string[] }, p: Profile): Node {
  return articleCard("Writing", post.title, post.summary, post.tags, p);
}

function articleCard(kicker: string, title: string, summary: string, tags: string[], p: Profile): Node {
  const chips = tags.slice(0, 6);
  return frame(
    h("div", { position: "absolute", left: 72, right: 72, top: 56, bottom: 96, flexDirection: "column", justifyContent: "center" },
      h("div", { alignItems: "center", gap: 18 }, monogram(56),
        h("div", { fontFamily: "Martian Mono", fontSize: 20, color: C.muted }, kicker)),
      h("div", { marginTop: 34, fontSize: title.length > 42 ? 58 : 68, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2.4, maxWidth: 1056 }, title),
      h("div", { marginTop: 22, fontSize: 28, lineHeight: 1.4, color: C.muted, maxWidth: 960 }, summary),
      chips.length > 0 && h("div", { marginTop: 32, gap: 12, flexWrap: "wrap" }, ...chips.map((t) =>
        h("div", { fontFamily: "Martian Mono", fontSize: 18, padding: "9px 16px", borderRadius: 10, background: C.surface, border: `1.5px solid ${C.line}` }, t))),
    ),
    footer(`${p.name} · ${p.headline}`),
  );
}

export async function renderPng(node: Node): Promise<Uint8Array> {
  const svg = await satori(node as never, { width: OG_W, height: OG_H, fonts: await loadFonts() });
  return new Resvg(svg, { fitTo: { mode: "width", value: OG_W } }).render().asPng();
}
