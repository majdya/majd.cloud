// The only module that knows where content lives.
// POC: a JSON file in the repo. To move to Supabase (or any database), keep these
// types and replace the body of loadContent() with queries; pages do not change.
import data from "../data/content.json";

export interface Profile { name: string; headline: string; intro: string; email: string; githubUrl: string; linkedinUrl: string }
export interface StackLayer { name: string; tools: string; proof: string; highlight: boolean }
export interface AiStep { title: string; body: string }
export interface CaseStudy { slug: string; title: string; tags: string[]; summary: string; body: string; published: boolean }
/** start/end are "YYYY-MM"; an empty end means the role is current. */
export interface Job { company: string; companyUrl: string; title: string; start: string; end: string; featured: boolean; highlights: string[] }
export interface Content { profile: Profile; stack: StackLayer[]; aiSteps: AiStep[]; caseStudies: CaseStudy[]; experience: Job[] }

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
