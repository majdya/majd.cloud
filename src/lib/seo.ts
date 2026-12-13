// schema.org structured data (JSON-LD) for search engines. Facts come from content.json only.
import type { CaseStudy, Content } from "./content-types";

/** The person behind the site: name, title, current employer, skills and profile links. */
export function person({ profile, experience }: Pick<Content, "profile" | "experience">, site: URL) {
  // Current roles at a named company (an entry without a company link, like independent consulting, is left out).
  const current = experience.filter((j) => !j.end && j.companyUrl).map((j) => ({ "@type": "Organization", name: j.company }));
  return {
    "@type": "Person",
    "@id": new URL("/#person", site).href,
    name: profile.name,
    url: site.href,
    jobTitle: profile.headline,
    description: profile.intro,
    knowsAbout: profile.featuredTech,
    ...(current.length && { worksFor: current.length === 1 ? current[0] : current }),
    sameAs: [profile.githubUrl, profile.linkedinUrl].filter(Boolean),
  };
}

/** Home page: the person and the website, linked. */
export function homeLd(content: Content, site: URL) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      person(content, site),
      { "@type": "WebSite", "@id": new URL("/#website", site).href, url: site.href, name: content.profile.name, description: content.seo.description, publisher: { "@id": new URL("/#person", site).href } },
    ],
  };
}

/** A case study page: an article written by the person. */
export function studyLd(study: CaseStudy, content: Content, site: URL, pageUrl: URL) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: `${study.title} at ${study.name}`,
    description: study.summary,
    url: pageUrl.href,
    image: new URL(`/og/${study.slug}.png`, site).href,
    keywords: study.technologies.join(", "),
    about: { "@type": "Organization", name: study.name },
    author: person(content, site),
  };
}

/** A Writing post: a blog posting by the person. */
export function postLd(post: { title: string; summary: string; date: Date; tags: string[] }, slug: string, content: Content, site: URL, pageUrl: URL) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.summary,
    url: pageUrl.href,
    datePublished: post.date.toISOString().slice(0, 10),
    image: new URL(`/og/writing-${slug}.png`, site).href,
    keywords: post.tags.join(", "),
    author: person(content, site),
  };
}
