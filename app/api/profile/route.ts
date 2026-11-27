import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { db, passwordAttemptsExceeded, sameOrigin, session, setSession, type StoredUser } from "../../../lib/server";

export async function PATCH(request: Request) {
  if (!sameOrigin(request)) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const account = await session();
  if (!account) return NextResponse.json({ error: "Sign in to change your password." }, { status: 401 });

  const body: { current?: unknown; password?: unknown } | null = await request.json().catch(() => null);
  const { current, password } = body ?? {};
  if (typeof current !== "string" || !current || current.length > 256 ||
      typeof password !== "string" || password.length < 12 || bcrypt.truncates(password)) {
    return NextResponse.json({ error: "Use a new password with at least 12 characters and at most 72 bytes." }, { status: 400 });
  }
  if (current === password) return NextResponse.json({ error: "Choose a different password." }, { status: 400 });

  const database = await db();
  if (await passwordAttemptsExceeded(database, account.username)) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  const users = database.collection<StoredUser>("users");
  const user = await users.findOne({ username: account.username, active: true });
  if (!user || !await bcrypt.compare(current, user.passwordHash)) {
    return NextResponse.json({ error: "The current password is incorrect." }, { status: 403 });
  }
  const updated = await users.findOneAndUpdate(
    { _id: user._id, active: true, passwordHash: user.passwordHash },
    { $set: { passwordHash: await bcrypt.hash(password, 12) }, $inc: { sessionVersion: 1 } },
    { returnDocument: "after" },
  );
  if (!updated) return NextResponse.json({ error: "The account changed. Try again." }, { status: 409 });
  const response = NextResponse.json({ ok: true });
  await setSession(response, updated);
  return response;
}
