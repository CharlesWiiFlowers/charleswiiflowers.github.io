import { normalizeTags, validateClassification } from "./db";
import type {
  MissionLogAiMetadata,
  MissionLogBackup,
  MissionLogEntry,
  MissionLogPublicDraft,
} from "./types";

export type BackupImportMode = "merge-skip" | "merge-overwrite" | "replace";

export interface BackupValidationSuccess {
  valid: true;
  backup: MissionLogBackup;
}

export interface BackupValidationFailure {
  valid: false;
  errors: string[];
}

export type BackupValidationResult = BackupValidationSuccess | BackupValidationFailure;

export interface ImportConflictAnalysis {
  newEntries: MissionLogEntry[];
  conflictingEntries: MissionLogEntry[];
  totalIncoming: number;
}

export function createBackupPayload(
  entries: MissionLogEntry[],
  customClassifications: string[] = [],
  now = new Date().toISOString(),
): MissionLogBackup {
  return {
    schemaVersion: 1,
    exportedAt: now,
    customClassifications: [...customClassifications],
    entries: entries.map((entry) => ({
      ...entry,
      tags: [...entry.tags],
      originalTextHistory: [...(entry.originalTextHistory ?? [])],
    })),
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && !Number.isNaN(Date.parse(value));
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function validateAiMetadata(
  raw: unknown,
  entryId: string,
  errors: string[],
): MissionLogAiMetadata | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isObject(raw)) {
    errors.push(`Entry "${entryId}" has a malformed 'aiMetadata' field.`);
    return undefined;
  }

  const stringFields = [
    "generatedTitle",
    "suggestedClassification",
    "summary",
    "provider",
    "model",
    "processedAt",
  ] as const;

  for (const field of stringFields) {
    if (raw[field] !== undefined && typeof raw[field] !== "string") {
      errors.push(`Entry "${entryId}" has invalid 'aiMetadata.${field}' (expected string).`);
      return undefined;
    }
  }

  if (raw.suggestedTags !== undefined && !isStringArray(raw.suggestedTags)) {
    errors.push(`Entry "${entryId}" has invalid 'aiMetadata.suggestedTags' (expected string array).`);
    return undefined;
  }

  return {
    generatedTitle: typeof raw.generatedTitle === "string" ? raw.generatedTitle.trim() || undefined : undefined,
    suggestedClassification:
      typeof raw.suggestedClassification === "string"
        ? raw.suggestedClassification.trim() || undefined
        : undefined,
    summary: typeof raw.summary === "string" ? raw.summary.trim() || undefined : undefined,
    suggestedTags: raw.suggestedTags ? normalizeTags(raw.suggestedTags) : undefined,
    provider: typeof raw.provider === "string" ? raw.provider.trim() || undefined : undefined,
    model: typeof raw.model === "string" ? raw.model.trim() || undefined : undefined,
    processedAt: typeof raw.processedAt === "string" ? raw.processedAt : undefined,
  };
}

function validatePublicDraft(
  raw: unknown,
  entryId: string,
  fallbackUpdatedAt: string,
  errors: string[],
): MissionLogPublicDraft | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isObject(raw)) {
    errors.push(`Entry "${entryId}" has a malformed 'publicDraft' field.`);
    return undefined;
  }

  if (typeof raw.title !== "string" || typeof raw.body !== "string") {
    errors.push(`Entry "${entryId}" has invalid 'publicDraft' title or body (expected strings).`);
    return undefined;
  }

  if (typeof raw.classification !== "string" || !validateClassification(raw.classification)) {
    errors.push(`Entry "${entryId}" has an invalid 'publicDraft.classification'.`);
    return undefined;
  }

  if (raw.summary !== undefined && typeof raw.summary !== "string") {
    errors.push(`Entry "${entryId}" has invalid 'publicDraft.summary' (expected string).`);
    return undefined;
  }

  if (!isStringArray(raw.tags)) {
    errors.push(`Entry "${entryId}" has invalid 'publicDraft.tags' (expected string array).`);
    return undefined;
  }

  if (raw.updatedAt !== undefined && !isValidIsoTimestamp(raw.updatedAt)) {
    errors.push(`Entry "${entryId}" has an invalid 'publicDraft.updatedAt' timestamp.`);
    return undefined;
  }

  return {
    title: raw.title.trim(),
    body: raw.body.trim(),
    summary: typeof raw.summary === "string" ? raw.summary.trim() : "",
    classification: raw.classification.trim(),
    tags: normalizeTags(raw.tags),
    updatedAt: isValidIsoTimestamp(raw.updatedAt) ? raw.updatedAt : fallbackUpdatedAt,
  };
}

