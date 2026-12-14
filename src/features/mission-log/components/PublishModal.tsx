import { useState } from "react";
import { parseTagString } from "../db";
import { downloadTextFile } from "../download";
import {
  buildDefaultPublicDraft,
  buildPublishedArtifact,
  buildPublishedEntry,
} from "../publication";
import type {
  MissionLogEntry,
  MissionLogPublicDraft,
  PublishedMissionLogEntry,
} from "../types";

interface PublishModalProps {
  entry: MissionLogEntry;
  existingPublished: PublishedMissionLogEntry[];
  classifications: string[];
  onSaveDraft: (
    draft: MissionLogPublicDraft,
    exported: boolean,
    publishedEntry?: PublishedMissionLogEntry,
  ) => Promise<void>;
  onClose: () => void;
}

export default function PublishModal({
  entry,
  existingPublished,
  classifications,
  onSaveDraft,
  onClose,
}: PublishModalProps) {
  const initial = buildDefaultPublicDraft(entry);
  const [title, setTitle] = useState(initial.title);
  const [body, setBody] = useState(initial.body);
  const [summary, setSummary] = useState(initial.summary ?? "");
  const [classification, setClassification] = useState(initial.classification);
  const [tagsRaw, setTagsRaw] = useState(initial.tags.join(", "));
  const [approved, setApproved] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const buildCurrentDraft = (): MissionLogPublicDraft => ({
    title: title.trim(),
    body: body.trim(),
    summary: summary.trim(),
    classification,
    tags: parseTagString(tagsRaw),
    updatedAt: new Date().toISOString(),
  });

  const handleSaveDraftOnly = async () => {
    setError(null);
    const draft = buildCurrentDraft();
    await onSaveDraft(draft, false);
    setStatusMessage("Public draft saved locally. Private original text was not modified.");
  };

  const handleExportArtifact = async () => {
    setError(null);
    setStatusMessage(null);
    try {
      const draft = buildCurrentDraft();
      const publishedEntry = buildPublishedEntry(entry, draft);
      const artifact = buildPublishedArtifact(existingPublished, publishedEntry);
      const json = JSON.stringify(artifact, null, 2);
      downloadTextFile("published-mission-log.json", json, "application/json");
      await onSaveDraft(draft, true, publishedEntry);
      setStatusMessage(
        "Downloaded published-mission-log.json. Replace src/data/published-mission-log.json, commit, and push to main to publish.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not generate publication artifact.");
    }
  };

  const handleCopyJson = async () => {
    setError(null);
    try {
      const draft = buildCurrentDraft();
      const publishedEntry = buildPublishedEntry(entry, draft);
      const artifact = buildPublishedArtifact(existingPublished, publishedEntry);
      await navigator.clipboard.writeText(JSON.stringify(artifact, null, 2));
      await onSaveDraft(draft, true, publishedEntry);
      setStatusMessage("Copied publication JSON to clipboard.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Clipboard copy failed.");
    }
  };

  return (
    <div className="ml-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ml-publish-title">
      <div className="ml-modal">
        <div className="ml-modal-head">
          <div>
            <p className="kicker">Selective Publication</p>
            <h2 id="ml-publish-title">Prepare entry for public release</h2>
          </div>
          <button type="button" className="ml-close-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <div className="ml-alert ml-alert-warning" role="note">
          <strong>Public exposure notice:</strong> Once committed to{" "}
          <code>src/data/published-mission-log.json</code> and deployed, this version will be
          publicly visible on GitHub Pages. Editing this public draft will{" "}
          <strong>never</strong> modify your private original entry, and no other private entries
          are included in the export.
        </div>

        <div className="ml-modal-form">
          <div className="ml-field">
            <label htmlFor="pub-title">Public title</label>
            <input
              id="pub-title"
              type="text"
              className="ml-input"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setApproved(false);
              }}
            />
          </div>

          <div className="ml-field-row">
            <div className="ml-field">
              <label htmlFor="pub-class">Classification</label>
              <select
                id="pub-class"
                className="ml-select"
                value={classification}
                onChange={(e) => {
                  setClassification(e.target.value);
                  setApproved(false);
                }}
              >
                {classifications.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="ml-field">
              <label htmlFor="pub-tags">Public tags (comma-separated)</label>
              <input
                id="pub-tags"
                type="text"
                className="ml-input"
                value={tagsRaw}
                onChange={(e) => {
                  setTagsRaw(e.target.value);
                  setApproved(false);
                }}
              />
            </div>
          </div>

          <div className="ml-field">
            <label htmlFor="pub-summary">Optional public summary</label>
            <input
              id="pub-summary"
              type="text"
              className="ml-input"
              value={summary}
              onChange={(e) => {
                setSummary(e.target.value);
                setApproved(false);
              }}
            />
          </div>

          <div className="ml-field">
            <label htmlFor="pub-body">Public content</label>
            <textarea
              id="pub-body"
              className="ml-textarea"
              rows={6}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                setApproved(false);
              }}
            />
          </div>

          <label className="ml-checkbox-row">
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => setApproved(e.target.checked)}
            />
            <span>
              I reviewed this text and explicitly approve making it public in the repository.
            </span>
          </label>
        </div>

        <div className="ml-publish-steps">
          <p className="ml-steps-title">How static publication works:</p>
          <ol>
            <li>Download <code>published-mission-log.json</code> below.</li>
            <li>
              Replace <code>src/data/published-mission-log.json</code> in the repository.
            </li>
            <li>Commit and push to <code>main</code> — GitHub Actions deploys it automatically.</li>
          </ol>
        </div>

        {error && (
          <p className="ml-alert ml-alert-error" role="alert">
            {error}
          </p>
        )}
        {statusMessage && (
          <p className="ml-alert ml-alert-success" role="status">
            {statusMessage}
          </p>
        )}

        <div className="ml-modal-actions">
          <button type="button" className="btn btn-ghost" onClick={() => void handleSaveDraftOnly()}>
            Save draft only
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => void handleCopyJson()}
            disabled={!approved}
          >
            Copy JSON
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleExportArtifact()}
            disabled={!approved}
          >
            Export published-mission-log.json
          </button>
        </div>
      </div>
    </div>
  );
}
