"use client";
import { useState } from "react";
import { updateProfile } from "@/app/actions";

export default function SettingsForm({ name, username, email, role }: { name: string; username: string; email: string; role: string }) {
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    const r = await updateProfile(new FormData(e.currentTarget));
    setSaving(false);
    setMsg(r.error ? { text: r.error } : { ok: true, text: "Saved" });
  }

  return (
    <form onSubmit={onSubmit} className="card max-w-lg space-y-4">
      <label className="block text-sm">
        Display name
        <input name="name" defaultValue={name} className="input mt-1" required maxLength={60} />
      </label>
      <label className="block text-sm">
        Username
        <input name="username" defaultValue={username} className="input mt-1" placeholder="e.g. sam_k" maxLength={20} autoCapitalize="none" />
        <span className="mt-1 block text-slate-500">3 to 20 letters, numbers or underscores. Shown next to your name.</span>
      </label>
      <div className="grid gap-4 text-sm sm:grid-cols-2">
        <div>
          <div className="text-slate-600">Email (from Google)</div>
          <div className="mt-1 break-all">{email}</div>
        </div>
        <div>
          <div className="text-slate-600">Account type</div>
          <div className="mt-1">{role}</div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button className="btn" disabled={saving}>
          {saving ? "Saving…" : "Save changes"}
        </button>
        {msg && (
          <span className={`text-sm ${msg.ok ? "text-accent-dark" : "text-red-700"}`} role="status">
            {msg.text}
          </span>
        )}
      </div>
    </form>
  );
}
