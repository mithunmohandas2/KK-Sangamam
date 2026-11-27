"use client";

import { CalendarDays, ClipboardList, Download, GalleryHorizontal, HeartHandshake, Languages, LayoutDashboard,
  ListOrdered, LogIn, LogOut, Menu, MessageCircle, Moon, RefreshCw, Share2, Sun, Trophy, UserRound,
  UserRoundCog, UsersRound, X, type LucideIcon } from "lucide-react";
import { useId, useState } from "react";
import Link from "next/link";
import { siteName } from "../lib/brand";
import type { DataRecord } from "../lib/types";
import Dialog from "./dialog";

const icons: Record<string, LucideIcon> = {
  Dashboard: LayoutDashboard,
  Programs: ListOrdered,
  Participants: UsersRound,
  Achievers: Trophy,
  "Achiever Reports": ClipboardList,
  Executives: HeartHandshake,
  Gallery: GalleryHorizontal,
  Events: CalendarDays,
  Users: UserRoundCog,
  Feedback: MessageCircle,
  Account: UserRound,
};

type SectionsProps = {
  sections: string[];
  current: string;
  label: (text: string) => string;
  onSelect: (page: string) => void;
};

export function WorkspaceSections({ sections, current, label, onSelect }: SectionsProps) {
  return (
    <nav className="workspace-nav" aria-label="Workspace sections">
      {sections.map((section) => {
        const Icon = icons[section];
        return <button key={section} type="button" aria-current={current === section ? "page" : undefined}
          onClick={() => onSelect(section)}>
          <Icon size={18} aria-hidden="true" /> {label(section)}
        </button>;
      })}
    </nav>
  );
}

export function ReaderActions({ onSchedule, onFeedback, onShare, eventId }: {
  onSchedule?: () => void;
  onFeedback: () => void;
  onShare: () => void;
  eventId: string;
}) {
  return (
    <footer className="reader-actions" aria-label="Event actions">
      {onSchedule && <button type="button" onClick={onSchedule}><ListOrdered size={18} aria-hidden="true" /> Schedule</button>}
      <button type="button" onClick={onFeedback}><MessageCircle size={18} aria-hidden="true" /> Feedback</button>
      <Link className="report-link" href={eventId === "2026" ? "/achievers" : `/achievers?event=${encodeURIComponent(eventId)}`}>
        <Trophy size={18} aria-hidden="true" /> Report an Achiever
      </Link>
      <button type="button" onClick={onShare}><Share2 size={18} aria-hidden="true" /> Share</button>
    </footer>
  );
}

export function AppHeader({ signedIn, language, dark, sections, current, label, onSelect, onLanguage, onTheme,
  onLogout, onSync, onSchedule, onFeedback, onShare, onInstall, canInstall,
  events, eventId, onEventSelect, pending }: SectionsProps & {
  signedIn: boolean;
  language: string;
  dark: boolean;
  onLanguage: () => void;
  onTheme: () => void;
  onLogout: () => void;
  onSync: () => void;
  onSchedule?: () => void;
  onFeedback: () => void;
  onShare: () => void;
  onInstall: () => void;
  canInstall: boolean;
  events: DataRecord[];
  eventId: string;
  onEventSelect: (id: string) => void;
  pending: number;
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const drawerId = useId();
  const ThemeIcon = dark ? Sun : Moon;
  const themeLabel = dark ? "Use light theme" : "Use dark theme";
  const languageLabel = language === "en" ? "മലയാളം" : "English";
  const fromDrawer = (action: () => void) => { setOpen(false); action(); };

  return (
    <>
      <header className="app-header">
        <div className="header-inner">
          <div className="brand-area">
            <button type="button" className="icon-button menu-button" aria-label="Open menu" title="Open menu"
              aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? drawerId : undefined} onClick={() => setOpen(true)}>
              <Menu size={20} aria-hidden="true" />
            </button>
            <button type="button" className="brand" aria-label={`${siteName} · ${label("Home")}`}
              aria-current={current === "Home" ? "page" : undefined} onClick={() => onSelect("Home")}>
              <img className="brand-mark" src="/icon-192.png" width="192" height="192" alt="" />
              <span><span className="brand-name" lang="ml">{siteName}</span><small lang="ml">കുടുംബ സംഗമം 2026</small></span>
            </button>
          </div>
          <div className="tools">
            <button type="button" className="icon-button header-preference" aria-label={themeLabel}
              title={themeLabel} onClick={onTheme}><ThemeIcon size={18} aria-hidden="true" /></button>
            {canInstall && <button type="button" className="icon-button header-preference" title="Install app"
              aria-label="Install app" onClick={onInstall}><Download size={18} aria-hidden="true" /></button>}
            <button type="button" className="header-action" onClick={onSync} aria-label={label("Sync")} title={label("Sync")}>
              <RefreshCw size={17} aria-hidden="true" /><span>{label("Sync")}</span>
            </button>
            {signedIn ? (
              <button type="button" className="header-action" aria-label={label("Logout")} title={label("Logout")} onClick={onLogout}>
                <LogOut size={18} aria-hidden="true" /><span>{label("Logout")}</span>
              </button>
            ) : (
              <button type="button" className="icon-button login-icon" aria-label={label("Login")}
                title={label("Login")} aria-current={current === "Login" ? "page" : undefined} onClick={() => onSelect("Login")}>
                <LogIn size={20} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </header>
      {open && <Dialog id={drawerId} className="navigation-drawer" titleId={titleId} onClose={() => setOpen(false)}>
        <div className="drawer-content">
          <div className="dialog-heading">
            <h2 id={titleId}>{signedIn ? "Workspace" : "Event menu"}</h2>
            <button type="button" className="icon-button" aria-label="Close menu" onClick={() => setOpen(false)}><X /></button>
          </div>
          {events.length > 1 && <label className="drawer-event">
            Event
            <select value={eventId} onChange={(event) => {
              const id = event.currentTarget.value;
              fromDrawer(() => onEventSelect(id));
            }}>
              {events.map((event) => <option key={event._id} value={event._id}>
                {event.name}{event.date && ` · ${event.date}`}
              </option>)}
            </select>
          </label>}
          {signedIn && <WorkspaceSections sections={sections} current={current} label={label}
            onSelect={(section) => fromDrawer(() => onSelect(section))} />}
          <div className="drawer-actions">
            {onSchedule && <button type="button" onClick={() => fromDrawer(onSchedule)}><ListOrdered size={18} aria-hidden="true" /> Event schedule</button>}
            <button type="button" onClick={() => fromDrawer(onFeedback)}><MessageCircle size={18} aria-hidden="true" /> Give feedback</button>
            <button type="button" onClick={() => fromDrawer(onShare)}><Share2 size={18} aria-hidden="true" /> Share event</button>
            <button type="button" onClick={onLanguage}><Languages size={18} aria-hidden="true" /> {languageLabel}</button>
            <button type="button" onClick={onTheme}><ThemeIcon size={18} aria-hidden="true" /> {themeLabel}</button>
            {canInstall && <button type="button" onClick={() => fromDrawer(onInstall)}><Download size={18} aria-hidden="true" /> Install app</button>}
            {!signedIn && <button type="button" onClick={() => fromDrawer(() => onSelect("Login"))}>
              <LogIn size={18} aria-hidden="true" /> {label("Login")}
            </button>}
          </div>
          {pending > 0 && <p className="drawer-pending">{pending} pending {pending === 1 ? "change" : "changes"}</p>}
        </div>
      </Dialog>}
    </>
  );
}
