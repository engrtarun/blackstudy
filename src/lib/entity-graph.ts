import { absoluteUrl, siteBase } from "./seo/site";

/**
 * Canonical `@id` URI builders shared across JSON-LD, REST `/api/v1`,
 * and MCP tool outputs so every entity resolves to one persistent graph node.
 */

export function websiteEntityId(): string {
  return `${siteBase()}/#website`;
}

export function organizationEntityId(): string {
  return `${siteBase()}/#organization`;
}

export function courseEntityId(programmeSlug: string): string {
  return `${absoluteUrl(`/courses/${programmeSlug}`)}#course`;
}

export function subjectEntityId(subjectSlug: string): string {
  return `${absoluteUrl(`/subjects/${subjectSlug}`)}#subject`;
}

export function resourceEntityId(resourceSlug: string): string {
  return `${absoluteUrl(`/library/${resourceSlug}`)}#learning-resource`;
}

export function articleEntityId(articleSlug: string): string {
  return `${absoluteUrl(`/articles/${articleSlug}`)}#article`;
}

export function profileEntityId(username: string): string {
  return `${absoluteUrl(`/u/${username}`)}#person`;
}

export function cbseSubjectEntityId(classLevel: "10" | "12", slug: string): string {
  return `${absoluteUrl(`/cbse/class-${classLevel}/${slug}`)}#learning-resource`;
}

export interface EntityRef {
  "@id": string;
  "@type": string;
  url: string;
  name?: string;
}

export function subjectEntityRef(slug: string, name?: string): EntityRef {
  return {
    "@id": subjectEntityId(slug),
    "@type": "Course",
    url: absoluteUrl(`/subjects/${slug}`),
    ...(name ? { name } : {}),
  };
}

export function resourceEntityRef(slug: string, name?: string): EntityRef {
  return {
    "@id": resourceEntityId(slug),
    "@type": "LearningResource",
    url: absoluteUrl(`/library/${slug}`),
    ...(name ? { name } : {}),
  };
}
