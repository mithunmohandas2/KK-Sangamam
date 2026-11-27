import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { siteName } from "../lib/brand";
import type { DataRecord } from "../lib/types";

function formatDate(date?: string) {
  if (!date) return "";
  const value = new Date(`${date}T12:00:00Z`);
  return Number.isNaN(value.valueOf()) ? date : new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(value);
}

export default function EventReader({ event, schedule, completed, showProgress, label }: {
  event: DataRecord;
  schedule: (DataRecord & { time: string })[];
  completed: number;
  showProgress: boolean;
  label: (text: string) => string;
}) {
  const hasAgenda = schedule.length > 0 || showProgress;
  return (
    <div className={`reader-sheet${hasAgenda ? "" : " cover-only"}`}>
      <section className="event-cover">
        <div className="cover-ornaments" aria-hidden="true" />
        <img className="cover-mark" src="/icon-192.png" width="192" height="192" alt="" />
        <h1 lang={event.name === siteName ? "ml" : undefined}>{event.name}</h1>
        <p className="cover-language" lang="ml">കുടുംബ സംഗമം 2026</p>
        <div className="cover-details">
          {event.date && <p><CalendarDays size={17} aria-hidden="true" /><time dateTime={event.date}>{formatDate(event.date)}</time></p>}
          {event.venue && <p><MapPin size={17} aria-hidden="true" />{event.venue}</p>}
        </div>
        {event.map && /^https:\/\//.test(event.map) && <a className="map-link" href={event.map} target="_blank" rel="noreferrer">
          View map <ArrowUpRight size={16} aria-hidden="true" />
        </a>}
      </section>
      {hasAgenda && <section id="event-programs" className="event-agenda" aria-labelledby="event-programs-title">
        <div className="heading">
          <h2 id="event-programs-title">{label("Programs")}</h2>
          {showProgress && <span className="count-pill">{completed} / {schedule.length} completed</span>}
        </div>
        {showProgress && <progress max={schedule.length || 1} value={completed} aria-label="Event progress" />}
        {schedule.length ? <ol className="agenda-list">
          {schedule.map((program) => <li key={program._id}>
            <time dateTime={program.time}>{program.time}</time>
            <div><strong>{program.name}</strong><p>{program.duration} min</p></div>
            {showProgress && <span className="count-pill" data-complete={Boolean(program.completed)}>
              {label(program.completed ? "Completed" : "Pending")}
            </span>}
          </li>)}
        </ol> : <p className="empty-state">The schedule hasn’t been announced yet.</p>}
      </section>}
    </div>
  );
}
