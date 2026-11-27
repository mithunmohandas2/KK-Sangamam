import { db, session, sameOrigin } from '../../../lib/server';
import { kinds, roles, type DataRecord, type Kind, type SessionUser } from '../../../lib/types';
import { NextResponse } from 'next/server';
import type { ObjectId } from 'mongodb';
import bcrypt from 'bcryptjs';

type StoredRecord = Omit<DataRecord, '_id'> & {
  _id: string | ObjectId;
  event?: string;
  active?: boolean;
  passwordHash?: string;
  sessionVersion?: number;
};
type MutationBody = Partial<Record<'kind' | 'action' | 'record' | 'event' | 'op', unknown>>;

const textFields = [
  'name', 'father', 'mother', 'relation', 'details', 'photo', 'position', 'venue',
  'map', 'date', 'start', 'mobile', 'comments', 'username',
] as const;

function isKind(value: unknown): value is Kind {
  return kinds.some(kind => kind === value);
}

function cleanText(value: unknown, length = 500) {
  return typeof value === 'string' ? value.trim().slice(0, length) : '';
}

function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[\w-]{1,100}$/.test(value);
}

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function GET(req: Request) {
  const user = await session();
  const database = await db();
  const event = new URL(req.url).searchParams.get('event') || '2026';
  const data: Partial<Record<Kind, StoredRecord[]>> & { user: SessionUser | null } = { user };

  for (const kind of kinds) {
    if (!user && kind !== 'events' && kind !== 'programs') continue;
    if ((kind === 'users' || kind === 'feedback') && user?.role !== 'Admin') continue;
    const rows = await database.collection<StoredRecord>(kind)
      .find(kind === 'events' || kind === 'users' ? {} : { event }, { projection: { passwordHash: 0, sessionVersion: 0 } })
      .toArray();
    data[kind] = !user && kind === 'programs'
      ? rows.map(({ _id, name, duration, order, completed }) => ({ _id, name, duration, order, completed }))
      : rows;
  }
  return NextResponse.json(data, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail('Forbidden', 403);
  const user = await session();
  const database = await db();
  const body: MutationBody | null = await req.json();
  const { kind, action, record, event, op } = body ?? {};
  if (!isKind(kind) || !isId(event) || !isId(op) || !record ||
      typeof record !== 'object' || !('_id' in record) || !isId(record._id)) {
    return fail('Invalid request');
  }
  const input: Partial<Record<keyof DataRecord, unknown>> = record;
  const admin = user?.role === 'Admin';
  if (kind !== 'feedback' && !user) return fail('Login required', 401);
  if (kind === 'feedback' && action !== 'save') return fail('Forbidden', 403);

  const programStatusChange = kind === 'programs' && (action === 'complete' || action === 'reorder');
  const coordinatorEdit = user?.role === 'Coordinator' &&
    (kind === 'achievers' || kind === 'participants' || kind === 'programs') &&
    (action === 'save' || action === 'delete');
  if (!admin && kind !== 'feedback' && !programStatusChange && !coordinatorEdit) {
    return fail('Forbidden', 403);
  }
  if (action !== 'save' && action !== 'delete' && action !== 'complete' && action !== 'reorder') {
    return fail('Invalid action');
  }

  const operations = database.collection<{ _id: string; at: Date }>('operations');
  if (await operations.findOne({ _id: op })) return NextResponse.json({ ok: true });
  const collection = database.collection<StoredRecord>(kind);
  const eventScoped = kind !== 'events' && kind !== 'users';
  const filter = { _id: record._id, ...(eventScoped ? { event } : {}) };

  if (action === 'delete') {
    await collection.deleteOne(filter);
  } else if (action === 'complete' && kind === 'programs') {
    await collection.updateOne(filter, { $set: { completed: input.completed === true } });
  } else if (action === 'reorder' && (kind === 'programs' || kind === 'executives')) {
    const ids: unknown = input.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 1000 || !ids.every(isId) || new Set(ids).size !== ids.length) {
      return fail('Invalid order');
    }
    await collection.bulkWrite(ids.map((_id, order) => ({
      updateOne: { filter: { _id, event }, update: { $set: { order } } },
    })));
  } else if (action === 'save') {
    const fields: Partial<StoredRecord> = {};
    for (const field of textFields) {
      if (field in input) fields[field] = cleanText(input[field], field === 'details' || field === 'comments' ? 4000 : 500);
    }
    if (kind !== 'users' && !fields.name) return fail('Name required');

    if (kind === 'programs') {
      const duration = Number(input.duration);
      if (!Number.isFinite(duration) || duration < 1 || duration > 1440) return fail('Invalid duration');
      fields.duration = duration;
      fields.order = Number(input.order) || 0;
      fields.completed = input.completed === true;
      fields.participants = cleanText(input.participants, 4000);
    }
    if (kind === 'participants') fields.events = cleanText(input.events, 4000);
    if (kind === 'feedback') {
      const rating = Number(input.rating);
      if (!/^[+\d -]{7,20}$/.test(fields.mobile || '') || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        return fail('Invalid feedback');
      }
      fields.rating = rating;
    }
    if (kind === 'users') {
      const role = roles.find(role => role === input.role);
      if (!role || !fields.username) return fail('Invalid user');
      fields.role = role;
      fields.active = true;
      if (input.password) {
        if (typeof input.password !== 'string' || input.password.length < 12) return fail('Password minimum 12 characters');
        fields.passwordHash = await bcrypt.hash(input.password, 12);
      } else if (!await collection.findOne(filter)) {
        return fail('Password required');
      }
    }
    if (eventScoped) fields.event = event;
    await collection.updateOne(filter, {
      $set: fields,
      ...(fields.passwordHash ? { $inc: { sessionVersion: 1 } } : {}),
    }, { upsert: true });
  } else {
    return fail('Invalid action');
  }

  await operations.updateOne({ _id: op }, { $setOnInsert: { at: new Date() } }, { upsert: true });
  return NextResponse.json({ ok: true });
}
