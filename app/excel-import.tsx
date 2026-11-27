"use client";

import { X } from "lucide-react";
import { useId, useState, type FormEvent } from "react";
import Dialog from "./dialog";

export type ExcelKind = "programs" | "participants";

const columnHelp: Record<string, string> = {
  name: "Required. Name of the program or participant.",
  duration: "Required. Duration in minutes, from 1 to 1,440.",
  participants: "Optional. Participant names as text.",
  father: "Optional. Father’s name.",
  mother: "Optional. Mother’s name.",
  relation: "Optional. Family relationship.",
  events: "Optional. Event names as text.",
};

export default function ExcelImport({ title, columns, onClose, onImport }: {
  title: string;
  columns: string[];
  onClose: () => void;
  onImport: (file: File) => Promise<boolean>;
}) {
  const titleId = useId();
  const [file, setFile] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!file || busy) return;
    setBusy(true);
    setError("");
    try {
      if (await onImport(file)) onClose();
      else setError("The import could not be queued. Try again.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not import the spreadsheet.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog titleId={titleId} className="excel-import-dialog" onClose={() => { if (!busy) onClose(); }}>
      <div className="dialog-content">
        <div className="dialog-heading">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close Excel import"
            onClick={onClose} disabled={busy}><X size={20} aria-hidden="true" /></button>
        </div>
        <p>Use an <code>.xlsx</code> file. Put the lowercase headers in row 1 of the first worksheet and start your records on row 2.</p>
        <dl className="excel-columns">
          {columns.map((column) => (
            <div key={column}>
              <dt><code>{column}</code></dt>
              <dd>{columnHelp[column]}</dd>
            </div>
          ))}
        </dl>
        <form onSubmit={submit} aria-busy={busy}>
          <label>Excel file
            <input type="file" accept=".xlsx" required disabled={busy} onChange={(event) => {
              setFile(event.currentTarget.files?.[0]);
              setError("");
            }} />
          </label>
          {error && <p className="excel-import-error" role="alert">{error}</p>}
          <div className="form-actions">
            <button type="button" onClick={onClose} disabled={busy}>Cancel</button>
            <button className="primary" disabled={!file || busy}>{busy ? "Importing…" : "Import"}</button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
