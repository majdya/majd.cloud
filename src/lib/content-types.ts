// The content schema, shared by every content source and by the pages.
// A source (JSON file, Supabase, MongoDB...) must return exactly this shape.
export interface Seo { title: string; description: string }
export interface Profile {
  name: string; headline: string; subheadline: string; intro: string; featuredTech: string[];
  cvUrl: string; email: string; githubUrl: string; linkedinUrl: string;
  /** Image URL for the hero photo. Empty shows the placeholder picked by `avatar`. */
  photo?: string;
  /** Placeholder drawn while there is no photo: "monogram", "slab" or "contour". */
  avatar?: "monogram" | "slab" | "contour";
}
/** A layer of the stack. `short` is its label on the 3D stack (falls back to category). crossCutting draws it dashed on top (e.g. observability); foundation draws it dark at the base.
 *  `ai` says how AI is part of the work on this layer; empty or missing leaves the layer unmarked. */
export interface Expertise { category: string; short?: string; technologies: string[]; proof: string; ai?: string; crossCutting: boolean; foundation: boolean; icon: string }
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
/** What AI drafted and what I decided in one pull request of this site. The PR list itself comes from GitHub; a note adds the story. */
export interface BuildNote { pr: number; title: string; merged: string; ai: string; decided: string }
/** A sample incident for the log triage demo. Each log line names the group it belongs to (an index into groups; group 0 is the cause). */
export interface TriageIncident { name: string; lines: { text: string; group: number }[]; groups: { title: string; body: string }[]; cause: string; next: string; confirm: string }
/** The contact form. Topics show as pick-one chips; an empty list hides them. */
export interface Contact { title: string; lede: string; topics?: string[]; success: string }
/** Seasonal decorations (Christmas). Each piece is a flag, so they can be switched on again next year.
 *  from/to are "MM-DD" by the visitor's own date (a window may wrap the new year). Outside it nothing shows. */
export interface Season {
  enabled: boolean; name: "xmas"; from: string; to: string;
  /** Christmas colour theme as the default while the season is on (a visitor's own pick still wins). */
  theme: boolean;
  snow: boolean;
  /** The hat on the hero avatar. */
  hat: boolean;
  /** A Christmas tree emoji in place of the back-to-top arrow on the floating dock. */
  tree?: boolean;
  /** A gift emoji in place of the envelope on the dock's Contact button. */
  gift?: boolean;
  /** A bell emoji on the theme-menu button. */
  bell?: boolean;
  /** A star as the browser tab icon. */
  star?: boolean;
  /** Ornament hunt: five ornaments hidden on the home page, a counter in the dock, and a "Get in touch" message when all are found. */
  hunt?: boolean;
  /** Typing "xmas" or the Konami code brings a blizzard and Santa's sleigh. */
  code?: boolean;
  /** String of lights: "top" (under the top bar), "headline" (over the hero title) or "" for none. */
  lights: "top" | "headline" | "";
}
export interface Content {
  seo: Seo; profile: Profile; expertise: Expertise[]; caseStudies: CaseStudy[];
  experience: Job[]; earlier: string; education: Education[]; workflow: Step[];
  /** owner/name of this site's repository; its merged PRs make the build trail. Empty hides the trail. */
  siteRepo?: string;
  buildNotes?: BuildNote[];
  /** Slug of the case study about how this site was built. It shows in the AI section instead of with the production case studies. */
  workflowStudy?: string;
  /** Sample incidents for the log triage demo. Empty hides it. */
  triage?: TriageIncident[];
  /** The contact form at the end of the home page. Missing hides it. */
  contact?: Contact;
  /** Seasonal decorations. Missing or enabled:false shows none. */
  season?: Season;
}
