"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import type { AchieverReportSummary } from "../lib/achiever-report";
import PersonAvatar from "./person-avatar";
import { PhotoViewer } from "./photo-field";

export default function AchieverReports({ event, onApproved }: {
  event: string;
  onApproved: () => Promise<boolean>;
}) {
  const [reports, setReports] = useState<AchieverReportSummary[]>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [preview, setPreview] = useState<{ url: string; name: string }>();
  const endpoint = `/api/achiever-reports?event=${encodeURIComponent(event)}`;

  const load = useCallback(async (signal?: AbortSignal) => {
    setError("");
    try {
      const response = await fetch(endpoint, { signal, cache: "no-store" });
      if (!response.ok) throw new Error();
      const rows: AchieverReportSummary[] = await response.json();
      setReports(rows);
    } catch {
      if (!signal?.aborted) setError("Could not load the achiever reports.");
    }
  }, [endpoint]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function review(id: string, action: "approve" | "reject") {
    if (busy || (action === "reject" && !confirm("Reject this achiever report?"))) return;
    setBusy(id);
    try {
      const response = await fetch("/api/achiever-reports", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, event, action }),
      });
      const result: { approved?: boolean; error?: string } | null = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 409) void load();
        throw new Error(result?.error || "Could not finish the review.");
      }
      setReports((rows) => rows?.filter((report) => report._id !== id));
      toast.success(result?.approved ? "Achiever added." : "Report rejected.");
      if (result?.approved) await onApproved();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not finish the review.");
    } finally {
      setBusy("");
    }
  }

  return (
    <>
      <div className="heading"><h1>Achiever Reports</h1></div>
      <div className="directory-list" role="region" aria-label="Achiever reports" tabIndex={0}>
        {error ? <div className="list-panel"><p role="alert">{error}</p><button type="button" onClick={() => void load()}>Try again</button></div>
          : !reports ? <p role="status">Loading reports…</p>
          : !reports.length ? <p className="empty-state">No pending achiever reports.</p>
          : <div className="cards">
            {reports.map((report) => {
              const photo = report.hasPhoto ? `${endpoint}&photo=${report._id}` : undefined;
              return <article key={report._id}>
                <PersonAvatar name={report.name} photo={photo}
                  onPreview={photo ? () => setPreview({ url: photo, name: report.name }) : undefined} />
                <div className="grow">
                  <strong>{report.name}</strong>
                  {report.father && <p>Father: {report.father}</p>}
                  {report.mother && <p>Mother: {report.mother}</p>}
                  {report.details && <p className="report-details">{report.details}</p>}
                </div>
                <div className="record-actions">
                  <button type="button" disabled={Boolean(busy)} onClick={() => void review(report._id, "reject")}>Reject</button>
                  <button type="button" className="primary" disabled={Boolean(busy)}
                    onClick={() => void review(report._id, "approve")}>{busy === report._id ? "Reviewing…" : "Approve"}</button>
                </div>
              </article>;
            })}
          </div>}
      </div>
      {preview && <PhotoViewer photo={preview} onClose={() => setPreview(undefined)} />}
    </>
  );
}
