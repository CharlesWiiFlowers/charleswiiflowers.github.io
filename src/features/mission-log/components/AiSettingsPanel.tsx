import { useState, type FormEvent } from "react";
import {
  clearAiConfig,
  DEFAULT_AI_CONFIG,
  saveAiConfig,
  type AiProviderConfig,
  type AiStoragePreference,
} from "../ai/provider";

interface AiSettingsPanelProps {
  config: AiProviderConfig;
  onChange: (next: AiProviderConfig) => void;
}

export default function AiSettingsPanel({ config, onChange }: AiSettingsPanelProps) {
  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [model, setModel] = useState(config.model);
  const [apiKey, setApiKey] = useState(config.apiKey);
  const [storage, setStorage] = useState<AiStoragePreference>(config.storage);
  const [status, setStatus] = useState<string | null>(null);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const next: AiProviderConfig = {
      providerId: "openai-compatible",
      baseUrl: baseUrl.trim() || DEFAULT_AI_CONFIG.baseUrl,
      model: model.trim() || DEFAULT_AI_CONFIG.model,
      apiKey: apiKey.trim(),
      storage,
    };
    saveAiConfig(next);
    onChange(next);
    setStatus(
      storage === "session"
        ? "AI settings saved for this browser tab session only."
        : "AI settings saved in browser localStorage.",
    );
  };

  const handleClear = () => {
    clearAiConfig();
    const reset = { ...DEFAULT_AI_CONFIG };
    setBaseUrl(reset.baseUrl);
    setModel(reset.model);
    setApiKey("");
    setStorage("session");
    onChange(reset);
    setStatus("Cleared saved AI settings and key.");
  };

  return (
    <section className="ml-panel" aria-labelledby="ml-ai-heading">
      <div className="ml-panel-head">
        <h3 id="ml-ai-heading">Optional AI Enrichment</h3>
        <span className="ml-panel-meta">OpenAI-compatible</span>
      </div>
      <p className="ml-muted-note">
        AI is completely optional. When triggered on an entry, it suggests a classification, tags,
        optional summary, and a title (only if the entry has no title). It{" "}
        <strong>never overwrites your original text</strong>.
      </p>

      <div className="ml-alert ml-alert-warning" role="note">
        <strong>Key storage notice:</strong> Because Cosmic Place is statically hosted with no
        backend, your API key stays in your browser (<code>sessionStorage</code> by default, or{" "}
        <code>localStorage</code> if you opt in) and requests go directly from your browser to the
        configured endpoint. Never use a shared computer with a persisted key.
      </div>

      <form className="ml-modal-form" onSubmit={handleSave}>
        <div className="ml-field-row">
          <div className="ml-field">
            <label htmlFor="ai-base-url">API Base URL</label>
            <input
              id="ai-base-url"
              type="url"
              className="ml-input"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder="https://api.openai.com/v1 or http://localhost:11434/v1"
            />
          </div>
          <div className="ml-field">
            <label htmlFor="ai-model">Model</label>
            <input
              id="ai-model"
              type="text"
              className="ml-input"
              value={model}
              onChange={(e) => setModel(e.target.value)}
              placeholder="gpt-4o-mini or llama3.2"
            />
          </div>
        </div>

        <div className="ml-field-row">
          <div className="ml-field">
            <label htmlFor="ai-key">API Key (optional for localhost Ollama)</label>
            <input
              id="ai-key"
              type="password"
              className="ml-input"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="sk-..."
              autoComplete="off"
            />
          </div>
          <div className="ml-field">
            <label htmlFor="ai-storage">Key storage</label>
            <select
              id="ai-storage"
              className="ml-select"
              value={storage}
              onChange={(e) => setStorage(e.target.value as AiStoragePreference)}
            >
              <option value="session">Session only (clears when tab closes)</option>
              <option value="local">Persist in browser localStorage</option>
            </select>
          </div>
        </div>

        {status && (
          <p className="ml-alert ml-alert-success" role="status">
            {status}
          </p>
        )}

        <div className="ml-panel-actions">
          <button type="submit" className="btn btn-primary">
            Save AI settings
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              setBaseUrl("http://localhost:11434/v1");
              setModel("llama3.2");
              setApiKey("");
            }}
          >
            Preset: Local Ollama
          </button>
          <button type="button" className="btn btn-ghost" onClick={handleClear}>
            Clear key
          </button>
        </div>
      </form>
    </section>
  );
}
