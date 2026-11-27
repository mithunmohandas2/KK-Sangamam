"use client";

import { useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import type { SessionUser } from "../lib/types";
import PersonAvatar from "./person-avatar";

export default function Account({ user }: { user: SessionUser }) {
  const [busy, setBusy] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (fields.get("password") !== fields.get("confirm")) {
      toast.error("The new passwords do not match.", { id: "profile" });
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ current: fields.get("current"), password: fields.get("password") }),
      });
      if (!response.ok) {
        const body: { error?: string } | null = await response.json().catch(() => null);
        toast.error(body?.error || "Could not change the password.", { id: "profile" });
        return;
      }
      form.reset();
      toast.success("Password updated.", { id: "profile" });
    } catch {
      toast.error("Could not reach the server to change the password.", { id: "profile" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="heading"><h1>Account</h1></div>
      <section className="account-profile">
        <PersonAvatar name={user.username} />
        <div><h2>{user.username}</h2><p>{user.role}</p></div>
      </section>
      <section className="account-password">
        <h2>Change password</h2>
        <form onSubmit={save}>
          <label>Current password <input name="current" type="password" autoComplete="current-password" required /></label>
          <label>New password <input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
          <label>Confirm new password <input name="confirm" type="password" autoComplete="new-password" minLength={12} required /></label>
          <div><button className="primary" disabled={busy}>{busy ? "Saving…" : "Update password"}</button></div>
        </form>
      </section>
    </>
  );
}