export function validateBackupPayload(raw: unknown): BackupValidationResult {
  const errors: string[] = [];
  if (!isObject(raw)) {
    return { valid: false, errors: ["Backup file must be a JSON object."] };
  }

  if (raw.schemaVersion !== 1) {
    errors.push(`Unsupported or missing schemaVersion (expected 1).`);
  }

  if (!Array.isArray(raw.entries)) {
    errors.push("Backup must contain an 'entries' array.");
    return { valid: false, errors };
  }

  const seenIds = new Set<string>();
  const validatedEntries: MissionLogEntry[] = [];

  raw.entries.forEach((item, index) => {
    if (!isObject(item)) {
      errors.push(`Entry #${index + 1} is not a valid object.`);
      return;
    }

    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!id) {
      errors.push(`Entry #${index + 1} is missing a valid 'id'.`);
      return;
    }
    if (seenIds.has(id)) {
      errors.push(`Duplicate entry id "${id}" found in backup.`);
      return;
    }
    seenIds.add(id);

    const originalText = typeof item.originalText === "string" ? item.originalText.trim() : "";
    if (!originalText) {
      errors.push(`Entry "${id}" is missing non-empty 'originalText'.`);
      return;
    }

    if (!isValidIsoTimestamp(item.createdAt)) {
      errors.push(`Entry "${id}" has an invalid 'createdAt' timestamp.`);
      return;
    }

    const classification = typeof item.classification === "string" ? item.classification.trim() : "";
    if (!validateClassification(classification)) {
      errors.push(`Entry "${id}" is missing a valid 'classification'.`);
      return;
    }

    const updatedAt = isValidIsoTimestamp(item.updatedAt) ? item.updatedAt : item.createdAt;
    const tags = Array.isArray(item.tags)
      ? normalizeTags(item.tags.filter((t): t is string => typeof t === "string"))
      : [];

    const history = Array.isArray(item.originalTextHistory)
      ? item.originalTextHistory
          .filter(
            (rev): rev is { text: string; editedAt: string } =>
              isObject(rev) &&
              typeof rev.text === "string" &&
              isValidIsoTimestamp(rev.editedAt),
          )
          .map((rev) => ({ text: rev.text, editedAt: rev.editedAt }))
      : [];

    const publicationStatus =
      item.publicationStatus === "exported" ? "exported" : "private";

    const aiMetadata = validateAiMetadata(item.aiMetadata, id, errors);
    const publicDraft = validatePublicDraft(item.publicDraft, id, updatedAt, errors);

    validatedEntries.push({
      id,
      originalText,
      originalTextHistory: history,
      title: typeof item.title === "string" ? item.title.trim() : "",
      createdAt: item.createdAt,
      updatedAt,
      classification,
      tags,
      summary: typeof item.summary === "string" ? item.summary.trim() : "",
      aiMetadata,
      publicationStatus,
      publicDraft,
    });
  });

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const customClassifications = Array.isArray(raw.customClassifications)
    ? raw.customClassifications
        .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        .map((c) => c.trim())
    : [];

  return {
    valid: true,
    backup: {
      schemaVersion: 1,
      exportedAt: isValidIsoTimestamp(raw.exportedAt)
        ? raw.exportedAt
        : new Date().toISOString(),
      customClassifications,
      entries: validatedEntries,
    },
  };
}

export function analyzeImportConflicts(
  existing: MissionLogEntry[],
  incoming: MissionLogEntry[],
): ImportConflictAnalysis {
  const existingIds = new Set(existing.map((e) => e.id));
  const newEntries: MissionLogEntry[] = [];
  const conflictingEntries: MissionLogEntry[] = [];

  for (const item of incoming) {
    if (existingIds.has(item.id)) {
      conflictingEntries.push(item);
    } else {
      newEntries.push(item);
    }
  }

  return {
    newEntries,
    conflictingEntries,
    totalIncoming: incoming.length,
  };
}

export function applyBackupImport(
  existing: MissionLogEntry[],
  incoming: MissionLogEntry[],
  mode: BackupImportMode,
): MissionLogEntry[] {
  if (mode === "replace") {
    return [...incoming].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  const byId = new Map<string, MissionLogEntry>();
  for (const entry of existing) {
    byId.set(entry.id, entry);
  }

  for (const entry of incoming) {
    if (mode === "merge-skip" && byId.has(entry.id)) {
      continue;
    }
    byId.set(entry.id, entry);
  }

  return Array.from(byId.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
