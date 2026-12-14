import { useState, type FormEvent, type KeyboardEvent } from "react";
import { parseTagString } from "../db";
import type { CreateMissionLogInput } from "../types";

interface QuickCaptureProps {
  classifications: string[];
  onCapture: (input: CreateMissionLogInput) => Promise<void>;
  onAddClassification: (name: string) => Promise<void>;
}

export default function QuickCapture({
  classifications,
  onCapture,
  onAddClassification,
}: QuickCaptureProps) {
  const [text, setText] = useState("");
  const [title, setTitle] = useState("");
  const [classification, setClassification] = useState(classifications[0] ?? "Idea");
  const [tagsRaw, setTagsRaw] = useState("");
  const [showOptions, setShowOptions] = useState(false);
  const [newClassification, setNewClassification] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submitEntry = async () => {
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Write or paste something before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await onCapture({
        originalText: trimmed,
        title: title.trim(),
        classification,
        tags: parseTagString(tagsRaw),
      });
      setText("");
      setTitle("");
      setTagsRaw("");
      setFeedback("Saved locally to this browser.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save entry.");
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void submitEntry();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void submitEntry();
    }
  };

  const handleAddCustomClassification = async () => {
    const cleaned = newClassification.trim();
    if (!cleaned) return;
    await onAddClassification(cleaned);
    setClassification(cleaned);
    setNewClassification("");
  };

  return (
    <form className="ml-capture-card" onSubmit={handleSubmit} aria-label="Quick Capture">
      <div className="ml-capture-head">
        <div>
          <p className="kicker">Quick Capture · Local Only</p>
          <h2 className="ml-capture-title">Capture first. Organize later.</h2>
        </div>
        <span className="ml-status-pill ml-status-private">Private · IndexedDB</span>
      </div>

      <label htmlFor="ml-quick-text" className="sr-only">
        Mission Log entry text
      </label>
      <textarea
        id="ml-quick-text"
        className="ml-textarea ml-capture-textarea"
        rows={4}
        placeholder="Jot down an idea, observation, experiment note, or reflection..."
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (error) setError(null);
          if (feedback) setFeedback(null);
        }}
        onKeyDown={handleKeyDown}
        disabled={saving}
      />

      <div className="ml-capture-bar">
        <div className="ml-capture-inline">
          <label htmlFor="ml-quick-class" className="sr-only">
            Classification
          </label>
          <select
            id="ml-quick-class"
            className="ml-select"
            value={classification}
            onChange={(e) => setClassification(e.target.value)}
            disabled={saving}
          >
            {classifications.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ml-text-btn"
            aria-expanded={showOptions}
            onClick={() => setShowOptions((prev) => !prev)}
          >
            {showOptions ? "Hide details" : "+ Title & tags"}
          </button>
        </div>

        <button
          type="submit"
          className="btn btn-primary ml-save-btn"
          disabled={saving || text.trim().length === 0}
        >
          {saving ? "Saving..." : "Save entry"}
        </button>
      </div>

      {showOptions && (
        <div className="ml-capture-extra">
          <div className="ml-field">
            <label htmlFor="ml-quick-title">Optional title</label>
            <input
              id="ml-quick-title"
              type="text"
              className="ml-input"
              placeholder="Leave blank to capture without a title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="ml-field">
            <label htmlFor="ml-quick-tags">Tags (comma-separated)</label>
            <input
              id="ml-quick-tags"
              type="text"
              className="ml-input"
              placeholder="robotics, sensors, idea"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
            />
          </div>
          <div className="ml-field ml-field-inline">
            <label htmlFor="ml-new-class">Add custom classification</label>
            <div className="ml-inline-add">
              <input
                id="ml-new-class"
                type="text"
                className="ml-input"
                placeholder="e.g. Hardware Note"
                value={newClassification}
                onChange={(e) => setNewClassification(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void handleAddCustomClassification()}
                disabled={!newClassification.trim()}
              >
                Add
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p className="ml-alert ml-alert-error" role="alert">
          {error}
        </p>
      )}
      {feedback && (
        <p className="ml-alert ml-alert-success" role="status">
          {feedback}
        </p>
      )}
    </form>
  );
}
