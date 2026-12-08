// The only module that knows where content lives.
// POC: a JSON file in the repo. To move to Supabase (or any database), keep these
// types and replace the body of loadContent() with queries; pages do not change.
import data from "../data/content.json";

export interface Seo { title: string; description: string }
export interface Profile {
  name: string; headline: string; subheadline: string; intro: string; featuredTech: string[];
  cvUrl: string; email: string; githubUrl: string; linkedinUrl: string;
}
/** A layer of the stack. crossCutting draws it as a rail beside the other layers (e.g. observability); foundation draws it as the full-width base. */
export interface Expertise { category: string; technologies: string[]; proof: string; crossCutting: boolean; foundation: boolean; icon: string }
/** Four-part case study. `confirm` lists evidence still missing; it shows only in /admin, never on the site. */
export interface CaseStudy {
  slug: string; name: string; title: string; summary: string; role: string; period: string;
  context: string; problem: string; decisions: string[]; impact: string[]; technologies: string[];
  confirm: string[]; published: boolean; icon: string;
}
/** start/end are "YYYY-MM"; an empty end means the role is current. */
export interface Job { company: string; companyUrl: string; title: string; start: string; end: string; featured: boolean; highlights: string[] }
export interface Education { name: string; detail: string; period: string }
export interface Step { title: string; body: string; icon: string }
export interface Content {
  seo: Seo; profile: Profile; expertise: Expertise[]; caseStudies: CaseStudy[];
  experience: Job[]; earlier: string; education: Education[]; workflow: Step[];
}

export async function loadContent(): Promise<Content> {
  return data as Content;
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
