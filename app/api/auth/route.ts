import { db, passwordAttemptsExceeded, session, setSession, sameOrigin, type StoredUser } from '../../../lib/server';
import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';

export async function GET() {
  return NextResponse.json(await session());
}

export async function POST(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({}, { status: 403 });
  const body: { username?: unknown; password?: unknown } | null = await req.json();
  const { username, password } = body ?? {};
  if (typeof username !== 'string' || typeof password !== 'string' || password.length > 256) {
    return NextResponse.json({}, { status: 400 });
  }
  const database = await db();
  if (await passwordAttemptsExceeded(database, username)) {
    return NextResponse.json({ error: 'Try again later' }, { status: 429 });
  }
  const user = await database.collection<StoredUser>('users').findOne({ username, active: true });
  if (!user || !await bcrypt.compare(password, user.passwordHash)) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  }
  const response = NextResponse.json({ username: user.username, role: user.role });
  await setSession(response, user);
  return response;
}

export async function DELETE(req: Request) {
  if (!sameOrigin(req)) return NextResponse.json({}, { status: 403 });
  const response = NextResponse.json({ ok: true });
  response.cookies.delete('session');
  return response;
}
