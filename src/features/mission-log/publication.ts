import { normalizeClassification, normalizeTags } from "./db";
import type {
  MissionLogEntry,
  MissionLogPublicDraft,
  PublishedMissionLogArtifact,
  PublishedMissionLogEntry,
} from "./types";

export function slugify(text: string): string {
  const base = text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return base || `entry-${Date.now()}`;
}

export function buildDefaultPublicDraft(
  entry: MissionLogEntry,
  now = new Date().toISOString(),
): MissionLogPublicDraft {
  if (entry.publicDraft) {
    return {
      ...entry.publicDraft,
      tags: [...entry.publicDraft.tags],
    };
  }
  const fallbackTitle =
    entry.title.trim() ||
    entry.aiMetadata?.generatedTitle?.trim() ||
    entry.originalText.split("\n")[0].slice(0, 72).trim() ||
    "Untitled Field Note";

  return {
    title: fallbackTitle,
    body: entry.originalText,
    summary: entry.summary || entry.aiMetadata?.summary || "",
    classification: normalizeClassification(entry.classification),
    tags: [...entry.tags],
    updatedAt: now,
  };
}

/**
 * Converts a single explicitly approved public draft into a public record.
 * Private fields (`originalTextHistory`, `aiMetadata`, other entries) are NEVER included.
 */
export function buildPublishedEntry(
  entry: MissionLogEntry,
  draft: MissionLogPublicDraft,
  now = new Date().toISOString(),
): PublishedMissionLogEntry {
  const title = draft.title.trim();
  const body = draft.body.trim();
  if (!title) {
    throw new Error("Public entry title is required.");
  }
  if (!body) {
    throw new Error("Public entry body is required.");
  }

  const published: PublishedMissionLogEntry = {
    id: entry.id,
    title,
    body,
    classification: normalizeClassification(draft.classification),
    tags: normalizeTags(draft.tags),
    publishedAt: now,
    originalCreatedAt: entry.createdAt,
  };

  const trimmedSummary = draft.summary?.trim();
  if (trimmedSummary) {
    published.summary = trimmedSummary;
  }

  return published;
}

/**
 * Produces the repository-ready `src/data/published-mission-log.json` artifact
 * containing ONLY previously published entries plus the newly approved entry.
 */
export function buildPublishedArtifact(
  existingPublished: PublishedMissionLogEntry[],
  approvedEntry: PublishedMissionLogEntry,
  now = new Date().toISOString(),
): PublishedMissionLogArtifact {
  const byId = new Map<string, PublishedMissionLogEntry>();
  for (const item of existingPublished) {
    byId.set(item.id, { ...item, tags: [...item.tags] });
  }
  byId.set(approvedEntry.id, approvedEntry);

  const entries = Array.from(byId.values()).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt),
  );

  return {
    schemaVersion: 1,
    updatedAt: now,
    entries,
  };
}

export interface KnowledgeBaseDraftOptions {
  title?: string;
  description?: string;
  category?: string;
  tags?: string[];
  body?: string;
  date?: string;
}

export interface KnowledgeBaseDraftArtifact {
  slug: string;
  filename: string;
  content: string;
}

function mapClassificationToKbCategory(classification: string): string {
  const lower = classification.toLowerCase();
  if (lower === "experiment") return "Experiment";
  if (lower === "discovery" || lower === "observation") return "Research Note";
  if (lower === "idea" || lower === "reflection" || lower === "experience") {
    return "Technical Article";
  }
  return "Technical Article";
}

function escapeYamlString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/**
 * Generates a separate Knowledge Base Markdown draft with YAML frontmatter
 * from a Mission Log entry. Never mutates or replaces the original entry.
 */
export function generateKnowledgeBaseDraft(
  entry: MissionLogEntry,
  options: KnowledgeBaseDraftOptions = {},
): KnowledgeBaseDraftArtifact {
  const title =
    options.title?.trim() ||
    entry.title.trim() ||
    entry.aiMetadata?.generatedTitle?.trim() ||
    "Untitled Knowledge Base Draft";

  const description =
    options.description?.trim() ||
    entry.summary.trim() ||
    entry.aiMetadata?.summary?.trim() ||
    `Expanded technical note inspired by Mission Log entry (${entry.classification}).`;

  const category =
    options.category?.trim() || mapClassificationToKbCategory(entry.classification);

  const tags = normalizeTags(
    options.tags ?? [
      ...entry.tags,
      ...(entry.aiMetadata?.suggestedTags ?? []),
    ],
  );

  const date = (options.date ?? new Date().toISOString().slice(0, 10)).slice(0, 10);
  const slug = slugify(title);
  const body = options.body !== undefined ? options.body.trim() : entry.originalText;

  const frontmatter = [
    "---",
    `title: "${escapeYamlString(title)}"`,
    `description: "${escapeYamlString(description)}"`,
    `date: "${date}"`,
    `category: "${escapeYamlString(category)}"`,
    `tags: [${tags.map((t) => `"${escapeYamlString(t)}"`).join(", ")}]`,
    "draft: true",
    "---",
    "",
    body,
    "",
    "## Next Steps to Expand",
    "",
    "- Add context, architecture diagrams, or code examples.",
    "- Remove `draft: true` from frontmatter when ready to publish publicly.",
    "",
  ].join("\n");

  return {
    slug,
    filename: `${slug}.md`,
    content: frontmatter,
  };
}
