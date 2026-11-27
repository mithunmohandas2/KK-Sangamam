"use client";
import {
  useState,
  useEffect,
  useCallback,
  useRef,
  type FormEvent,
  type ReactNode,
} from "react";
import toast, { Toaster, ToastBar } from "react-hot-toast";
import {
  ArrowDownUp,
  Check,
  FileSpreadsheet,
  GripVertical,
  Maximize2,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import Account from "./account";
import AchieverReports from "./achiever-reports";
import Dashboard from "./dashboard";
import Dialog from "./dialog";
import EventReader from "./event-reader";
import ExcelImport, { type ExcelKind } from "./excel-import";
import { AppHeader, ReaderActions, WorkspaceSections } from "./navigation";
import LoginPassword from "./login-password";
import PersonAvatar from "./person-avatar";
import PhotoField, { PhotoViewer } from "./photo-field";
import { useInstall } from "./use-install";
import { local } from "../lib/local";
import { siteName } from "../lib/brand";
import {
  kinds,
  roles,
  type Action,
  type AppData,
  type DataRecord,
  type Kind,
  type QueuedOperation,
  type SessionUser,
} from "../lib/types";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const eventCalendar = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function eventDateAt(timestamp: number) {
  const parts = eventCalendar.formatToParts(timestamp);
  return ["year", "month", "day"]
    .map((type) => parts.find((part) => part.type === type)?.value)
    .join("-");
}

const labels: Partial<Record<string, string>> = {
  Home: "മുഖ്യ പേജ്",
  Login: "ലോഗിൻ",
  Dashboard: "ഡാഷ്ബോർഡ്",
  Programs: "പരിപാടികൾ",
  Participants: "പങ്കെടുക്കുന്നവർ",
  Achievers: "പ്രതിഭകൾ",
  Executives: "ഭാരവാഹികൾ",
  Events: "സംഗമങ്ങൾ",
  Users: "ഉപയോക്താക്കൾ",
  Feedback: "അഭിപ്രായങ്ങൾ",
  Gallery: "ചിത്രങ്ങൾ",
  Account: "അക്കൗണ്ട്",
  Sync: "സമന്വയം",
  Save: "സേവ്",
  Add: "ചേർക്കുക",
  Edit: "തിരുത്തുക",
  Delete: "നീക്കം",
  Name: "പേര്",
  Duration: "ദൈർഘ്യം",
  Completed: "പൂർത്തിയായി",
  Pending: "ബാക്കി",
  Logout: "പുറത്തുകടക്കുക",
  Cancel: "റദ്ദാക്കുക",
};
type FormField = Exclude<
  keyof DataRecord,
  "_id" | "order" | "completed" | "ids"
>;
type EditForm = { kind: Kind; record: Partial<DataRecord>; photo?: File };
type ChangeOptions = Pick<QueuedOperation, "intent" | "importId"> & {
  photo?: File | null;
};

const changeMessages = {
  create: ["Record created.", "Could not create the record."],
  update: ["Record updated.", "Could not update the record."],
  save: ["Record saved.", "Could not save the record."],
  delete: ["Record deleted.", "Could not delete the record."],
  complete: ["Program status updated.", "Could not update the program status."],
  reorder: ["Program order updated.", "Could not update the program order."],
  feedback: ["Feedback sent.", "Could not send feedback."],
  import: ["Import synced.", "Could not finish syncing the import."],
};

function messagesFor(change: QueuedOperation) {
  if (change.importId) return changeMessages.import;
  if (change.kind === "feedback") return changeMessages.feedback;
  if (change.kind === "executives" && change.action === "reorder")
    return [
      "Executive order updated.",
      "Could not update the executive order.",
    ];
  return changeMessages[
    change.action === "save" ? (change.intent ?? "save") : change.action
  ];
}

async function requireSuccess(response: Response, fallback: string) {
  if (response.ok) return;
  const body: { error?: unknown } | null = await response
    .json()
    .catch(() => null);
  throw Error(
    typeof body?.error === "string" && body.error ? body.error : fallback,
  );
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error && !(error instanceof TypeError)
    ? error.message || fallback
    : fallback;
}

async function sendChange(change: QueuedOperation, record = change.record) {
  const { kind, action, event, op } = change;
  const response = await fetch("/api/data", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, action, record, event, op }),
  });
  await requireSuccess(response, messagesFor(change)[1]);
}

async function pendingChanges() {
  const changes = await local.queue.orderBy("created").toArray();
  return changes.sort(
    (a, b) =>
      a.created - b.created ||
      (a.importId ?? a.op).localeCompare(b.importId ?? b.op) ||
      (a.record.order ?? 0) - (b.record.order ?? 0),
  );
}

const fields: Record<Kind, FormField[]> = {
  programs: ["name", "duration", "participants"],
  participants: ["name", "father", "mother", "relation", "events", "photo"],
  achievers: ["name", "father", "mother", "photo", "details"],
  executives: ["name", "position", "photo"],
  events: ["name", "date", "venue", "map", "start"],
  users: ["username", "password", "role"],
  feedback: ["name", "mobile", "rating", "comments"],
};

