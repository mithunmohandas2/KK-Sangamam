"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Toaster } from "react-hot-toast";
import PhotoField from "../photo-field";

export default function ReportForm({
  event,
  home,
}: {
  event: string;
  home: string;
}) {
  const [photo, setPhoto] = useState<File>();
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const id = useRef<string | undefined>(undefined);

  useEffect(() => {
    document.documentElement.dataset.dark = String(
      localStorage.getItem("dark") === "true",
    );
  }, []);

  async function submit(eventForm: FormEvent<HTMLFormElement>) {
    eventForm.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const body = new FormData(eventForm.currentTarget);
      body.set("id", (id.current ??= crypto.randomUUID()));
      body.set("event", event);
      if (photo) body.set("photo", photo);
      const response = await fetch("/api/achiever-reports", {
        method: "POST",
        body,
      });
      if (!response.ok) {
        const result: { error?: string } | null = await response
          .json()
          .catch(() => null);
        setError(result?.error || "Could not send your report. Try again.");
        return;
      }
      setSent(true);
    } catch {
      setError(
        "Could not send your report. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Toaster position="top-right" />
      <h1>Report an Achiever</h1>
      {sent ? (
        <div className="report-confirmation">
          <p role="status">Your report was sent to the admin for review.</p>
          <Link className="report-home" href={home}>
            Go to Home
          </Link>
        </div>
      ) : (
        <form onSubmit={submit}>
          <fieldset className="record-fields" disabled={busy}>
            <div className="report-grid">
              <div className="report-column">
                <label>
                  Name
                  <input name="name" required maxLength={500} />
                </label>
                <label>
                  Father
                  <input name="father" maxLength={500} />
                </label>
                <label>
                  Mother
                  <input name="mother" maxLength={500} />
                </label>
              </div>
              <div className="report-column report-achievement">
                <PhotoField
                  prepared={photo}
                  photos={[]}
                  onPrepare={setPhoto}
                  onUse={() => setPhoto(undefined)}
                />
                <label>
                  Details
                  <textarea name="details" maxLength={4000} />
                </label>
              </div>
            </div>
          </fieldset>
          {error && (
            <p className="report-error" role="alert">
              {error}
            </p>
          )}
          <div className="form-actions report-actions">
            <Link className="report-home" href={home}>
              Cancel
            </Link>
            <button className="primary" disabled={busy}>
              {busy ? "Sending…" : "Submit"}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
