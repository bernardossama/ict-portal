"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function UploadMaterial({ groupId }: { groupId?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setMsg("");
    const res = await fetch("/api/materials", { method: "POST", body: new FormData(form) });
    setBusy(false);
    if (!res.ok) return setMsg((await res.text()) || "Upload failed");
    form.reset();
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-2">
      {groupId && <input type="hidden" name="groupId" value={groupId} />}
      <input name="title" className="input" placeholder="Title (optional, defaults to file name)" />
      <input name="file" type="file" required className="block text-sm" />
      <div className="flex items-center gap-3">
        <button className="btn" disabled={busy}>
          {busy ? "Uploading…" : "Upload material"}
        </button>
        {msg && <span className="text-sm text-red-700">{msg}</span>}
      </div>
    </form>
  );
}
