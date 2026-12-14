import { useMemo, useState } from "react";
import { DEFAULT_KB_CATEGORIES } from "../../knowledge-base/types";
import { parseTagString } from "../db";
import { downloadTextFile } from "../download";
import { generateKnowledgeBaseDraft } from "../publication";
import type { MissionLogEntry } from "../types";

interface KbDraftModalProps {
  entry: MissionLogEntry;
  onClose: () => void;
}

export default function KbDraftModal({ entry, onClose }: KbDraftModalProps) {
  const initialDraft = useMemo(() => generateKnowledgeBaseDraft(entry), [entry]);
  const [title, setTitle] = useState(
    entry.title || entry.aiMetadata?.generatedTitle || "Untitled Knowledge Base Draft",
  );
  const [description, setDescription] = useState(
    entry.summary ||
      entry.aiMetadata?.summary ||
      `Expanded technical note inspired by Mission Log (${entry.classification}).`,
  );
  const [category, setCategory] = useState<string>(DEFAULT_KB_CATEGORIES[0]);
  const [tagsRaw, setTagsRaw] = useState(entry.tags.join(", "));
  const [body, setBody] = useState(entry.originalText);
  const [feedback, setFeedback] = useState<string | null>(null);

  const preview = useMemo(
    () =>
      generateKnowledgeBaseDraft(entry, {
        title,
        description,
        category,
        tags: parseTagString(tagsRaw),
        body,
      }),
    [entry, title, description, category, tagsRaw, body],
  );

  const handleDownload = () => {
    downloadTextFile(preview.filename, preview.content, "text/markdown");
    setFeedback(
      `Downloaded ${preview.filename}. Place it in src/content/knowledge-base/${preview.filename} and remove "draft: true" when ready to publish.`,
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(preview.content);
      setFeedback("Copied Markdown draft to clipboard.");
    } catch {
      setFeedback("Could not copy automatically — use Download .md instead.");
    }
  };

  return (
    <div className="ml-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="ml-kbdraft-title">
      <div className="ml-modal">
        <div className="ml-modal-head">
          <div>
            <p className="kicker">Knowledge Base Promotion</p>
            <h2 id="ml-kbdraft-title">Create Knowledge Base Draft</h2>
          </div>
          <button type="button" className="ml-close-btn" onClick={onClose} aria-label="Close modal">
            ✕
          </button>
        </div>

        <p className="ml-muted-note">
          Creates a separate Markdown file (<code>src/content/knowledge-base/{preview.filename}</code>)
          with <code>draft: true</code>. Your original Mission Log entry remains untouched.
        </p>

        <div className="ml-modal-form">
          <div className="ml-field">
            <label htmlFor="kb-draft-title">Article title</label>
            <input
              id="kb-draft-title"
              type="text"
              className="ml-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="ml-field-row">
            <div className="ml-field">
              <label htmlFor="kb-draft-category">Knowledge Base category</label>
              <select
                id="kb-draft-category"
                className="ml-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                {DEFAULT_KB_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div className="ml-field">
              <label htmlFor="kb-draft-tags">Tags</label>
              <input
                id="kb-draft-tags"
                type="text"
                className="ml-input"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
              />
            </div>
          </div>

          <div className="ml-field">
            <label htmlFor="kb-draft-desc">Description</label>
            <input
              id="kb-draft-desc"
              type="text"
              className="ml-input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="ml-field">
            <label htmlFor="kb-draft-body">Initial draft body</label>
            <textarea
              id="kb-draft-body"
              className="ml-textarea"
              rows={5}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          <details className="ml-preview-details">
            <summary>Preview generated Markdown ({initialDraft.filename && preview.filename})</summary>
            <pre className="ml-code-preview">
              <code>{preview.content}</code>
            </pre>
          </details>
        </div>

        {feedback && (
          <p className="ml-alert ml-alert-success" role="status">
            {feedback}
          </p>
        )}

        <div className="ml-modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Close
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void handleCopy()}>
            Copy Markdown
          </button>
          <button type="button" className="btn btn-primary" onClick={handleDownload}>
            Download {preview.filename}
          </button>
        </div>
      </div>
    </div>
  );
}
