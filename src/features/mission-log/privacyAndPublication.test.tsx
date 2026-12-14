import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";
import publishedData from "../../data/published-mission-log.json";
import { parseFrontmatter } from "../knowledge-base/frontmatter";
import { clearAllLocalData, createEntry, getEntry, updateEntry } from "./db";
import MissionLogPage from "./MissionLogPage";
import {
  buildDefaultPublicDraft,
  buildPublishedArtifact,
  buildPublishedEntry,
  generateKnowledgeBaseDraft,
} from "./publication";
import type { PublishedMissionLogArtifact } from "./types";

describe("Privacy, Selective Publication, and Knowledge Base Draft isolation", () => {
  beforeEach(async () => {
    await clearAllLocalData();
  });

  it("never includes unapproved private entries or private fields in public artifacts", async () => {
    const secretPrivate = await createEntry({
      originalText: "SUPER PRIVATE JOURNAL THOUGHT — DO NOT PUBLISH",
      classification: "Reflection",
      tags: ["personal"],
    });
    const toPublish = await createEntry({
      originalText: "Raw private notes about PID tuning.",
      title: "PID Tuning Field Note",
      classification: "Experiment",
      tags: ["robotics", "control"],
    });

    const editedOriginal = await updateEntry(toPublish.id, {
      originalText: "Raw private notes about PID tuning (with private bench details).",
    });

    const draft = {
      ...buildDefaultPublicDraft(editedOriginal),
      title: "Clean Public PID Note",
      body: "Polished public summary of PID tuning lessons learned.",
    };

    // Saving a public draft must NOT alter the private originalText
    const afterDraftSave = await updateEntry(editedOriginal.id, { publicDraft: draft });
    expect(afterDraftSave.originalText).toBe(
      "Raw private notes about PID tuning (with private bench details).",
    );

    const approved = buildPublishedEntry(afterDraftSave, draft);
    const existing = (publishedData as PublishedMissionLogArtifact).entries;
    const artifact = buildPublishedArtifact(existing, approved);

    const serialized = JSON.stringify(artifact);
    expect(serialized).not.toContain("SUPER PRIVATE JOURNAL THOUGHT");
    expect(serialized).not.toContain(secretPrivate.id);
    expect(serialized).not.toContain("originalTextHistory");
    expect(serialized).not.toContain("aiMetadata");
    expect(serialized).not.toContain("private bench details");
    expect(artifact.entries.some((e) => e.id === toPublish.id && e.title === "Clean Public PID Note")).toBe(
      true,
    );
  });

  it("creates a separate Knowledge Base Markdown draft without modifying the Mission Log entry", async () => {
    const entry = await createEntry({
      originalText: "Observed resonance at 42 Hz on the prototype rover frame.",
      title: "Rover Frame Resonance",
      classification: "Experiment",
      tags: ["robotics", "mechanics"],
    });

    const beforeSnapshot = JSON.stringify(entry);
    const kbDraft = generateKnowledgeBaseDraft(entry, {
      category: "Experiment",
      description: "Measuring structural resonance on a lightweight rover chassis.",
    });

    expect(kbDraft.filename).toBe("rover-frame-resonance.md");
    const parsed = parseFrontmatter(kbDraft.content);
    expect(parsed.data.title).toBe("Rover Frame Resonance");
    expect(parsed.data.category).toBe("Experiment");
    expect(parsed.data.draft).toBe(true);
    expect(parsed.body).toContain("Observed resonance at 42 Hz");

    // Original entry in memory and IndexedDB must be completely untouched
    expect(JSON.stringify(entry)).toBe(beforeSnapshot);
    const persisted = await getEntry(entry.id);
    expect(persisted?.originalText).toBe(entry.originalText);
    expect(persisted?.publicationStatus).toBe("private");

    // Clearing the draft body explicitly must NOT restore the original private text
    const clearedDraft = generateKnowledgeBaseDraft(entry, { body: "   " });
    expect(clearedDraft.content).not.toContain("Observed resonance at 42 Hz");
  });

  it("persists quick-captured private entries across reload and never shows them in the Published tab", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <MemoryRouter initialEntries={["/mission-log?view=local"]}>
        <MissionLogPage />
      </MemoryRouter>,
    );

    const textarea = await screen.findByPlaceholderText(/jot down an idea/i);
    await user.type(textarea, "Private orbit maneuver idea 9942");
    await user.click(screen.getByRole("button", { name: /save entry/i }));

    await waitFor(() => {
      expect(screen.getByText(/saved locally to this browser/i)).toBeInTheDocument();
    });

    // Simulate page refresh by unmounting and remounting
    unmount();

    render(
      <MemoryRouter initialEntries={["/mission-log?view=local"]}>
        <MissionLogPage />
      </MemoryRouter>,
    );

    expect(await screen.findAllByText(/Private orbit maneuver idea 9942/i)).not.toHaveLength(0);

    // Switch to Published tab: private entry MUST NOT appear
    await user.click(screen.getByRole("tab", { name: /published field notes/i }));
    expect(screen.queryByText(/Private orbit maneuver idea 9942/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/Why capture-first field notes work better than polished wikis/i),
    ).toBeInTheDocument();
  });

  it("resets publication approval when draft fields are modified after checking approval", async () => {
    const user = userEvent.setup();
    await createEntry({
      originalText: "Initial draft content for approval test.",
      title: "Approval Test Note",
      classification: "Idea",
    });

    render(
      <MemoryRouter initialEntries={["/mission-log?view=local"]}>
        <MissionLogPage />
      </MemoryRouter>,
    );

    await screen.findByRole("heading", { name: "Approval Test Note" });
    await user.click(screen.getByRole("button", { name: /prepare for publication/i }));

    const checkbox = screen.getByRole("checkbox", { name: /explicitly approve/i });
    const exportBtn = screen.getByRole("button", { name: /export published-mission-log\.json/i });
    expect(exportBtn).toBeDisabled();

    await user.click(checkbox);
    expect(checkbox).toBeChecked();
    expect(exportBtn).toBeEnabled();

    const bodyInput = screen.getByLabelText(/public content/i);
    await user.type(bodyInput, " edited after approval");
    expect(checkbox).not.toBeChecked();
    expect(exportBtn).toBeDisabled();
  });
});
