import type { MissionLogEntry, PublishedMissionLogEntry } from "./types";

export interface PrivateFilterOptions {
  query?: string;
  classification?: string;
  tag?: string;
  status?: "all" | "private" | "exported";
}

export function filterPrivateEntries(
  entries: MissionLogEntry[],
  options: PrivateFilterOptions,
): MissionLogEntry[] {
  const query = (options.query ?? "").trim().toLowerCase();
  const classification =
    options.classification && options.classification !== "all"
      ? options.classification.toLowerCase()
      : null;
  const tag = options.tag && options.tag !== "all" ? options.tag.toLowerCase() : null;
  const status = options.status && options.status !== "all" ? options.status : null;

  return entries
    .filter((entry) => {
      if (classification && entry.classification.toLowerCase() !== classification) {
        return false;
      }
      if (tag && !entry.tags.some((t) => t.toLowerCase() === tag)) {
        return false;
      }
      if (status && entry.publicationStatus !== status) {
        return false;
      }
      if (query) {
        const haystack = [
          entry.title,
          entry.originalText,
          entry.summary,
          entry.classification,
          entry.tags.join(" "),
          entry.aiMetadata?.generatedTitle ?? "",
          entry.aiMetadata?.summary ?? "",
          (entry.aiMetadata?.suggestedTags ?? []).join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export interface PublicFilterOptions {
  query?: string;
  classification?: string;
  tag?: string;
}

export function filterPublishedEntries(
  entries: PublishedMissionLogEntry[],
  options: PublicFilterOptions,
): PublishedMissionLogEntry[] {
  const query = (options.query ?? "").trim().toLowerCase();
  const classification =
    options.classification && options.classification !== "all"
      ? options.classification.toLowerCase()
      : null;
  const tag = options.tag && options.tag !== "all" ? options.tag.toLowerCase() : null;

  return entries
    .filter((entry) => {
      if (classification && entry.classification.toLowerCase() !== classification) {
        return false;
      }
      if (tag && !entry.tags.some((t) => t.toLowerCase() === tag)) {
        return false;
      }
      if (query) {
        const haystack = [
          entry.title,
          entry.body,
          entry.summary ?? "",
          entry.classification,
          entry.tags.join(" "),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(query)) {
          return false;
        }
      }
      return true;
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}
