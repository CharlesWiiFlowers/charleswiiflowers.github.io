import { beforeEach, describe, expect, it, vi } from "vitest";
import { openAiCompatibleProvider, type AiProviderConfig } from "./ai/provider";
import {
  analyzeImportConflicts,
  applyBackupImport,
  createBackupPayload,
  validateBackupPayload,
} from "./backup";
import {
  clearAllLocalData,
  createEntry,
  getCustomClassifications,
  getEntry,
  importBackupEntries,
  listEntries,
  mergeAiMetadata,
  saveCustomClassifications,
  updateEntry,
  validateClassification,
} from "./db";
import { filterPrivateEntries } from "./filters";

describe("Mission Log IndexedDB persistence & domain rules", () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it("creates, retrieves, and persists entries across fresh reads", async () => {
    const created = await createEntry({
      originalText: "Test accelerometer drift at 100Hz sampling rate.",
      title: "IMU drift test",
      classification: "Experiment",
      tags: ["robotics", "imu", "Robotics"],
    });

    expect(created.id).toBeTruthy();
    expect(created.classification).toBe("Experiment");
    expect(created.tags).toEqual(["robotics", "imu"]);
    expect(created.publicationStatus).toBe("private");

    const fetched = await getEntry(created.id);
    expect(fetched).toEqual(created);

    const all = await listEntries();
    expect(all).toHaveLength(1);
    expect(all[0].originalText).toBe("Test accelerometer drift at 100Hz sampling rate.");
  });

  it("enforces classification presence and supports custom extensible classifications", async () => {
    expect(validateClassification("Idea")).toBe(true);
    expect(validateClassification("   ")).toBe(false);

    const defaulted = await createEntry({
      originalText: "Quick note with no explicit classification.",
      classification: "   ",
    });
    expect(defaulted.classification).toBe("Idea");

    await expect(updateEntry(defaulted.id, { classification: "" })).rejects.toThrow(
      /classification/i,
    );

    const savedCustom = await saveCustomClassifications(["Hardware Note", "Idea", "Hardware Note"]);
    expect(savedCustom).toEqual(["Hardware Note"]);
    expect(await getCustomClassifications()).toEqual(["Hardware Note"]);
  });

  it("preserves original text history on manual edits", async () => {
    const entry = await createEntry({
      originalText: "Initial raw field observation.",
      classification: "Observation",
    });

    const edited = await updateEntry(entry.id, {
      originalText: "Refined field observation after recalibration.",
    });

    expect(edited.originalText).toBe("Refined field observation after recalibration.");
    expect(edited.originalTextHistory).toHaveLength(1);
    expect(edited.originalTextHistory[0].text).toBe("Initial raw field observation.");
  });

  it("preserves originalText during AI enrichment and generates a title only when missing", async () => {
    const untitled = await createEntry({
      originalText: "Battery voltage sagged 180mV when transmitting telemetry burst.",
      classification: "Observation",
    });
    const titled = await createEntry({
      originalText: "Solar panel current dropped under partial shadow.",
      title: "Partial shading test",
      classification: "Experiment",
    });

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                title: "Telemetry Burst Voltage Sag",
                classification: "Discovery",
                summary: "Observed 180mV battery sag during RF telemetry transmission.",
                tags: ["battery", "telemetry"],
              }),
            },
          },
        ],
      }),
    }) as unknown as typeof fetch;

    const config: AiProviderConfig = {
      providerId: "openai-compatible",
      baseUrl: "https://api.example.com/v1",
      apiKey: "test-key",
      model: "gpt-4o-mini",
      storage: "session",
    };

    const aiUntitled = await openAiCompatibleProvider.enrich(
      { entry: untitled, availableClassifications: ["Idea", "Observation", "Discovery"] },
      config,
      mockFetch,
    );
    const mergedUntitled = mergeAiMetadata(untitled, aiUntitled);
    expect(mergedUntitled.originalText).toBe(untitled.originalText);
    expect(mergedUntitled.title).toBe("");
    expect(mergedUntitled.aiMetadata?.generatedTitle).toBe("Telemetry Burst Voltage Sag");
    expect(mergedUntitled.aiMetadata?.suggestedTags).toEqual(["battery", "telemetry"]);

    const aiTitled = await openAiCompatibleProvider.enrich(
      { entry: titled, availableClassifications: ["Idea", "Experiment"] },
      config,
      mockFetch,
    );
    const mergedTitled = mergeAiMetadata(titled, aiTitled);
    expect(mergedTitled.originalText).toBe(titled.originalText);
    expect(mergedTitled.title).toBe("Partial shading test");
    expect(mergedTitled.aiMetadata?.generatedTitle).toBeUndefined();
  });

  it("handles AI provider failures gracefully without corrupting entries", async () => {
    const entry = await createEntry({
      originalText: "Offline test note.",
      classification: "Idea",
    });

    const failingFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
    }) as unknown as typeof fetch;

    await expect(
      openAiCompatibleProvider.enrich(
        { entry, availableClassifications: ["Idea"] },
        {
          providerId: "openai-compatible",
          baseUrl: "https://api.example.com/v1",
          apiKey: "test-key",
          model: "gpt-4o-mini",
          storage: "session",
        },
        failingFetch,
      ),
    ).rejects.toThrow(/HTTP 503/);

    expect((await getEntry(entry.id))?.originalText).toBe("Offline test note.");
  });

  it("filters and searches entries accurately", async () => {
    const e1 = await createEntry({
      originalText: "Rust UART DMA ring buffer sketch.",
      classification: "Idea",
      tags: ["rust", "embedded"],
    });
    const e2 = await createEntry({
      originalText: "Watched a documentary about Apollo guidance computer.",
      classification: "Reflection",
      tags: ["space"],
    });

    expect(filterPrivateEntries([e1, e2], { query: "DMA" })).toHaveLength(1);
    expect(filterPrivateEntries([e1, e2], { classification: "Reflection" })).toEqual([e2]);
    expect(filterPrivateEntries([e1, e2], { tag: "rust" })).toEqual([e1]);
  });

  it("exports, validates, detects conflicts, and imports backups safely", async () => {
    const e1 = await createEntry({
      originalText: "First local note",
      classification: "Idea",
      tags: ["alpha"],
    });
    const e2 = await createEntry({
      originalText: "Second local note",
      classification: "Experiment",
      tags: ["beta"],
    });

    const backup = createBackupPayload([e1, e2], ["Hardware Note"]);
    const validated = validateBackupPayload(JSON.parse(JSON.stringify(backup)));
    expect(validated.valid).toBe(true);

    // Invalid payloads must be rejected
    const invalid = validateBackupPayload({
      schemaVersion: 99,
      entries: [{ id: "bad", originalText: "", createdAt: "not-a-date", classification: "" }],
    });
    expect(invalid.valid).toBe(false);

    // Malformed aiMetadata or publicDraft must be rejected before restore
    const malformedAi = validateBackupPayload({
      schemaVersion: 1,
      entries: [
        {
          ...e1,
          aiMetadata: { suggestedTags: "not-an-array" },
        },
      ],
    });
    expect(malformedAi.valid).toBe(false);

    const malformedDraft = validateBackupPayload({
      schemaVersion: 1,
      entries: [
        {
          ...e1,
          publicDraft: { title: "Ok", body: "Ok", classification: "Idea", tags: "not-an-array" },
        },
      ],
    });
    expect(malformedDraft.valid).toBe(false);

    // Conflict handling
    const modifiedE1 = { ...e1, originalText: "Modified in backup" };
    const e3 = {
      ...e2,
      id: "new-entry-id",
      originalText: "Brand new from backup",
    };

    const conflicts = analyzeImportConflicts([e1, e2], [modifiedE1, e3]);
    expect(conflicts.newEntries).toHaveLength(1);
    expect(conflicts.conflictingEntries).toHaveLength(1);

    const mergeSkip = applyBackupImport([e1, e2], [modifiedE1, e3], "merge-skip");
    expect(mergeSkip.find((x) => x.id === e1.id)?.originalText).toBe("First local note");
    expect(mergeSkip).toHaveLength(3);

    const mergeOverwrite = applyBackupImport([e1, e2], [modifiedE1, e3], "merge-overwrite");
    expect(mergeOverwrite.find((x) => x.id === e1.id)?.originalText).toBe("Modified in backup");
    expect(mergeOverwrite).toHaveLength(3);

    const replaced = applyBackupImport([e1, e2], [e3], "replace");
    expect(replaced).toEqual([e3]);

    // Merging directly in IndexedDB preserves entries created concurrently (e.g. another tab)
    const concurrentEntry = await createEntry({
      originalText: "Saved in another tab while backup modal was open",
      classification: "Observation",
    });
    const mergedInDb = await importBackupEntries([modifiedE1, e3], "merge-skip");
    expect(mergedInDb.some((x) => x.id === concurrentEntry.id)).toBe(true);
    expect(mergedInDb.some((x) => x.id === e3.id)).toBe(true);
    expect(mergedInDb.find((x) => x.id === e1.id)?.originalText).toBe("First local note");

    const overwrittenInDb = await importBackupEntries([modifiedE1], "merge-overwrite");
    expect(overwrittenInDb.some((x) => x.id === concurrentEntry.id)).toBe(true);
    expect(overwrittenInDb.find((x) => x.id === e1.id)?.originalText).toBe("Modified in backup");
  });
});
