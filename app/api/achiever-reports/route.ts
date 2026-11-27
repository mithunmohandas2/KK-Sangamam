import { Binary, type Filter } from "mongodb";
import { NextResponse } from "next/server";
import { achieverTextFields, type AchieverReportFields } from "../../../lib/achiever-report";
import { uploadPhoto } from "../../../lib/cloudinary-photo";
import { db, sameOrigin, session } from "../../../lib/server";

type Report = AchieverReportFields & {
  _id: string;
  event: string;
  createdAt: Date;
  photo?: { bytes: Binary; type: string };
  claim?: { id: string; at: Date };
};
type Achiever = AchieverReportFields & { _id: string; event: string; photo?: string };

const maxPhotoSize = 4 * 1024 * 1024;
const maxBodySize = maxPhotoSize + 32 * 1024;
const noStore = { "Cache-Control": "private, no-store" };
const reportId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const eventId = /^[\w-]{1,100}$/;
const runtime = globalThis as typeof globalThis & {
  achieverReportAttempts?: { hour: number; total: number; bySender: Map<string, number> };
};

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status, headers: noStore });
}

function allowedSubmission(request: Request) {
  const hour = Math.floor(Date.now() / 3_600_000);
  if (runtime.achieverReportAttempts?.hour !== hour) {
    runtime.achieverReportAttempts = { hour, total: 0, bySender: new Map() };
  }
  const attempts = runtime.achieverReportAttempts;
  const sender = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim().slice(0, 64) || "unknown";
  const count = attempts.bySender.get(sender) ?? 0;
  if (attempts.total >= 120 || (sender !== "unknown" && count >= 24)) return false;
  attempts.total++;
  attempts.bySender.set(sender, count + 1);
  return true;
}

async function readForm(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data;") || !request.body) {
    throw new Error("Choose a valid report form.");
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    if (Number(request.headers.get("content-length")) > maxBodySize) throw new Error("The report is too large.");
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBodySize) throw new Error("The report is too large.");
      chunks.push(value);
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return new Response(bytes, { headers: { "Content-Type": contentType } }).formData();
}

async function readPhoto(file: FormDataEntryValue | null) {
  if (file === null) return undefined;
  if (!(file instanceof File) || file.size < 12 || file.size > maxPhotoSize) {
    throw new Error("Choose a JPG, PNG, or WebP photo up to 4 MB.");
  }
  const bytes = Buffer.from(await file.arrayBuffer());
  const valid = file.type === "image/jpeg" && bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
    file.type === "image/png" && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
    file.type === "image/webp" && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP";
  if (!valid) throw new Error("Choose a JPG, PNG, or WebP photo.");
  return { bytes: new Binary(bytes), type: file.type };
}

export async function POST(request: Request) {
  if (!sameOrigin(request)) return fail("Forbidden", 403);
  if (!allowedSubmission(request)) return fail("Too many reports. Try again later.", 429);

  const form = await readForm(request).catch(() => null);
  if (!form) return fail("Could not read the form. Choose a photo up to 4 MB.");
  const id = form.get("id");
  const event = form.get("event");
  if (typeof id !== "string" || !reportId.test(id) || typeof event !== "string" || !eventId.test(event)) {
    return fail("The report could not be associated with an event.");
  }

  const fields = {} as AchieverReportFields;
  for (const field of achieverTextFields) {
    const value = form.get(field);
    if (value !== null && typeof value !== "string") return fail("Enter text in the report fields.");
    fields[field] = (value ?? "").trim();
    if (fields[field].length > (field === "details" ? 4000 : 500)) {
      return fail("One or more fields are too long.");
    }
  }
  if (!fields.name) return fail("Enter the achiever’s name.");

  let photo: Report["photo"];
  try {
    photo = await readPhoto(form.get("photo"));
  } catch (error) {
    return fail(error instanceof Error ? error.message : "Could not read the photo.");
  }

  const database = await db();
  if (!await database.collection<{ _id: string }>("events").findOne({ _id: event })) {
    return fail("This event could not be found.", 404);
  }
  if (!await database.collection<Achiever>("achievers").findOne({ _id: id, event })) {
    await database.collection<Report>("achieverReports").updateOne(
      { _id: id, event },
      { $setOnInsert: { ...fields, event, createdAt: new Date(), ...(photo ? { photo } : {}) } },
      { upsert: true },
    );
  }
  return NextResponse.json({ ok: true }, { status: 201, headers: noStore });
}

export async function GET(request: Request) {
  if ((await session())?.role !== "Admin") return fail("Forbidden", 403);
  const params = new URL(request.url).searchParams;
  const event = params.get("event") ?? "";
  const photoId = params.get("photo");
  if (!eventId.test(event) || (photoId !== null && !reportId.test(photoId))) return fail("Invalid request.");
  const reports = (await db()).collection<Report>("achieverReports");
  if (photoId) {
    const report = await reports.findOne({ _id: photoId, event }, { projection: { photo: 1 } });
    if (!report?.photo) return fail("Photo not found.", 404);
    return new Response(new Uint8Array(report.photo.bytes.value()), {
      headers: { ...noStore, "Content-Type": report.photo.type, "X-Content-Type-Options": "nosniff" },
    });
  }

  const rows = await reports.find({ event }, {
    projection: { name: 1, father: 1, mother: 1, details: 1, createdAt: 1, "photo.type": 1 },
  }).sort({ createdAt: 1 }).limit(100).toArray();
  return NextResponse.json(rows.map(({ photo, ...report }) => ({ ...report, hasPhoto: Boolean(photo) })), { headers: noStore });
}

export async function PATCH(request: Request) {
  if (!sameOrigin(request) || (await session())?.role !== "Admin") return fail("Forbidden", 403);
  const body: { id?: unknown; event?: unknown; action?: unknown } | null = await request.json().catch(() => null);
  const { id, event, action } = body ?? {};
  if (typeof id !== "string" || !reportId.test(id) || typeof event !== "string" || !eventId.test(event) ||
    (action !== "approve" && action !== "reject")) return fail("Invalid request.");

  const database = await db();
  const reports = database.collection<Report>("achieverReports");
  const achievers = database.collection<Achiever>("achievers");
  const available: Filter<Report> = {
    _id: id, event,
    $or: [{ claim: { $exists: false } }, { "claim.at": { $lt: new Date(Date.now() - 10 * 60_000) } }],
  };
  const claim = { id: crypto.randomUUID(), at: new Date() };
  const report = await reports.findOneAndUpdate(available, { $set: { claim } }, { returnDocument: "after" });
  if (!report) return fail("The report is already being reviewed or has been handled.", 409);

  const locked = { _id: id, event, "claim.id": claim.id };
  try {
    const approved = await achievers.findOne({ _id: id, event });
    if (!approved && action === "approve") {
      const { name, father, mother, details, photo } = report;
      const url = photo ? await uploadPhoto(Buffer.from(photo.bytes.value()), `achiever-report-${id}`) : undefined;
      await achievers.updateOne(
        { _id: id, event },
        { $setOnInsert: { event, name, father, mother, details, ...(url ? { photo: url } : {}) } },
        { upsert: true },
      );
    }
    await reports.deleteOne(locked);
    return NextResponse.json({ approved: Boolean(approved) || action === "approve" }, { headers: noStore });
  } catch {
    await reports.updateOne(locked, { $unset: { claim: "" } }).catch(() => {});
    return fail("Could not finish the review. Try again.", 503);
  }
}
