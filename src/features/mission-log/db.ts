import {
  DEFAULT_CLASSIFICATIONS,
  type CreateMissionLogInput,
  type MissionLogAiMetadata,
  type MissionLogEntry,
  type MissionLogPublicDraft,
} from "./types";

export const DB_NAME = "cosmic-place-mission-log";
export const DB_VERSION = 1;
const ENTRIES_STORE = "entries";
const META_STORE = "meta";
const CUSTOM_CLASSIFICATIONS_KEY = "customClassifications";

export function generateEntryId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `ml-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function normalizeClassification(raw?: string): string {
  const trimmed = (raw ?? "").trim();
  return trimmed.length > 0 ? trimmed : DEFAULT_CLASSIFICATIONS[0];
}

export function normalizeTags(tags?: string[]): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const tag of tags) {
    const clean = tag.trim().replace(/^#+/, "");
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function parseTagString(raw: string): string[] {
  return normalizeTags(raw.split(/[,;\n]+/));
}

export function validateClassification(value: string): boolean {
  return typeof value === "string" && value.trim().length > 0;
}

export function buildNewEntry(input: CreateMissionLogInput, now = new Date().toISOString()): MissionLogEntry {
  const originalText = input.originalText.trim();
  if (!originalText) {
    throw new Error("Entry text cannot be empty.");
  }
  const classification = normalizeClassification(input.classification);
  return {
    id: generateEntryId(),
    originalText,
    originalTextHistory: [],
    title: (input.title ?? "").trim(),
    createdAt: now,
    updatedAt: now,
    classification,
    tags: normalizeTags(input.tags),
    summary: (input.summary ?? "").trim(),
    publicationStatus: "private",
  };
}

/**
 * Applies AI metadata to an entry without EVER modifying `originalText` or
 * `originalTextHistory`. Title is generated only when the entry has no user title.
 */
export function mergeAiMetadata(
  entry: MissionLogEntry,
  ai: MissionLogAiMetadata,
  options?: { applyClassification?: boolean },
  now = new Date().toISOString(),
): MissionLogEntry {
  const hasUserTitle = entry.title.trim().length > 0;
  const sanitizedAi: MissionLogAiMetadata = {
    ...ai,
    generatedTitle: hasUserTitle ? undefined : ai.generatedTitle?.trim() || undefined,
    suggestedClassification: ai.suggestedClassification?.trim() || undefined,
    summary: ai.summary?.trim() || undefined,
    suggestedTags: ai.suggestedTags ? normalizeTags(ai.suggestedTags) : undefined,
    processedAt: ai.processedAt ?? now,
  };

  const nextClassification =
    options?.applyClassification && sanitizedAi.suggestedClassification
      ? normalizeClassification(sanitizedAi.suggestedClassification)
      : normalizeClassification(entry.classification);

  return {
    ...entry,
    originalText: entry.originalText,
    originalTextHistory: entry.originalTextHistory,
    classification: nextClassification,
    aiMetadata: sanitizedAi,
    updatedAt: now,
  };
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available in this browser."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(ENTRIES_STORE)) {
        const store = db.createObjectStore(ENTRIES_STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
        store.createIndex("classification", "classification", { unique: false });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
}

function runTransaction<T>(
  storeName: string,
  mode: IDBTransactionMode,
  executor: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        let settled = false;
        let result: T;
        const fail = (err: unknown) => {
          if (settled) return;
          settled = true;
          db.close();
          reject(err instanceof Error ? err : new Error("IndexedDB operation failed."));
        };

        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = executor(store);
        req.onsuccess = () => {
          result = req.result;
        };
        req.onerror = () => fail(req.error ?? new Error("IndexedDB operation failed."));
        tx.oncomplete = () => {
          if (settled) return;
          settled = true;
          db.close();
          resolve(result);
        };
        tx.onerror = () => fail(tx.error ?? new Error("IndexedDB transaction failed."));
        tx.onabort = () => fail(tx.error ?? new Error("IndexedDB transaction aborted."));
      }),
  );
}

export async function listEntries(): Promise<MissionLogEntry[]> {
  const rows = await runTransaction<MissionLogEntry[]>(ENTRIES_STORE, "readonly", (store) =>
    store.getAll(),
  );
  return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getEntry(id: string): Promise<MissionLogEntry | undefined> {
  return runTransaction<MissionLogEntry | undefined>(ENTRIES_STORE, "readonly", (store) =>
    store.get(id),
  );
}

export async function createEntry(input: CreateMissionLogInput): Promise<MissionLogEntry> {
  const entry = buildNewEntry(input);
  await runTransaction(ENTRIES_STORE, "readwrite", (store) => store.put(entry));
  return entry;
}

export interface UpdateEntryPatch {
  title?: string;
  originalText?: string;
  classification?: string;
  tags?: string[];
  summary?: string;
  aiMetadata?: MissionLogAiMetadata;
  publicationStatus?: "private" | "exported";
  publicDraft?: MissionLogPublicDraft;
}

export async function updateEntry(
  id: string,
  patch: UpdateEntryPatch,
): Promise<MissionLogEntry> {
  const existing = await getEntry(id);
  if (!existing) {
    throw new Error(`Mission Log entry "${id}" not found.`);
  }

  const now = new Date().toISOString();
  let nextOriginalText = existing.originalText;
  let nextHistory = existing.originalTextHistory ?? [];

  if (patch.originalText !== undefined) {
    const trimmed = patch.originalText.trim();
    if (!trimmed) {
      throw new Error("Original text cannot be empty.");
    }
    if (trimmed !== existing.originalText) {
      nextHistory = [
        ...nextHistory,
        { text: existing.originalText, editedAt: now },
      ];
      nextOriginalText = trimmed;
    }
  }

  const nextClassification =
    patch.classification !== undefined
      ? (() => {
          if (!validateClassification(patch.classification)) {
            throw new Error("Classification cannot be empty.");
          }
          return patch.classification.trim();
        })()
      : existing.classification;

  const updated: MissionLogEntry = {
    ...existing,
    title: patch.title !== undefined ? patch.title.trim() : existing.title,
    originalText: nextOriginalText,
    originalTextHistory: nextHistory,
    classification: nextClassification,
    tags: patch.tags !== undefined ? normalizeTags(patch.tags) : existing.tags,
    summary: patch.summary !== undefined ? patch.summary.trim() : existing.summary,
    aiMetadata: patch.aiMetadata !== undefined ? patch.aiMetadata : existing.aiMetadata,
    publicationStatus:
      patch.publicationStatus !== undefined
        ? patch.publicationStatus
        : existing.publicationStatus,
    publicDraft: patch.publicDraft !== undefined ? patch.publicDraft : existing.publicDraft,
    updatedAt: now,
  };

  await runTransaction(ENTRIES_STORE, "readwrite", (store) => store.put(updated));
  return updated;
}

export async function saveEntryDirect(entry: MissionLogEntry): Promise<MissionLogEntry> {
  await runTransaction(ENTRIES_STORE, "readwrite", (store) => store.put(entry));
  return entry;
}

export async function deleteEntry(id: string): Promise<void> {
  await runTransaction(ENTRIES_STORE, "readwrite", (store) => store.delete(id));
}

export async function replaceAllEntries(entries: MissionLogEntry[]): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, "readwrite");
    const store = tx.objectStore(ENTRIES_STORE);
    store.clear();
    for (const entry of entries) {
      store.put(entry);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to replace entries."));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Replace entries transaction aborted."));
    };
  });
}

export async function upsertEntries(entries: MissionLogEntry[]): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(ENTRIES_STORE, "readwrite");
    const store = tx.objectStore(ENTRIES_STORE);
    for (const entry of entries) {
      store.put(entry);
    }
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to upsert entries."));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Upsert entries transaction aborted."));
    };
  });
}

export async function importBackupEntries(
  incoming: MissionLogEntry[],
  mode: "merge-skip" | "merge-overwrite" | "replace",
): Promise<MissionLogEntry[]> {
  const db = await openDatabase();
  return new Promise<MissionLogEntry[]>((resolve, reject) => {
    let settled = false;
    let finalEntries: MissionLogEntry[] = [];
    const fail = (err: unknown) => {
      if (settled) return;
      settled = true;
      db.close();
      reject(err instanceof Error ? err : new Error("Failed to import backup entries."));
    };

    const tx = db.transaction(ENTRIES_STORE, "readwrite");
    const store = tx.objectStore(ENTRIES_STORE);

    if (mode === "replace") {
      store.clear();
      for (const entry of incoming) {
        store.put(entry);
      }
      finalEntries = [...incoming].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else {
      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const current = getAllReq.result as MissionLogEntry[];
        const byId = new Map<string, MissionLogEntry>();
        for (const entry of current) {
          byId.set(entry.id, entry);
        }
        for (const entry of incoming) {
          if (mode === "merge-skip" && byId.has(entry.id)) {
            continue;
          }
          store.put(entry);
          byId.set(entry.id, entry);
        }
        finalEntries = Array.from(byId.values()).sort((a, b) =>
          b.createdAt.localeCompare(a.createdAt),
        );
      };
      getAllReq.onerror = () =>
        fail(getAllReq.error ?? new Error("Failed to read existing entries for merge."));
    }

    tx.oncomplete = () => {
      if (settled) return;
      settled = true;
      db.close();
      resolve(finalEntries);
    };
    tx.onerror = () => fail(tx.error ?? new Error("Failed to import backup entries."));
    tx.onabort = () => fail(tx.error ?? new Error("Import backup transaction aborted."));
  });
}

export async function getCustomClassifications(): Promise<string[]> {
  const record = await runTransaction<{ key: string; value: string[] } | undefined>(
    META_STORE,
    "readonly",
    (store) => store.get(CUSTOM_CLASSIFICATIONS_KEY),
  );
  return Array.isArray(record?.value) ? record.value : [];
}

export async function saveCustomClassifications(classifications: string[]): Promise<string[]> {
  const defaultsLower = new Set<string>(DEFAULT_CLASSIFICATIONS.map((c) => c.toLowerCase()));
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of classifications) {
    const item = raw.trim();
    if (!item) continue;
    const lower = item.toLowerCase();
    if (defaultsLower.has(lower) || seen.has(lower)) continue;
    seen.add(lower);
    cleaned.push(item);
  }
  await runTransaction(META_STORE, "readwrite", (store) =>
    store.put({ key: CUSTOM_CLASSIFICATIONS_KEY, value: cleaned }),
  );
  return cleaned;
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([ENTRIES_STORE, META_STORE], "readwrite");
    tx.objectStore(ENTRIES_STORE).clear();
    tx.objectStore(META_STORE).clear();
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error("Failed to clear Mission Log database."));
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error ?? new Error("Clear database transaction aborted."));
    };
  });
}
