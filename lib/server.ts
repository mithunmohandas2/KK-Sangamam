import { MongoClient, type ObjectId } from 'mongodb';
import { jwtVerify, SignJWT } from 'jose';
import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import type { SessionUser } from './types';

export type StoredUser = SessionUser & {
  _id: string | ObjectId;
  active: boolean;
  passwordHash: string;
  sessionVersion?: number;
};

let connection: Promise<MongoClient> | undefined;

export async function db() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw Error('Configure MONGODB_URI');
  connection ??= new MongoClient(uri).connect();
  return (await connection).db(process.env.MONGODB_DATABASE || 'KKSangamam');
}

function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw Error('Configure AUTH_SECRET');
  return new TextEncoder().encode(secret);
}

export async function session(): Promise<SessionUser | null> {
  try {
    const jwt = (await cookies()).get('session')?.value;
    if (!jwt) return null;
    const { payload } = await jwtVerify(jwt, key());
    if (!payload.sub) return null;
    const user = await (await db()).collection<StoredUser>('users').findOne({
      username: payload.sub,
      active: true,
    });
    if (!user || (payload.version ?? 0) !== (user.sessionVersion ?? 0)) return null;
    return { username: user.username, role: user.role };
  } catch {
    return null;
  }
}

export async function setSession(response: NextResponse, user: SessionUser & { sessionVersion?: number }) {
  const jwt = await new SignJWT({ role: user.role, version: user.sessionVersion ?? 0 })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.username)
    .setIssuedAt()
    .setExpirationTime('12h')
    .sign(key());
  response.cookies.set('session', jwt, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 43200,
  });
}

const runtime = globalThis as typeof globalThis & {
  sangamamPasswordAttempts?: { bucket: number; counts: Map<string, number> };
};

export function passwordAttemptsExceeded(account: string) {
  const bucket = Math.floor(Date.now() / 900000);
  if (runtime.sangamamPasswordAttempts?.bucket !== bucket) {
    runtime.sangamamPasswordAttempts = { bucket, counts: new Map() };
  }
  const { counts } = runtime.sangamamPasswordAttempts;
  const key = account.slice(0, 512).toLowerCase();
  const count = counts.get(key) ?? 0;
  if (count >= 10 || (count === 0 && counts.size >= 10_000)) return true;
  counts.set(key, count + 1);
  return false;
}

export function sameOrigin(req: Request) {
  return req.headers.get('origin') === new URL(req.url).origin;
}
