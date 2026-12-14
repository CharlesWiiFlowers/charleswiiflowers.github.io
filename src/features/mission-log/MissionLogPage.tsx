import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import publishedData from "../../data/published-mission-log.json";
import {
  getAiProvider,
  loadAiConfig,
  type AiProviderConfig,
} from "./ai/provider";
import { type BackupImportMode } from "./backup";
import AiSettingsPanel from "./components/AiSettingsPanel";
import BackupPanel from "./components/BackupPanel";
import KbDraftModal from "./components/KbDraftModal";
import PublishModal from "./components/PublishModal";
import QuickCapture from "./components/QuickCapture";
import {
  createEntry,
  deleteEntry,
  getCustomClassifications,
  getEntry,
  importBackupEntries,
  listEntries,
  mergeAiMetadata,
  normalizeTags,
  parseTagString,
  saveCustomClassifications,
  saveEntryDirect,
  updateEntry,
} from "./db";
import { filterPrivateEntries, filterPublishedEntries } from "./filters";
import {
  DEFAULT_CLASSIFICATIONS,
  type CreateMissionLogInput,
  type MissionLogBackup,
  type MissionLogEntry,
  type MissionLogPublicDraft,
  type PublishedMissionLogArtifact,
  type PublishedMissionLogEntry,
} from "./types";
import "./MissionLog.css";

const publishedArtifact = publishedData as PublishedMissionLogArtifact;
const publishedEntries = publishedArtifact.entries;

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function entryDisplayTitle(entry: MissionLogEntry): string {
  if (entry.title.trim()) return entry.title;
  if (entry.aiMetadata?.generatedTitle) return entry.aiMetadata.generatedTitle;
  const firstLine = entry.originalText.split("\n")[0].trim();
  return firstLine.length > 68 ? `${firstLine.slice(0, 68)}…` : firstLine || "Untitled entry";
}