const inputTypes: Partial<Record<FormField, string>> = {
  date: "date",
  start: "time",
  duration: "number",
  rating: "number",
  password: "password",
  mobile: "tel",
};

const initialEvent: DataRecord = {
  _id: "2026",
  name: siteName,
  date: "2026-12-27",
  start: "10:00",
  venue:
    "Koduvally Service Co-operative operative Bank, Koduvally, Keralam 673572",
  map: "https://maps.app.goo.gl/g7KpF5aXDgZDnvZB9",
};
const initial: AppData = {
  events: [initialEvent],
  programs: [],
};

function apply(data: AppData, operation: QueuedOperation): AppData {
  const { kind, action, record } = operation;
  const rows = data[kind] || [];
  let next = rows;
  if (action === "delete") next = rows.filter((row) => row._id !== record._id);
  else if (action === "reorder") {
    const ids = record.ids;
    if (ids) {
      const positions = new Map(ids.map((id, index) => [id, index]));
      next = rows.map((row) => {
        const order = positions.get(row._id);
        return order === undefined ? row : { ...row, order };
      });
    }
  } else if (action === "complete")
    next = rows.map((row) =>
      row._id === record._id ? { ...row, completed: record.completed } : row,
    );
  else if (
    kind === "executives" &&
    rows.some((row) => row._id === record._id)
  ) {
    next = rows.map((row) =>
      row._id === record._id ? { ...record, order: row.order } : row,
    );
  } else next = [...rows.filter((row) => row._id !== record._id), record];
  return { ...data, [kind]: next };
}

function SortRow({
  id,
  name,
  children,
}: {
  id: string;
  name?: string;
  children: ReactNode;
}) {
  const s = useSortable({ id });
  return (
    <article
      ref={s.setNodeRef}
      style={{
        transform: CSS.Transform.toString(s.transform),
        transition: s.transition,
      }}
    >
      <button
        type="button"
        className="handle icon-button"
        title="Drag to reorder"
        {...s.attributes}
        {...s.listeners}
        aria-label={name ? `Reorder ${name}` : "Reorder"}
      >
        <GripVertical size={18} aria-hidden="true" />
      </button>
      {children}
    </article>
  );
}

function SortableRecords({
  records,
  onDrop,
  children,
}: {
  records: DataRecord[];
  onDrop: (event: DragEndEvent) => void;
  children: ReactNode;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={onDrop}
    >
      <SortableContext
        items={records.map((record) => record._id)}
        strategy={verticalListSortingStrategy}
      >
        {children}
      </SortableContext>
    </DndContext>
  );
}

function RecordActions({
  label,
  onEdit,
  onDelete,
}: {
  label: (text: string) => string;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <div className="record-actions">
      <button
        type="button"
        className="icon-button"
        aria-label={label("Edit")}
        title={label("Edit")}
        onClick={onEdit}
      >
        <Pencil size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-button record-delete"
        aria-label={label("Delete")}
        title={label("Delete")}
        onClick={() => {
          if (confirm("Delete?")) onDelete();
        }}
      >
        <Trash2 size={17} aria-hidden="true" />
      </button>
    </div>
  );
}

const peopleDirectories = new Set<Kind>([
  "participants",
  "achievers",
  "executives",
  "users",
  "feedback",
]);
const nameOrder = new Intl.Collator("ml-IN", {
  sensitivity: "base",
  numeric: true,
});

type ExecutiveOrderDraft = {
  event: string;
  initialIds: string[];
  ids: string[];
  saving: boolean;
};

