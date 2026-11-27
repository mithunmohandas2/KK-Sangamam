import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { siteName } from "../../lib/brand";
import ReportForm from "./report-form";

export const metadata: Metadata = { title: `Report an Achiever | ${siteName}` };

export default async function AchieverReportPage({ searchParams }: {
  searchParams: Promise<{ event?: string | string[] }>;
}) {
  const { event } = await searchParams;
  const selectedEvent = typeof event === "string" && /^[\w-]{1,100}$/.test(event) ? event : "2026";
  const home = selectedEvent === "2026" ? "/" : `/?event=${encodeURIComponent(selectedEvent)}`;

  return (
    <div className="app-frame">
      <header className="app-header">
        <div className="header-inner">
          <Link href={home} className="brand report-brand">
            <img className="brand-mark" src="/icon-192.png" width="192" height="192" alt="" />
            <span className="brand-name" lang="ml">{siteName}</span>
          </Link>
          <Link className="report-home" href={home}><ArrowLeft size={17} aria-hidden="true" /> Home</Link>
        </div>
      </header>
      <div className="shell">
        <main className="workspace">
          <section className="report-form-panel">
            <ReportForm key={selectedEvent} event={selectedEvent} home={home} />
          </section>
        </main>
      </div>
    </div>
  );
}
