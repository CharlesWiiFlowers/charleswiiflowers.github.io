import { useRef, useState, type ChangeEvent } from "react";
import {
  analyzeImportConflicts,
  createBackupPayload,
  validateBackupPayload,
  type BackupImportMode,
  type ImportConflictAnalysis,
} from "../backup";
import { downloadTextFile } from "../download";
import type { MissionLogBackup, MissionLogEntry } from "../types";

interface BackupPanelProps {
  entries: MissionLogEntry[];
  customClassifications: string[];
  onImport: (backup: MissionLogBackup, mode: BackupImportMode) => Promise<void>;
}

export default function BackupPanel({
  entries,
  customClassifications,
  onImport,
}: BackupPanelProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingBackup, setPendingBackup] = useState<MissionLogBackup | null>(null);
  const [conflicts, setConflicts] = useState<ImportConflictAnalysis | null>(null);
  const [mode, setMode] = useState<BackupImportMode>("merge-skip");
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleExport = () => {
    const payload = createBackupPayload(entries, customClassifications);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `cosmic-place-mission-log-backup-${dateStamp}.json`,
      JSON.stringify(payload, null, 2),
      "application/json",
    );
    setMessage(`Exported ${entries.length} local entries to JSON backup.`);
    setErrors([]);
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrors([]);
    setMessage(null);
    setPendingBackup(null);
    setConflicts(null);
    setConfirmReplace(false);

    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const validation = validateBackupPayload(parsed);
      if (!validation.valid) {
        setErrors(validation.errors);
        return;
      }
      const analysis = analyzeImportConflicts(entries, validation.backup.entries);
      setPendingBackup(validation.backup);
      setConflicts(analysis);
      setMode("merge-skip");
    } catch {
      setErrors(["Selected file is not valid JSON."]);
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleConfirmImport = async () => {
    if (!pendingBackup) return;
    if (mode === "replace" && !confirmReplace) {
      setErrors(["Confirm destructive replacement before replacing all local entries."]);
      return;
    }
    setBusy(true);
    setErrors([]);
    try {
      await onImport(pendingBackup, mode);
      setMessage(`Imported backup (${pendingBackup.entries.length} entries, mode: ${mode}).`);
      setPendingBackup(null);
      setConflicts(null);
      setConfirmReplace(false);
    } catch (err) {
      setErrors([err instanceof Error ? err.message : "Backup import failed."]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="ml-panel" aria-labelledby="ml-backup-heading">
      <div className="ml-panel-head">
        <h3 id="ml-backup-heading">Backup &amp; Portability</h3>
        <span className="ml-panel-meta">{entries.length} local entries</span>
      </div>
      <p className="ml-muted-note">
        Private Mission Log records exist only in this browser&apos;s IndexedDB. Export regular JSON
        backups — clearing browser data without a backup permanently erases private entries.
      </p>

      <div className="ml-panel-actions">
        <button type="button" className="btn btn-primary" onClick={handleExport}>
          Export JSON backup
        </button>
        <label className="btn btn-ghost ml-file-label">
          Import backup JSON
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => void handleFileChange(e)}
          />
        </label>
      </div>

      {errors.length > 0 && (
        <div className="ml-alert ml-alert-error" role="alert">
          <strong>Import validation failed:</strong>
          <ul>
            {errors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {message && (
        <p className="ml-alert ml-alert-success" role="status">
          {message}
        </p>
      )}

      {pendingBackup && conflicts && (
        <div className="ml-import-review">
          <h4>Backup validated — choose how to apply</h4>
          <p className="ml-muted-note">
            Found <strong>{conflicts.totalIncoming}</strong> entries in backup:{" "}
            <strong>{conflicts.newEntries.length}</strong> new,{" "}
            <strong>{conflicts.conflictingEntries.length}</strong> matching existing IDs.
          </p>

          <fieldset className="ml-radio-group">
            <legend className="sr-only">Import conflict strategy</legend>
            <label className="ml-radio-row">
              <input
                type="radio"
                name="import-mode"
                value="merge-skip"
                checked={mode === "merge-skip"}
                onChange={() => {
                  setMode("merge-skip");
                  setConfirmReplace(false);
                }}
              />
              <span>Merge — keep existing entries on ID conflict (safest)</span>
            </label>
            <label className="ml-radio-row">
              <input
                type="radio"
                name="import-mode"
                value="merge-overwrite"
                checked={mode === "merge-overwrite"}
                onChange={() => {
                  setMode("merge-overwrite");
                  setConfirmReplace(false);
                }}
              />
              <span>Merge — overwrite matching IDs with backup versions</span>
            </label>
            <label className="ml-radio-row">
              <input
                type="radio"
                name="import-mode"
                value="replace"
                checked={mode === "replace"}
                onChange={() => setMode("replace")}
              />
              <span>Replace all local entries with this backup (destructive)</span>
            </label>
          </fieldset>

          {mode === "replace" && (
            <label className="ml-checkbox-row ml-alert ml-alert-warning">
              <input
                type="checkbox"
                checked={confirmReplace}
                onChange={(e) => setConfirmReplace(e.target.checked)}
              />
              <span>
                I understand this will delete all {entries.length} current local entries before
                restoring the backup.
              </span>
            </label>
          )}

          <div className="ml-panel-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleConfirmImport()}
              disabled={busy || (mode === "replace" && !confirmReplace)}
            >
              {busy ? "Importing..." : "Apply import"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setPendingBackup(null);
                setConflicts(null);
                setConfirmReplace(false);
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
