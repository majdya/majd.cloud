// The downloadable CV (/cv.pdf), drawn at build time from the same content as the site, so the two never drift.
// PDFKit lays out real text (selectable, searchable, readable by applicant tracking systems) with the site's fonts.
// Colours are the default "Ink" theme from src/styles/base.css; keep them in step (src/lib/og.ts uses the same).
// Admin-only fields (case study `confirm` lists) are never read here.
import PDFDocument from "pdfkit";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { formatMonth } from "./content";
import type { Content } from "./content-types";

const C = { ink: "#121417", muted: "#5c6066", line: "#d8d6cf", blue: "#26355e", red: "#c93b25" };
const SITE = "https://www.majd.cloud";
/** Every link back to the site carries ?ref=cv, so the visit log credits the CV as the channel. */
const siteLink = (path = "/") => `${SITE}${path}?ref=cv`;

const require = createRequire(import.meta.url);
const font = (pkg: string, file: string) => readFile(require.resolve(`@fontsource/${pkg}/files/${file}`));

const A4 = { w: 595.28, h: 841.89 };
const M = { x: 48, top: 40, bottom: 48 };
const W = A4.w - M.x * 2;

export async function renderCv(content: Content): Promise<Buffer> {
  const { profile, expertise, caseStudies, experience, earlier, education, workflow } = content;
  const [regular, semibold, heavy, mono] = await Promise.all([
    font("geologica", "geologica-latin-400-normal.woff"),
    font("geologica", "geologica-latin-600-normal.woff"),
    font("geologica", "geologica-latin-800-normal.woff"),
    font("martian-mono", "martian-mono-latin-400-normal.woff"),
  ]);

  const doc = new PDFDocument({
    size: "A4", margins: { top: M.top, bottom: M.bottom, left: M.x, right: M.x }, bufferPages: true,
    info: { Title: `${profile.name} CV`, Author: profile.name, Subject: profile.headline, Keywords: profile.featuredTech.join(", ") },
  });
  doc.registerFont("r", regular).registerFont("sb", semibold).registerFont("xb", heavy).registerFont("mono", mono);
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((ok) => doc.on("end", () => ok(Buffer.concat(chunks))));

  const bottom = A4.h - M.bottom;
  /** Start a new page when the next block (its height estimated) would not fit, so headings never sit alone. */
  const ensure = (h: number) => { if (doc.y + h > bottom) doc.addPage(); };
  const rule = (y: number, color = C.line) => doc.moveTo(M.x, y).lineTo(M.x + W, y).lineWidth(0.6).strokeColor(color).stroke();

  const heading = (title: string) => {
    ensure(44);
    doc.moveDown(0.6);
    const y = doc.y;
    doc.rect(M.x, y + 2.2, 5, 5).fill(C.red);
    doc.font("mono").fontSize(7.5).fillColor(C.blue).text(title.toUpperCase(), M.x + 12, y, { characterSpacing: 1.2, width: W - 12 });
    rule(doc.y + 3);
    doc.y += 9;
    doc.x = M.x;
  };
  const para = (text: string, opts: { size?: number; color?: string; indent?: number; gap?: number } = {}) => {
    const { size = 9.5, color = C.ink, indent = 0, gap = 0 } = opts;
    doc.font("r").fontSize(size).fillColor(color).text(text, M.x + indent, doc.y, { width: W - indent, lineGap: 1.3 });
    doc.y += gap;
  };
  const bullet = (text: string, indent = 0) => {
    ensure(14);
    const y = doc.y;
    doc.circle(M.x + indent + 2.5, y + 5.6, 1.4).fill(C.blue);
    para(text, { indent: indent + 11, size: 9, gap: 0.5 });
  };

  // Header: name, title, subline, then the channels that exist in content (empty fields are left out).
  doc.font("xb").fontSize(25).fillColor(C.ink).text(profile.name, M.x, M.top, { width: W });
  doc.font("sb").fontSize(13).fillColor(C.blue).text(profile.headline, { width: W });
  doc.moveDown(0.15);
  doc.font("mono").fontSize(7.8).fillColor(C.muted).text(profile.subheadline, { characterSpacing: 0.4, width: W });
  doc.moveDown(0.6);
  const channels = [
    { label: "www.majd.cloud", url: siteLink() },
    profile.email && { label: profile.email, url: `mailto:${profile.email}` },
    profile.linkedinUrl && { label: profile.linkedinUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), url: profile.linkedinUrl },
    profile.githubUrl && { label: profile.githubUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), url: profile.githubUrl },
  ].filter(Boolean) as { label: string; url: string }[];
  doc.font("mono").fontSize(8.2);
  const cy = doc.y;
  let cx = M.x;
  channels.forEach((c, i) => {
    if (i > 0) { doc.fillColor(C.line).text("/", cx + 6, cy, { lineBreak: false }); cx += 6 + doc.widthOfString("/") + 6; }
    doc.fillColor(i === 0 ? C.red : C.ink).text(c.label, cx, cy, { link: c.url, underline: false, lineBreak: false });
    cx += doc.widthOfString(c.label);
  });
  doc.x = M.x;
  doc.y = cy + 12;
  rule(doc.y + 6, C.ink);
  doc.y += 14;

  para(profile.intro, { size: 9.8, color: C.ink });

  // Skills: one row per layer of the Expertise stack.
  heading("Core skills");
  const labelW = 128;
  for (const e of expertise) {
    ensure(16);
    const y = doc.y;
    doc.font("sb").fontSize(9).fillColor(C.ink).text(e.category, M.x, y, { width: labelW - 8 });
    const after = doc.y;
    doc.font("r").fontSize(9).fillColor(C.muted).text(e.technologies.join(", "), M.x + labelW, y, { width: W - labelW, lineGap: 1.4 });
    doc.y = Math.max(after, doc.y) + 2.5;
  }

  // Experience, newest first like the site's timeline. A role with a published case study links to it.
  heading("Experience");
  const studies = caseStudies.filter((c) => c.published);
  const jobs = [...experience].sort((a, b) => b.start.localeCompare(a.start));
  jobs.forEach((j, i) => {
    ensure(34 + j.highlights.length * 13);
    if (i > 0) doc.y += 5;
    const y = doc.y;
    const dates = `${formatMonth(j.start)} – ${formatMonth(j.end)}`;
    doc.font("mono").fontSize(7.8).fillColor(C.muted);
    const dw = doc.widthOfString(dates);
    doc.text(dates, M.x + W - dw, y + 2, { lineBreak: false });
    doc.font("sb").fontSize(10.6).fillColor(C.ink).text(j.title, M.x, y, { width: W - dw - 12, continued: true })
      .font("r").fillColor(C.blue).text(`  ${j.company}`, j.companyUrl ? { link: j.companyUrl, underline: false } : {});
    doc.y += 3;
    j.highlights.forEach((h) => bullet(h));
    const study = studies.find((s) => s.name.toLowerCase() === j.company.toLowerCase());
    if (study) {
      doc.font("mono").fontSize(7.8).fillColor(C.red)
        .text(`Case study: ${study.title} ->`, M.x + 11, doc.y + 1, { link: siteLink(`/work/${study.slug}/`), underline: false, width: W - 11 });
    }
  });
  if (earlier) { doc.y += 8; ensure(16); para(earlier, { size: 9, color: C.muted }); }

  // AI: the workflow steps, then where AI is part of the work on each layer (only what content.json states).
  const aiNotes = expertise.map((e) => e.ai).filter((a): a is string => !!a);
  if (workflow.length || aiNotes.length) {
    heading("How I work with AI");
    if (workflow.length) {
      // The steps as one line (Define -> Generate -> Review -> Verify); the site shows each step's detail.
      ensure(16);
      const wy = doc.y;
      let wx = M.x;
      workflow.forEach((s, i) => {
        if (i > 0) {
          doc.font("mono").fontSize(8).fillColor(C.red).text("->", wx + 8, wy + 1, { lineBreak: false });
          wx += 16 + doc.widthOfString("->");
        }
        doc.font("sb").fontSize(9.2).fillColor(C.blue).text(s.title, wx, wy, { lineBreak: false });
        wx += doc.widthOfString(s.title);
      });
      doc.x = M.x;
      doc.y = wy + 13;
      doc.y += 4;
    }
    aiNotes.forEach((a) => bullet(a));
  }

  if (education.length) {
    heading("Education and courses");
    for (const e of education) {
      ensure(14);
      const y = doc.y;
      doc.font("mono").fontSize(7.8).fillColor(C.muted);
      const dw = doc.widthOfString(e.period);
      doc.text(e.period, M.x + W - dw, y + 1.5, { lineBreak: false });
      doc.font("sb").fontSize(9.2).fillColor(C.ink).text(`${e.name}  `, M.x, y, { width: W - dw - 12, continued: true })
        .font("r").fontSize(8.6).fillColor(C.muted).text(e.detail, { lineGap: 1.4 });
      doc.y += 3;
    }
  }

  // Footer on every page: where the live version is, and the page count.
  const range = doc.bufferedPageRange();
  const stamp = new Date().toLocaleDateString("en-GB", { month: "short", year: "numeric" });
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    const fy = A4.h - 34;
    doc.font("mono").fontSize(7).fillColor(C.muted);
    // Writing below the bottom margin would make PDFKit add a page; lift the margin while drawing the footer.
    doc.page.margins.bottom = 0;
    doc.text(`Up to date at www.majd.cloud · ${stamp}`, M.x, fy, { link: siteLink(), lineBreak: false, underline: false });
    const pn = `${i + 1} / ${range.count}`;
    doc.text(pn, M.x + W - doc.widthOfString(pn), fy, { lineBreak: false });
    doc.page.margins.bottom = M.bottom;
  }

  doc.end();
  return done;
}