export default function App() {
  const [data, S] = useState(initial),
    [event, E] = useState("2026"),
    [page, P] = useState("Home"),
    [lang, L] = useState("en"),
    [dark, D] = useState(false),
    [today, setToday] = useState(""),
    [pending, Q] = useState(0),
    [form, F] = useState<EditForm | null>(null),
    [excelKind, setExcelKind] = useState<ExcelKind>(),
    [saving, setSaving] = useState(false),
    [search, H] = useState(""),
    [executiveOrderDraft, setExecutiveOrderDraft] =
      useState<ExecutiveOrderDraft>(),
    [viewPhoto, setViewPhoto] = useState<{ url: string; name: string }>(),
    [shareLink, setShareLink] = useState(""),
    [jumpToSchedule, setJumpToSchedule] = useState(false);
  const { canInstall, install } = useInstall();
  const syncTail = useRef(Promise.resolve());
  const currentEvent = useRef(event);
  const content = useRef<HTMLElement>(null);
  const directory = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLElement>(null);
  const editing = Boolean(form);
  const t = (x: string) => (lang === "ml" ? labels[x] || x : x);
  const user = data.user,
    admin = user?.role === "Admin";
  const events = (data.events ?? []).map((entry) =>
    entry.name === "KK-Sangamam" ? { ...entry, name: siteName } : entry,
  );
  const ev = events.find((x) => x._id === event) || initialEvent;
  const programs = [...(data.programs || [])].sort(
    (a, b) => Number(a.order) - Number(b.order),
  );
  const isEventDay = Boolean(ev.date && ev.date === today);
  const hasAgenda = isEventDay || programs.length > 0;
  const done = programs.filter((x) => x.completed).length;
  const duration = programs.reduce((a, b) => a + Number(b.duration), 0);
  const gallery = Array.from(
    new Map(
      [
        ...(data.participants ?? []),
        ...(data.achievers ?? []),
        ...(data.executives ?? []),
      ].flatMap(({ photo, name }) =>
        photo && /^https?:\/\//.test(photo)
          ? [[photo, { url: photo, name: name || "Event photo" }] as const]
          : [],
      ),
    ).values(),
  );
  const key = kinds.find((kind) => kind === page.toLowerCase());
  const editable =
    admin ||
    ((key === "achievers" || key === "participants" || key === "programs") &&
      user?.role === "Coordinator");
  const selectEvent = useCallback((id: string) => {
    currentEvent.current = id;
    setExecutiveOrderDraft(undefined);
    E(id);
  }, []);
  const refresh = useCallback(async () => {
    let refreshed = false;
    try {
      const r = await fetch("/api/data?event=" + encodeURIComponent(event), {
        cache: "no-store",
      });
      if (!r.ok) throw Error();
      const d: AppData = await r.json();
      let result = d;
      for (const o of await pendingChanges())
        if (o.event === event && o.owner === (d.user?.username || "guest"))
          result = apply(result, o);
      if (currentEvent.current === event) {
        if (d.events?.length && !d.events.some((entry) => entry._id === event))
          selectEvent(d.events[0]._id);
        else S(result);
      }
      await local.snapshots.put({ id: event, data: result });
      refreshed = true;
    } catch {
      const saved = await local.snapshots.get(event);
      if (saved && currentEvent.current === event) S(saved.data);
    }
    Q(await local.queue.count());
    return refreshed;
  }, [event, selectEvent]);
  const sync = useCallback(
    (manual = false) => {
      const task = syncTail.current.then(async () => {
        if (!navigator.onLine) {
          if (manual)
            toast.error("Connect to the internet to sync.", { id: "sync" });
          return;
        }
        let active: QueuedOperation | undefined;
        let failed = false;
        const imports = new Set<string>();
        try {
          const response = await fetch("/api/auth");
          await requireSuccess(
            response,
            "Could not check the current account.",
          );
          const auth: SessionUser | null = await response.json();
          for (const change of await pendingChanges()) {
            if (change.owner !== (auth?.username || "guest")) continue;
            active = change;
            const record = { ...change.record };
            if (change.photo) {
              const fd = new FormData();
              fd.append("photo", change.photo);
              const photo = await fetch("/api/photo", {
                method: "POST",
                body: fd,
              });
              await requireSuccess(photo, "Photo upload failed.");
              const upload: { url: string } = await photo.json();
              record.photo = upload.url;
              await local.queue.update(change.op, { record, photo: null });
            }
            await sendChange(change, record);
            await local.queue.delete(change.op);
            if (change.importId) imports.add(change.importId);
            else toast.success(messagesFor(change)[0], { id: change.op });
            active = undefined;
          }
          if (!(await refresh()) && manual)
            throw Error("Could not refresh the data.");
        } catch (error) {
          failed = true;
          const fallback = active
            ? messagesFor(active)[1]
            : "Could not sync. Try again.";
          const message = errorMessage(error, fallback);
          toast.error(
            active && message !== fallback ? `${fallback} ${message}` : message,
            {
              id: active ? (active.importId ?? active.op) : "sync",
            },
          );
        }
        try {
          const waiting = await local.queue.toArray();
          Q(waiting.length);
          for (const id of imports) {
            if (!waiting.some((change) => change.importId === id))
              toast.success(changeMessages.import[0], { id });
          }
          if (manual && !failed) {
            if (waiting.length)
              toast("Some changes are still queued.", { id: "sync" });
            else toast.success("Sync complete.", { id: "sync" });
          }
        } catch {
          toast.error("Could not check pending changes.", { id: "sync" });
        }
      });
      syncTail.current = task;
      return task;
    },
    [refresh],
  );
  useEffect(() => {
    L(localStorage.getItem("language") || "en");
    D(localStorage.getItem("dark") === "true");
    const sharedEvent = new URLSearchParams(window.location.search).get(
      "event",
    );
    if (sharedEvent && /^[\w-]{1,100}$/.test(sharedEvent))
      selectEvent(sharedEvent);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production")
      void navigator.serviceWorker.register("/sw.js").catch(() =>
        toast.error("Offline access could not be set up.", {
          id: "offline-setup",
        }),
      );
  }, [selectEvent]);
  useEffect(() => {
    let timer: number;
    function update() {
      const now = Date.now();
      setToday(eventDateAt(now));
      window.clearTimeout(timer);
      timer = window.setTimeout(update, 60_000 - (now % 60_000));
    }
    update();
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, []);
  useEffect(() => {
    const on = () => {
      void sync();
    };
    window.addEventListener("online", on);
    void refresh()
      .then(() => sync())
      .catch(() =>
        toast.error("Could not load the saved data.", { id: "refresh" }),
      );
    return () => window.removeEventListener("online", on);
  }, [refresh, sync]);
  useEffect(() => {
    document.documentElement.dataset.dark = String(dark);
    localStorage.setItem("dark", String(dark));
    localStorage.setItem("language", lang);
  }, [dark, lang]);
  useEffect(() => {
    content.current?.scrollTo({ top: 0 });
  }, [page, event]);
  useEffect(() => {
    if (page !== "Home" || !jumpToSchedule) return;
    content.current?.querySelector("#event-programs")?.scrollIntoView();
    setJumpToSchedule(false);
  }, [page, jumpToSchedule]);
  useEffect(() => {
    if (!user && page !== "Home" && page !== "Login") P("Login");
  }, [page, user]);
  useEffect(() => {
    if (!editing) return;
    const previous = document.activeElement;
    editor.current
      ?.querySelector<HTMLElement>("input:not([hidden]), textarea, select")
      ?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus();
    };
  }, [editing]);
  function createChange(
    kind: Kind,
    action: Action,
    record: DataRecord,
    options: ChangeOptions = {},
  ): QueuedOperation {
    return {
      kind,
      action,
      record,
      event,
      op: crypto.randomUUID(),
      created: Date.now(),
      owner: user?.username || "guest",
      ...options,
      photo: options.photo ?? null,
    };
  }
  async function queueChanges(
    changes: [QueuedOperation, ...QueuedOperation[]],
  ) {
    const first = changes[0];
    const id = first.importId ?? first.op;
    try {
      const { updated, pending } = await local.transaction(
        "rw",
        local.queue,
        local.snapshots,
        async () => {
          const saved = await local.snapshots.get(event);
          const base =
            saved && saved.data.user?.username === user?.username
              ? saved.data
              : data;
          const updated = changes.reduce(apply, base);
          await local.queue.bulkAdd(changes);
          await local.snapshots.put({ id: event, data: updated });
          return { updated, pending: await local.queue.count() };
        },
      );
      if (currentEvent.current === event) S(updated);
      Q(pending);
    } catch {
      toast.error(
        first.importId
          ? "Could not queue the import."
          : "Could not save the change on this device.",
        { id },
      );
      return false;
    }
    toast(
      first.importId ? "Import queued for sync." : "Change queued for sync.",
      { id },
    );
    await sync();
    return true;
  }
  async function mutate(
    kind: Kind,
    action: Action,
    record: DataRecord,
    options?: ChangeOptions,
  ) {
    const change = createChange(kind, action, record, options);
    if (kind !== "users") return queueChanges([change]);
    if (!navigator.onLine) {
      toast.error("Connect to the internet to manage users.", {
        id: "user-management",
      });
      return false;
    }
    const [success, failure] = messagesFor(change);
    try {
      await sendChange(change);
    } catch (error) {
      const message = errorMessage(error, failure);
      toast.error(message === failure ? failure : `${failure} ${message}`);
      return false;
    }
    toast.success(success);
    await refresh().catch(() =>
      toast.error("Could not refresh the data.", { id: "refresh" }),
    );
    return true;
  }
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    try {
      const r = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fd)),
      });
      await requireSuccess(r, "Login failed.");
      await refresh().catch(() =>
        toast.error("Could not refresh the data.", { id: "refresh" }),
      );
      P("Dashboard");
      toast.success("Signed in.", { id: "auth" });
    } catch (e) {
      toast.error(errorMessage(e, "Login failed."), { id: "auth" });
    }
  }
  async function logout() {
    if (!navigator.onLine) {
      toast.error("Connect to the internet to log out.", { id: "auth" });
      return;
    }
    try {
      if (await local.queue.count()) {
        toast.error("Sync pending changes before logging out.", { id: "auth" });
        return;
      }
      const response = await fetch("/api/auth", { method: "DELETE" });
      await requireSuccess(response, "Could not log out.");
    } catch (error) {
      toast.error(errorMessage(error, "Could not log out."), { id: "auth" });
      return;
    }
    S(initial);
    P("Home");
    toast.success("Signed out.", { id: "auth" });
    try {
      await local.snapshots.clear();
      await refresh();
    } catch {
      toast.error("Could not clear or refresh the saved data.", {
        id: "refresh",
      });
    }
  }
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!form || saving) return;
    const fd = new FormData(e.currentTarget);
    const record: DataRecord = {
      ...form.record,
      _id: form.record._id || crypto.randomUUID(),
    };
    for (const field of fields[form.kind]) {
      const value = fd.get(field);
      if (field !== "photo" && typeof value === "string") record[field] = value;
    }
    if (form.kind === "programs") {
      record.duration = Number(record.duration);
      record.order = form.record.order ?? programs.length;
    }
    setSaving(true);
    try {
      const saved = await mutate(form.kind, "save", record, {
        intent: form.record._id ? "update" : "create",
        photo: form.photo,
      });
      if (saved) F((current) => (current === form ? null : current));
    } finally {
      setSaving(false);
    }
  }
  async function importExcel(kind: ExcelKind, file: File) {
    const Excel = await import("exceljs")
      .then((module) => module.default)
      .catch(() => {
        throw Error(
          "Could not load the Excel importer. Try again when online.",
        );
      });
    const workbook = new Excel.Workbook();
    try {
      await workbook.xlsx.load(await file.arrayBuffer());
    } catch {
      throw Error("Choose a valid .xlsx file.");
    }
    const worksheet = workbook.worksheets[0];
    const values = worksheet?.getRow(1).values;
    const headers = Array.isArray(values) ? values.slice(1).map(String) : [];
    const required = kind === "programs" ? ["name", "duration"] : ["name"];
    const missing = required.filter((column) => !headers.includes(column));
    if (missing.length)
      throw Error(`Missing required headers in row 1: ${missing.join(", ")}.`);

    const changes: QueuedOperation[] = [];
    const importId = crypto.randomUUID();
    for (let i = 2; i <= worksheet.rowCount; i++) {
      const record: DataRecord = {
        _id: crypto.randomUUID(),
        order: programs.length + i,
      };
      const row = worksheet.getRow(i);
      headers.forEach((header, j) => {
        const field = fields[kind].find((column) => column === header);
        if (field && field !== "photo") record[field] = row.getCell(j + 1).text;
      });
      if (!record.name?.trim()) continue;
      if (kind === "programs") {
        const minutes = Number(record.duration);
        if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) {
          throw Error(`Row ${i} needs a duration between 1 and 1,440 minutes.`);
        }
        record.duration = minutes;
      }
      changes.push(
        createChange(kind, "save", record, { importId, intent: "create" }),
      );
    }
    const [first, ...rest] = changes;
    if (!first) throw Error("The spreadsheet has no rows with a name.");
    return queueChanges([first, ...rest]);
  }
  function navigate(destination: string) {
    P(destination);
    H("");
    setExecutiveOrderDraft(undefined);
    content.current?.scrollTo({ top: 0 });
  }
  function openSchedule() {
    if (page === "Home")
      content.current?.querySelector("#event-programs")?.scrollIntoView();
    else {
      setJumpToSchedule(true);
      navigate("Home");
    }
  }
  function openFeedback() {
    F({ kind: "feedback", record: {} });
  }
  async function shareEvent() {
    const url = new URL("/", window.location.origin);
    url.searchParams.set("event", event);
    try {
      if (navigator.share) {
        await navigator.share({ title: ev.name, url: url.href });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(url.href);
        toast.success("Event link copied.", { id: "share" });
      } else {
        setShareLink(url.href);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        setShareLink(url.href);
    }
  }
  const nav = [
    "Dashboard",
    "Programs",
    "Participants",
    "Achievers",
    "Executives",
    "Gallery",
    ...(admin ? ["Achiever Reports", "Events", "Users", "Feedback"] : []),
    "Account",
  ];
  let minutes =
    Number(ev.start?.split(":")[0] || 10) * 60 +
    Number(ev.start?.split(":")[1] || 0);
  const schedule = programs.map((p) => {
    const time = `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    minutes += Number(p.duration);
    return { ...p, time };
  });
  const executiveDraft =
    key === "executives" && editable && executiveOrderDraft?.event === event
      ? executiveOrderDraft
      : undefined;
  const sortable =
    (key === "programs" && !search.trim()) ||
    Boolean(executiveDraft && !executiveDraft.saving);
  const records: (DataRecord & { time?: string })[] =
    key === "programs"
      ? schedule
      : key === "events"
        ? events
        : key
          ? [...(data[key] ?? [])]
          : [];
  if (key === "participants" || key === "achievers") {
    records.sort((a, b) =>
      nameOrder.compare(a.name?.trim() ?? "", b.name?.trim() ?? ""),
    );
  } else if (key === "executives") {
    records.sort(
      (a, b) =>
        (a.order ?? Number.MAX_SAFE_INTEGER) -
        (b.order ?? Number.MAX_SAFE_INTEGER),
    );
  }
  const draftPositions =
    executiveDraft &&
    new Map(executiveDraft.ids.map((id, index) => [id, index]));
  const orderedRecords = draftPositions
    ? [...records].sort(
        (a, b) =>
          (draftPositions.get(a._id) ?? Number.MAX_SAFE_INTEGER) -
          (draftPositions.get(b._id) ?? Number.MAX_SAFE_INTEGER),
      )
    : records;
  const query = executiveDraft ? "" : search.trim().toLowerCase();
  const shownRecords = orderedRecords.filter(
    (record) =>
      !query ||
      (key === "programs" ? (record.name ?? "") : JSON.stringify(record))
        .toLowerCase()
        .includes(query),
  );

  function reorderRecords({ active, over }: DragEndEvent) {
    if (
      !over ||
      active.id === over.id ||
      (key !== "programs" && key !== "executives")
    )
      return;
    const ids = orderedRecords.map((record) => record._id);
    const from = ids.findIndex((id) => id === active.id);
    const to = ids.findIndex((id) => id === over.id);
    if (from < 0 || to < 0) return;
    const moved = arrayMove(ids, from, to);
    if (key === "executives") {
      if (executiveDraft && !executiveDraft.saving) {
        setExecutiveOrderDraft({ ...executiveDraft, ids: moved });
      }
      return;
    }
    void mutate(key, "reorder", { _id: crypto.randomUUID(), ids: moved });
  }

  async function saveExecutiveOrder() {
    if (!executiveDraft || executiveDraft.saving) return;
    const ids = orderedRecords.map((record) => record._id);
    const moved = executiveDraft.ids.some(
      (id, index) => id !== executiveDraft.initialIds[index],
    );
    if (
      !moved ||
      ids.length < 2 ||
      ids.every((id, index) => id === records[index]._id)
    ) {
      setExecutiveOrderDraft(undefined);
      return;
    }
    const savingDraft = { ...executiveDraft, saving: true };
    setExecutiveOrderDraft(savingDraft);
    let queued = false;
    try {
      queued = await mutate("executives", "reorder", {
        _id: crypto.randomUUID(),
        ids,
      });
    } finally {
      setExecutiveOrderDraft((current) =>
        current === savingDraft
          ? queued
            ? undefined
            : executiveDraft
          : current,
      );
    }
  }

  const rows = key && (
    <div className="cards">
      {shownRecords.map((record, index) => {
        const name = record.name || record.username;
        const photo = record.photo;
        const row = (
          <>
            {key === "programs" ? (
              <input
                type="checkbox"
                checked={Boolean(record.completed)}
                aria-label={`Mark ${name} as completed`}
                onChange={(event) =>
                  void mutate(key, "complete", {
                    _id: record._id,
                    completed: event.target.checked,
                  })
                }
              />
            ) : (
              (peopleDirectories.has(key) || photo) && (
                <PersonAvatar
                  name={name}
                  photo={photo}
                  onPreview={
                    photo
                      ? () =>
                          setViewPhoto({
                            url: photo,
                            name: name || "Event photo",
                          })
                      : undefined
                  }
                />
              )
            )}
            <div className="grow">
              <strong>
                {key !== "programs" && `${index + 1}. `}
                {name}
              </strong>
              {key === "programs" ? (
                <>
                  <p>
                    {record.time} · {record.duration} min
                  </p>
                  {record.participants && <p>{record.participants}</p>}
                </>
              ) : (
                fields[key]
                  .filter(
                    (field) =>
                      !["name", "username", "photo", "password"].includes(
                        field,
                      ),
                  )
                  .map(
                    (field) =>
                      record[field] && (
                        <p key={field}>
                          {field}: {record[field]}
                        </p>
                      ),
                  )
              )}
            </div>
            {editable && key !== "feedback" && (
              <RecordActions
                label={t}
                onEdit={() => F({ kind: key, record })}
                onDelete={() => {
                  void mutate(key, "delete", record);
                }}
              />
            )}
          </>
        );
        return sortable ? (
          <SortRow key={record._id} id={record._id} name={name}>
            {row}
          </SortRow>
        ) : (
          <article key={record._id}>{row}</article>
        );
      })}
      {!shownRecords.length && (
        <p className="empty-state list-panel">
          No {query ? "matching records" : "records yet"}.
        </p>
      )}
    </div>
  );
  return (
    <div className="app-frame">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          error: { duration: 6000 },
          style: {
            background: "var(--surface)",
            color: "var(--text)",
            border: "1px solid var(--line)",
          },
        }}
      >
        {(notification) => (
          <ToastBar toast={notification}>
            {({ icon, message }) => (
              <>
                {icon}
                {message}
                <button
                  type="button"
                  className="toast-dismiss"
                  aria-label="Dismiss notification"
                  onClick={() => toast.dismiss(notification.id)}
                >
                  ×
                </button>
              </>
            )}
          </ToastBar>
        )}
      </Toaster>
      <AppHeader
        signedIn={Boolean(user)}
        current={page}
        sections={nav}
        language={lang}
        dark={dark}
        label={t}
        onSelect={navigate}
        onLanguage={() => L(lang === "en" ? "ml" : "en")}
        onTheme={() => D(!dark)}
        onLogout={logout}
        onSync={() => void sync(true)}
        onSchedule={hasAgenda ? openSchedule : undefined}
        onFeedback={openFeedback}
        onShare={shareEvent}
        onInstall={install}
        canInstall={canInstall}
        events={events}
        eventId={event}
        onEventSelect={selectEvent}
        pending={pending}
      />
      <div className={user ? "shell with-nav" : "shell"}>
        {user && (
          <aside className="desktop-sidebar">
            <WorkspaceSections
              sections={nav}
              current={page}
              label={t}
              onSelect={navigate}
            />
          </aside>
        )}
        <main
          ref={content}
          className={`workspace${page === "Home" ? " reader-content" : user && (key || page === "Achiever Reports") ? " directory-workspace" : ""}`}
        >
          {page === "Home" && (
            <EventReader
              event={ev}
              schedule={schedule}
              completed={done}
              showProgress={isEventDay}
              label={t}
            />
          )}
          {page === "Login" && (
            <section className="login">
              <h1>{t("Login")}</h1>
              <form onSubmit={login}>
                <label>
                  Username
                  <input name="username" required autoComplete="username" />
                </label>
                <LoginPassword />
                <button className="primary">{t("Login")}</button>
              </form>
            </section>
          )}
          {user && page === "Dashboard" && (
            <Dashboard
              programCount={programs.length}
              minutes={duration}
              completed={done}
              participantCount={data.participants?.length || 0}
              achieverCount={data.achievers?.length || 0}
              label={t}
              onSelect={navigate}
            />
          )}
          {user && page === "Account" && <Account user={user} />}
          {admin && page === "Achiever Reports" && <AchieverReports key={event} event={event} onApproved={refresh} />}
          {user && page === "Gallery" && (
            <>
              <div className="heading">
                <h1>{t("Gallery")}</h1>
                <span className="count-pill">
                  {gallery.length} {gallery.length === 1 ? "photo" : "photos"}
                </span>
              </div>
              {gallery.length > 0 ? (
                <div className="gallery">
                  {gallery.map((photo) => (
                    <button
                      key={photo.url}
                      type="button"
                      className="gallery-photo"
                      onClick={() => setViewPhoto(photo)}
                    >
                      <img src={photo.url} alt="" loading="lazy" />
                      <span>
                        {photo.name}
                        <Maximize2 size={16} aria-hidden="true" />
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="empty-state list-panel">
                  Photos from participants, achievers and executives will appear
                  here.
                </p>
              )}
            </>
          )}
          {user && key && (
            <>
              <div
                className="directory-toolbar"
                data-reordering={Boolean(executiveDraft)}
              >
                <h1>{t(page)}</h1>
                {!executiveDraft && (
                  <input
                    type="search"
                    className="record-search"
                    aria-label={`Search ${t(page)}`}
                    placeholder="Search"
                    value={search}
                    onChange={(event) => {
                      H(event.currentTarget.value);
                      directory.current?.scrollTo({ top: 0 });
                    }}
                  />
                )}
                {executiveDraft ? (
                  <div className="directory-tools">
                    <button
                      type="button"
                      disabled={executiveDraft.saving}
                      onClick={() => setExecutiveOrderDraft(undefined)}
                    >
                      {t("Cancel")}
                    </button>
                    <button
                      type="button"
                      className="primary"
                      disabled={executiveDraft.saving}
                      onClick={saveExecutiveOrder}
                    >
                      <Check size={17} aria-hidden="true" />
                      {executiveDraft.saving ? "Saving…" : "Done"}
                    </button>
                  </div>
                ) : (
                  editable &&
                  key !== "feedback" && (
                    <div className="directory-tools">
                      {(key === "programs" || key === "participants") && (
                        <button
                          type="button"
                          className="directory-tool"
                          aria-haspopup="dialog"
                          aria-label="Import Excel"
                          title="Import Excel"
                          onClick={() => setExcelKind(key)}
                        >
                          <FileSpreadsheet size={17} aria-hidden="true" />
                          <span>Import Excel</span>
                        </button>
                      )}
                      {key === "executives" && (
                        <button
                          type="button"
                          className="directory-tool"
                          title="Reorder executives"
                          aria-label="Reorder executives"
                          disabled={records.length < 2}
                          onClick={() => {
                            const ids = records.map((record) => record._id);
                            setExecutiveOrderDraft({
                              event,
                              initialIds: ids,
                              ids,
                              saving: false,
                            });
                          }}
                        >
                          <ArrowDownUp size={17} aria-hidden="true" />
                          <span>Reorder</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="primary"
                        onClick={() => F({ kind: key, record: {} })}
                      >
                        + {t("Add")}
                      </button>
                    </div>
                  )
                )}
              </div>
              <div
                ref={directory}
                key={`${event}:${key}`}
                className="directory-list"
                tabIndex={0}
                role="region"
                aria-label={`${t(page)} list`}
              >
                {sortable ? (
                  <SortableRecords
                    records={shownRecords}
                    onDrop={reorderRecords}
                  >
                    {rows}
                  </SortableRecords>
                ) : (
                  rows
                )}
              </div>
            </>
          )}
        </main>
      </div>
      {page === "Home" && (
        <ReaderActions
          eventId={event}
          onSchedule={hasAgenda ? openSchedule : undefined}
          onFeedback={openFeedback}
          onShare={shareEvent}
        />
      )}
      {excelKind && (
        <ExcelImport
          title={`Import ${excelKind} from Excel`}
          columns={fields[excelKind].filter((column) => column !== "photo")}
          onClose={() => setExcelKind(undefined)}
          onImport={(file) => importExcel(excelKind, file)}
        />
      )}
      {shareLink && (
        <Dialog
          titleId="share-event-title"
          className="share-dialog"
          onClose={() => setShareLink("")}
        >
          <div className="dialog-content">
            <div className="dialog-heading">
              <h2 id="share-event-title">Share event</h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close share link"
                onClick={() => setShareLink("")}
              >
                <X />
              </button>
            </div>
            <label>
              Event link{" "}
              <input
                type="url"
                value={shareLink}
                readOnly
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
          </div>
        </Dialog>
      )}
      {form && (
        <div
          className="overlay"
          onClick={(event) => {
            if (event.target === event.currentTarget) F(null);
          }}
        >
          <section
            ref={editor}
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="record-form-title"
            onKeyDown={(event) => {
              if (
                event.defaultPrevented ||
                (event.target instanceof Element &&
                  event.target.closest("dialog"))
              )
                return;
              if (event.key === "Escape") F(null);
              if (event.key !== "Tab") return;
              const controls =
                event.currentTarget.querySelectorAll<HTMLElement>(
                  "button:not(:disabled), input:not(:disabled):not([hidden]), textarea:not(:disabled), select:not(:disabled)",
                );
              const first = controls[0];
              const last = controls[controls.length - 1];
              if (event.shiftKey && document.activeElement === first && last) {
                event.preventDefault();
                last.focus();
              } else if (
                !event.shiftKey &&
                document.activeElement === last &&
                first
              ) {
                event.preventDefault();
                first.focus();
              }
            }}
          >
            <div className="dialog-heading">
              <h2 id="record-form-title">
                {form.kind === "feedback"
                  ? "Give feedback"
                  : `${form.record._id ? t("Edit") : t("Add")} ${t(form.kind.charAt(0).toUpperCase() + form.kind.slice(1))}`}
              </h2>
              <button
                type="button"
                className="icon-button"
                aria-label="Close form"
                onClick={() => F(null)}
              >
                <X />
              </button>
            </div>
            <form onSubmit={save}>
              <fieldset className="record-fields" disabled={saving}>
                {fields[form.kind].map((f) =>
                  f === "photo" ? (
                    <PhotoField
                      key={f}
                      existing={form.record.photo}
                      prepared={form.photo}
                      photos={gallery}
                      onPrepare={(photo) =>
                        F((current) => current && { ...current, photo })
                      }
                      onUse={(photo) =>
                        F(
                          (current) =>
                            current && {
                              ...current,
                              photo: undefined,
                              record: { ...current.record, photo },
                            },
                        )
                      }
                    />
                  ) : (
                    <label key={f}>
                      {t(f[0].toUpperCase() + f.slice(1))}
                      {f === "role" ? (
                        <select
                          name={f}
                          defaultValue={form.record[f] || "Member"}
                        >
                          {roles.map((r) => (
                            <option key={r}>{r}</option>
                          ))}
                        </select>
                      ) : [
                          "details",
                          "comments",
                          "participants",
                          "events",
                        ].includes(f) ? (
                        <textarea
                          name={f}
                          defaultValue={form.record[f] || ""}
                        />
                      ) : (
                        <input
                          name={f}
                          defaultValue={
                            f === "password"
                              ? ""
                              : (form.record[f] ?? (f === "rating" ? 5 : ""))
                          }
                          type={inputTypes[f] || "text"}
                          min={
                            f === "rating" || f === "duration" ? 1 : undefined
                          }
                          max={f === "rating" ? 5 : undefined}
                          required={[
                            "name",
                            "username",
                            "duration",
                            "mobile",
                            "rating",
                            "date",
                            "start",
                          ].includes(f)}
                        />
                      )}
                    </label>
                  ),
                )}
              </fieldset>
              <div className="form-actions">
                <button type="button" onClick={() => F(null)}>
                  {t("Cancel")}
                </button>
                <button className="primary" disabled={saving}>
                  {saving ? "Saving…" : t("Save")}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
      {viewPhoto && (
        <PhotoViewer
          photo={viewPhoto}
          onClose={() => setViewPhoto(undefined)}
        />
      )}
    </div>
  );
}