export default function MissionLogPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("view") === "local" ? "local" : "published";

  // Public view state
  const [pubQuery, setPubQuery] = useState("");
  const [pubClassification, setPubClassification] = useState("all");
  const [pubTag, setPubTag] = useState("all");

  // Private local view state
  const [entries, setEntries] = useState<MissionLogEntry[]>([]);
  const [customClassifications, setCustomClassifications] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [privQuery, setPrivQuery] = useState("");
  const [privClassification, setPrivClassification] = useState("all");
  const [privTag, setPrivTag] = useState("all");
  const [privStatus, setPrivStatus] = useState<"all" | "private" | "exported">("all");

  // Utility panels & modals
  const [showBackup, setShowBackup] = useState(false);
  const [showAiSettings, setShowAiSettings] = useState(false);
  const [aiConfig, setAiConfig] = useState<AiProviderConfig>(() => loadAiConfig());
  const [aiBusyId, setAiBusyId] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiNotice, setAiNotice] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editText, setEditText] = useState("");
  const [editClass, setEditClass] = useState("Idea");
  const [editTags, setEditTags] = useState("");
  const [editSummary, setEditSummary] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [publishEntry, setPublishEntry] = useState<MissionLogEntry | null>(null);
  const [exportFeedBase, setExportFeedBase] = useState<PublishedMissionLogEntry[]>(
    () => publishedEntries,
  );
  const [kbDraftEntry, setKbDraftEntry] = useState<MissionLogEntry | null>(null);

  const refreshLocal = useCallback(async () => {
    setLoading(true);
    setStorageError(null);
    try {
      const [loadedEntries, loadedCustom] = await Promise.all([
        listEntries(),
        getCustomClassifications(),
      ]);
      setEntries(loadedEntries);
      setCustomClassifications(loadedCustom);
      setSelectedId((prev) => {
        if (prev && loadedEntries.some((e) => e.id === prev)) return prev;
        return loadedEntries[0]?.id ?? null;
      });
    } catch (err) {
      setStorageError(
        err instanceof Error
          ? err.message
          : "Could not access IndexedDB in this browser.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshLocal();
  }, [refreshLocal]);

  const setView = (view: "published" | "local") => {
    const next = new URLSearchParams(searchParams);
    if (view === "local") {
      next.set("view", "local");
    } else {
      next.delete("view");
    }
    setSearchParams(next, { replace: true });
  };

  const allClassifications = useMemo(() => {
    const set = new Set<string>([...DEFAULT_CLASSIFICATIONS, ...customClassifications]);
    for (const entry of entries) {
      if (entry.classification) set.add(entry.classification);
    }
    return Array.from(set);
  }, [customClassifications, entries]);

  const privateTags = useMemo(() => {
    const set = new Set<string>();
    for (const entry of entries) {
      for (const tag of entry.tags) set.add(tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [entries]);

  const publicClassifications = useMemo(() => {
    const set = new Set<string>();
    for (const entry of publishedEntries) set.add(entry.classification);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, []);

  const publicTags = useMemo(() => {
    const set = new Set<string>();
    for (const entry of publishedEntries) {
      for (const tag of entry.tags) set.add(tag);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, []);

  const filteredPublished = useMemo(
    () =>
      filterPublishedEntries(publishedEntries, {
        query: pubQuery,
        classification: pubClassification,
        tag: pubTag,
      }),
    [pubQuery, pubClassification, pubTag],
  );

  const filteredPrivate = useMemo(
    () =>
      filterPrivateEntries(entries, {
        query: privQuery,
        classification: privClassification,
        tag: privTag,
        status: privStatus,
      }),
    [entries, privQuery, privClassification, privTag, privStatus],
  );

  const selectedEntry = useMemo(
    () => entries.find((e) => e.id === selectedId) ?? null,
    [entries, selectedId],
  );

  const recentEntries = useMemo(() => entries.slice(0, 4), [entries]);

  const handleCapture = async (input: CreateMissionLogInput) => {
    const created = await createEntry(input);
    setEntries((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setEditing(false);
  };

  const handleAddClassification = async (name: string) => {
    const updated = await saveCustomClassifications([...customClassifications, name]);
    setCustomClassifications(updated);
  };

  const startEditing = (entry: MissionLogEntry) => {
    setEditTitle(entry.title);
    setEditText(entry.originalText);
    setEditClass(entry.classification);
    setEditTags(entry.tags.join(", "));
    setEditSummary(entry.summary);
    setEditing(true);
    setAiError(null);
    setAiNotice(null);
  };

  const handleSaveEdit = async () => {
    if (!selectedEntry) return;
    const updated = await updateEntry(selectedEntry.id, {
      title: editTitle,
      originalText: editText,
      classification: editClass,
      tags: parseTagString(editTags),
      summary: editSummary,
    });
    setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setEditing(false);
  };

  const handleDelete = async (id: string) => {
    await deleteEntry(id);
    setEntries((prev) => {
      const remaining = prev.filter((item) => item.id !== id);
      if (selectedId === id) {
        setSelectedId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    setConfirmDeleteId(null);
    setEditing(false);
  };

  const handleEnrichWithAi = async (entry: MissionLogEntry) => {
    setAiBusyId(entry.id);
    setAiError(null);
    setAiNotice(null);
    try {
      const provider = getAiProvider(aiConfig.providerId);
      const result = await provider.enrich(
        { entry, availableClassifications: allClassifications },
        aiConfig,
      );
      const latest = await getEntry(entry.id);
      if (!latest) {
        setAiNotice("Entry was deleted while AI enrichment was running; suggestions were discarded.");
        return;
      }
      const merged = mergeAiMetadata(latest, result);
      await saveEntryDirect(merged);
      setEntries((prev) => prev.map((item) => (item.id === merged.id ? merged : item)));
      setAiNotice(
        "AI suggestions stored separately from your original text. Original text was preserved.",
      );
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI enrichment failed.");
    } finally {
      setAiBusyId(null);
    }
  };

  const handleApplySuggestedClassification = async (entry: MissionLogEntry) => {
    const suggested = entry.aiMetadata?.suggestedClassification;
    if (!suggested) return;
    const updated = await updateEntry(entry.id, { classification: suggested });
    setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleMergeSuggestedTags = async (entry: MissionLogEntry) => {
    const suggested = entry.aiMetadata?.suggestedTags ?? [];
    if (suggested.length === 0) return;
    const updated = await updateEntry(entry.id, {
      tags: normalizeTags([...entry.tags, ...suggested]),
    });
    setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
  };

  const handleImportBackup = async (backup: MissionLogBackup, mode: BackupImportMode) => {
    const nextEntries = await importBackupEntries(backup.entries, mode);
    const currentCustom = await getCustomClassifications();
    const mergedCustom = await saveCustomClassifications([
      ...currentCustom,
      ...backup.customClassifications,
    ]);
    setEntries(nextEntries);
    setCustomClassifications(mergedCustom);
    setSelectedId(nextEntries[0]?.id ?? null);
    setEditing(false);
    setConfirmDeleteId(null);
  };

  const handleSavePublicDraft = async (
    draft: MissionLogPublicDraft,
    exported: boolean,
    publishedRecord?: PublishedMissionLogEntry,
  ) => {
    if (!publishEntry) return;
    const updated = await updateEntry(publishEntry.id, {
      publicDraft: draft,
      publicationStatus: exported ? "exported" : publishEntry.publicationStatus,
    });
    setEntries((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setPublishEntry(updated);
    if (exported && publishedRecord) {
      setExportFeedBase((prev) => {
        const byId = new Map<string, PublishedMissionLogEntry>();
        for (const item of prev) {
          byId.set(item.id, item);
        }
        byId.set(publishedRecord.id, publishedRecord);
        return Array.from(byId.values()).sort((a, b) =>
          b.publishedAt.localeCompare(a.publishedAt),
        );
      });
    }
  };

  return (
    <div className="ml-page">
      <header className="section-card ml-hero">
        <div className="kb-breadcrumb">
          <Link to="/">← Back to Cosmic Place</Link>
        </div>
        <p className="kicker">Mission Log · Field Journal</p>
        <h1 className="ml-title">Personal Field Notes &amp; Published Dispatches</h1>
        <p className="ml-lede">
          A private-first space for capturing ideas, observations, and experiments locally in your
          browser, paired with an explicit public dispatch feed.
        </p>

        <div className="ml-mode-tabs" role="tablist" aria-label="Mission Log sections">
          <button
            type="button"
            role="tab"
            id="tab-published"
            aria-selected={activeTab === "published"}
            aria-controls="panel-published"
            className={`ml-tab ${activeTab === "published" ? "is-active" : ""}`}
            onClick={() => setView("published")}
          >
            Published Field Notes ({publishedEntries.length})
          </button>
          <button
            type="button"
            role="tab"
            id="tab-local"
            aria-selected={activeTab === "local"}
            aria-controls="panel-local"
            className={`ml-tab ${activeTab === "local" ? "is-active" : ""}`}
            onClick={() => setView("local")}
          >
            Local Private Workspace ({entries.length})
          </button>
        </div>
      </header>

      {activeTab === "published" ? (
        <section
          id="panel-published"
          role="tabpanel"
          aria-labelledby="tab-published"
          className="ml-published-section"
        >
          <div className="section-card ml-pub-controls">
            <div className="ml-pub-banner">
              <span className="ml-status-pill ml-status-published">Public · Git-versioned</span>
              <p className="ml-muted-note">
                Showing only entries explicitly approved and committed to{" "}
                <code>src/data/published-mission-log.json</code>. Private local entries are never
                exposed here.
              </p>
            </div>

            <div className="ml-filter-bar" role="search" aria-label="Search published entries">
              <label htmlFor="pub-search" className="sr-only">
                Search published entries
              </label>
              <input
                id="pub-search"
                type="search"
                className="ml-input"
                placeholder="Search published field notes..."
                value={pubQuery}
                onChange={(e) => setPubQuery(e.target.value)}
              />
              <select
                aria-label="Filter published by classification"
                className="ml-select"
                value={pubClassification}
                onChange={(e) => setPubClassification(e.target.value)}
              >
                <option value="all">All classifications</option>
                {publicClassifications.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter published by tag"
                className="ml-select"
                value={pubTag}
                onChange={(e) => setPubTag(e.target.value)}
              >
                <option value="all">All tags</option>
                {publicTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {filteredPublished.length === 0 ? (
            <div className="section-card ml-empty">
              <h2>No published field notes match</h2>
              <p>Try clearing the search or filter controls.</p>
            </div>
          ) : (
            <ul className="ml-pub-list" aria-label="Published Mission Log entries">
              {filteredPublished.map((item) => (
                <li key={item.id} className="section-card ml-pub-card">
                  <div className="ml-entry-meta">
                    <span className="ml-class-badge">{item.classification}</span>
                    <span className="ml-status-pill ml-status-published">Published</span>
                    <time className="ml-mono-time" dateTime={item.publishedAt}>
                      {formatTimestamp(item.publishedAt)}
                    </time>
                  </div>
                  <h2 className="ml-pub-card-title">{item.title}</h2>
                  {item.summary && <p className="ml-pub-summary">{item.summary}</p>}
                  <div className="ml-entry-body">
                    {item.body.split("\n\n").map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>
                  {item.tags.length > 0 && (
                    <ul className="kb-tag-list" aria-label="Published entry tags">
                      {item.tags.map((tag) => (
                        <li key={tag}>
                          <button
                            type="button"
                            className="kb-tag-pill"
                            onClick={() => setPubTag(tag)}
                          >
                            #{tag}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section
          id="panel-local"
          role="tabpanel"
          aria-labelledby="tab-local"
          className="ml-local-section"
        >
          <div className="ml-privacy-banner" role="note">
            <strong>Browser-local workspace (not an account):</strong> Entries are stored privately
            in this browser&apos;s IndexedDB and are never bundled into GitHub Pages. Clearing
            browser site data without exporting a JSON backup will permanently erase your entries.
          </div>

          {storageError && (
            <div className="ml-alert ml-alert-error" role="alert">
              {storageError}
            </div>
          )}

          <QuickCapture
            classifications={allClassifications}
            onCapture={handleCapture}
            onAddClassification={handleAddClassification}
          />

          <div className="ml-tools-bar">
            <button
              type="button"
              className={`btn btn-ghost ${showBackup ? "is-active-tool" : ""}`}
              aria-expanded={showBackup}
              onClick={() => setShowBackup((prev) => !prev)}
            >
              Backup &amp; Restore
            </button>
            <button
              type="button"
              className={`btn btn-ghost ${showAiSettings ? "is-active-tool" : ""}`}
              aria-expanded={showAiSettings}
              onClick={() => setShowAiSettings((prev) => !prev)}
            >
              AI Settings (Optional)
            </button>
          </div>

          {showBackup && (
            <BackupPanel
              entries={entries}
              customClassifications={customClassifications}
              onImport={handleImportBackup}
            />
          )}

          {showAiSettings && <AiSettingsPanel config={aiConfig} onChange={setAiConfig} />}

          {recentEntries.length > 0 && (
            <div className="ml-recent-strip" aria-label="Recent entries">
              <span className="ml-filter-label">Recent</span>
              <div className="ml-recent-chips">
                {recentEntries.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    className={`ml-recent-chip ${selectedId === entry.id ? "is-selected" : ""}`}
                    onClick={() => {
                      setSelectedId(entry.id);
                      setEditing(false);
                    }}
                  >
                    {entryDisplayTitle(entry)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="section-card ml-workspace">
            <div className="ml-filter-bar" role="search" aria-label="Search local Mission Log">
              <label htmlFor="priv-search" className="sr-only">
                Search local entries
              </label>
              <input
                id="priv-search"
                type="search"
                className="ml-input"
                placeholder="Search local entries, tags, summaries..."
                value={privQuery}
                onChange={(e) => setPrivQuery(e.target.value)}
              />
              <select
                aria-label="Filter local by classification"
                className="ml-select"
                value={privClassification}
                onChange={(e) => setPrivClassification(e.target.value)}
              >
                <option value="all">All classifications</option>
                {allClassifications.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter local by tag"
                className="ml-select"
                value={privTag}
                onChange={(e) => setPrivTag(e.target.value)}
              >
                <option value="all">All tags</option>
                {privateTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter local by status"
                className="ml-select"
                value={privStatus}
                onChange={(e) =>
                  setPrivStatus(e.target.value as "all" | "private" | "exported")
                }
              >
                <option value="all">All states</option>
                <option value="private">Private only</option>
                <option value="exported">Exported for publish</option>
              </select>
            </div>

            {loading ? (
              <p className="ml-muted-note">Loading local Mission Log...</p>
            ) : entries.length === 0 ? (
              <div className="ml-empty">
                <h3>Your local Mission Log is empty</h3>
                <p>
                  Use Quick Capture above to save your first private note, or import an existing
                  JSON backup.
                </p>
              </div>
            ) : (
              <div className="ml-split">
                <ul className="ml-entry-list" aria-label="Local Mission Log entries">
                  {filteredPrivate.length === 0 ? (
                    <li className="ml-empty">No local entries match these filters.</li>
                  ) : (
                    filteredPrivate.map((entry) => (
                      <li key={entry.id}>
                        <button
                          type="button"
                          className={`ml-entry-row ${selectedId === entry.id ? "is-selected" : ""}`}
                          onClick={() => {
                            setSelectedId(entry.id);
                            setEditing(false);
                            setConfirmDeleteId(null);
                            setAiError(null);
                            setAiNotice(null);
                          }}
                        >
                          <div className="ml-entry-meta">
                            <span className="ml-class-badge">{entry.classification}</span>
                            <span
                              className={`ml-status-pill ${
                                entry.publicationStatus === "exported"
                                  ? "ml-status-exported"
                                  : "ml-status-private"
                              }`}
                            >
                              {entry.publicationStatus === "exported"
                                ? "Exported"
                                : "Private"}
                            </span>
                          </div>
                          <strong className="ml-row-title">{entryDisplayTitle(entry)}</strong>
                          <span className="ml-row-snippet">
                            {entry.originalText.slice(0, 110)}
                            {entry.originalText.length > 110 ? "…" : ""}
                          </span>
                          <time className="ml-mono-time" dateTime={entry.createdAt}>
                            {formatTimestamp(entry.createdAt)}
                          </time>
                        </button>
                      </li>
                    ))
                  )}
                </ul>

                <div className="ml-detail-pane">
                  {!selectedEntry ? (
                    <div className="ml-empty">Select an entry to inspect details.</div>
                  ) : editing ? (
                    <div className="ml-detail-card">
                      <h3>Edit local entry</h3>
                      <p className="ml-muted-note">
                        Manual edits to the original text automatically save the previous version in
                        this entry&apos;s revision history.
                      </p>
                      <div className="ml-modal-form">
                        <div className="ml-field">
                          <label htmlFor="edit-title">Title (optional)</label>
                          <input
                            id="edit-title"
                            type="text"
                            className="ml-input"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                          />
                        </div>
                        <div className="ml-field-row">
                          <div className="ml-field">
                            <label htmlFor="edit-class">Classification</label>
                            <select
                              id="edit-class"
                              className="ml-select"
                              value={editClass}
                              onChange={(e) => setEditClass(e.target.value)}
                            >
                              {allClassifications.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="ml-field">
                            <label htmlFor="edit-tags">Tags</label>
                            <input
                              id="edit-tags"
                              type="text"
                              className="ml-input"
                              value={editTags}
                              onChange={(e) => setEditTags(e.target.value)}
                            />
                          </div>
                        </div>
                        <div className="ml-field">
                          <label htmlFor="edit-summary">Summary (optional)</label>
                          <input
                            id="edit-summary"
                            type="text"
                            className="ml-input"
                            value={editSummary}
                            onChange={(e) => setEditSummary(e.target.value)}
                          />
                        </div>
                        <div className="ml-field">
                          <label htmlFor="edit-text">Original text</label>
                          <textarea
                            id="edit-text"
                            className="ml-textarea"
                            rows={6}
                            value={editText}
                            onChange={(e) => setEditText(e.target.value)}
                          />
                        </div>
                      </div>
                      <div className="ml-panel-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => void handleSaveEdit()}
                          disabled={!editText.trim()}
                        >
                          Save changes
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setEditing(false)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <article className="ml-detail-card" aria-label="Entry details">
                      <div className="ml-entry-meta">
                        <span className="ml-class-badge">{selectedEntry.classification}</span>
                        <span
                          className={`ml-status-pill ${
                            selectedEntry.publicationStatus === "exported"
                              ? "ml-status-exported"
                              : "ml-status-private"
                          }`}
                        >
                          {selectedEntry.publicationStatus === "exported"
                            ? "Exported for publish"
                            : "Private · Local"}
                        </span>
                        <span className="ml-mono-id">ID: {selectedEntry.id.slice(0, 8)}</span>
                      </div>

                      <h2 className="ml-detail-title">{entryDisplayTitle(selectedEntry)}</h2>
                      <p className="ml-mono-time">
                        Created {formatTimestamp(selectedEntry.createdAt)}
                        {selectedEntry.updatedAt !== selectedEntry.createdAt
                          ? ` · Updated ${formatTimestamp(selectedEntry.updatedAt)}`
                          : ""}
                      </p>

                      {selectedEntry.summary && (
                        <p className="ml-pub-summary">{selectedEntry.summary}</p>
                      )}

                      <div className="ml-original-box">
                        <span className="ml-box-label">Original text (preserved)</span>
                        <div className="ml-entry-body">
                          {selectedEntry.originalText.split("\n").map((line, i) => (
                            <p key={i}>{line || "\u00A0"}</p>
                          ))}
                        </div>
                      </div>

                      {selectedEntry.tags.length > 0 && (
                        <ul className="kb-tag-list" aria-label="Entry tags">
                          {selectedEntry.tags.map((tag) => (
                            <li key={tag}>
                              <span className="kb-tag-pill">#{tag}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {selectedEntry.aiMetadata && (
                        <div className="ml-ai-card">
                          <div className="ml-panel-head">
                            <strong>AI Suggestions (separate from original)</strong>
                            <span className="ml-mono-time">
                              {selectedEntry.aiMetadata.model ?? selectedEntry.aiMetadata.provider}
                            </span>
                          </div>
                          {selectedEntry.aiMetadata.generatedTitle && !selectedEntry.title && (
                            <p>
                              <strong>Suggested title:</strong>{" "}
                              {selectedEntry.aiMetadata.generatedTitle}
                            </p>
                          )}
                          {selectedEntry.aiMetadata.summary && (
                            <p>
                              <strong>Summary:</strong> {selectedEntry.aiMetadata.summary}
                            </p>
                          )}
                          {selectedEntry.aiMetadata.suggestedClassification && (
                            <div className="ml-ai-row">
                              <span>
                                <strong>Classification:</strong>{" "}
                                {selectedEntry.aiMetadata.suggestedClassification}
                              </span>
                              {selectedEntry.aiMetadata.suggestedClassification !==
                                selectedEntry.classification && (
                                <button
                                  type="button"
                                  className="ml-text-btn"
                                  onClick={() =>
                                    void handleApplySuggestedClassification(selectedEntry)
                                  }
                                >
                                  Apply classification
                                </button>
                              )}
                            </div>
                          )}
                          {selectedEntry.aiMetadata.suggestedTags &&
                            selectedEntry.aiMetadata.suggestedTags.length > 0 && (
                              <div className="ml-ai-row">
                                <span>
                                  <strong>Suggested tags:</strong>{" "}
                                  {selectedEntry.aiMetadata.suggestedTags
                                    .map((t) => `#${t}`)
                                    .join(" ")}
                                </span>
                                <button
                                  type="button"
                                  className="ml-text-btn"
                                  onClick={() => void handleMergeSuggestedTags(selectedEntry)}
                                >
                                  Add tags
                                </button>
                              </div>
                            )}
                        </div>
                      )}

                      {selectedEntry.originalTextHistory.length > 0 && (
                        <details className="ml-preview-details">
                          <summary>
                            Original text revision history ({selectedEntry.originalTextHistory.length})
                          </summary>
                          <ul className="ml-history-list">
                            {selectedEntry.originalTextHistory.map((rev, idx) => (
                              <li key={`${rev.editedAt}-${idx}`}>
                                <span className="ml-mono-time">
                                  Previous version ({formatTimestamp(rev.editedAt)})
                                </span>
                                <p>{rev.text}</p>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}

                      {aiError && (
                        <p className="ml-alert ml-alert-error" role="alert">
                          {aiError}
                        </p>
                      )}
                      {aiNotice && (
                        <p className="ml-alert ml-alert-success" role="status">
                          {aiNotice}
                        </p>
                      )}

                      <div className="ml-detail-actions">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => setPublishEntry(selectedEntry)}
                        >
                          Prepare for publication
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => setKbDraftEntry(selectedEntry)}
                        >
                          Create KB draft (.md)
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => void handleEnrichWithAi(selectedEntry)}
                          disabled={aiBusyId === selectedEntry.id}
                        >
                          {aiBusyId === selectedEntry.id ? "Running AI..." : "Enrich with AI"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={() => startEditing(selectedEntry)}
                        >
                          Edit
                        </button>
                        {confirmDeleteId === selectedEntry.id ? (
                          <button
                            type="button"
                            className="btn ml-btn-danger"
                            onClick={() => void handleDelete(selectedEntry.id)}
                          >
                            Confirm delete
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-ghost"
                            onClick={() => setConfirmDeleteId(selectedEntry.id)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </article>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {publishEntry && (
        <PublishModal
          entry={publishEntry}
          existingPublished={exportFeedBase}
          classifications={allClassifications}
          onSaveDraft={handleSavePublicDraft}
          onClose={() => setPublishEntry(null)}
        />
      )}

      {kbDraftEntry && (
        <KbDraftModal entry={kbDraftEntry} onClose={() => setKbDraftEntry(null)} />
      )}
    </div>
  );
}
