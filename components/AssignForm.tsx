"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { assignAssessments } from "@/app/actions";
import { toLocalInput } from "@/lib/dates";

type Opt = { id: string; label: string };

// Copies library practice sets/exams into groups with their own dates and attempts.
// Give `templates` to let the teacher pick items, or `fixedTemplateIds` when the item is already known;
// the same goes for `groups` / `fixedGroupIds`.
export default function AssignForm({
  templates,
  groups,
  fixedTemplateIds,
  fixedGroupIds,
  submitLabel = "Assign",
}: {
  templates?: Opt[];
  groups?: Opt[];
  fixedTemplateIds?: string[];
  fixedGroupIds?: string[];
  submitLabel?: string;
}) {
  const router = useRouter();
  const [opens, setOpens] = useState("");
  const [due, setDue] = useState("");
  const [msg, setMsg] = useState<{ ok?: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const now = new Date();
    setOpens(toLocalInput(now));
    setDue(toLocalInput(new Date(now.getTime() + 7 * 864e5)));
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    fd.set("releaseAt", new Date(String(fd.get("releaseLocal"))).toISOString());
    fd.set("deadlineAt", new Date(String(fd.get("deadlineLocal"))).toISOString());
    setSaving(true);
    setMsg(null);
    const r = await assignAssessments(fd);
    setSaving(false);
    if (r.error) return setMsg({ text: r.error });
    setMsg({ ok: true, text: `Added ${r.created} ${r.created === 1 ? "item" : "items"}` });
    router.refresh();
  }

  const list = (name: string, label: string, opts: Opt[]) => (
    <fieldset className="space-y-1">
      <legend className="text-sm font-medium">{label}</legend>
      <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
        {opts.map((o) => (
          <label key={o.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" name={name} value={o.id} /> {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {fixedTemplateIds?.map((id) => <input key={id} type="hidden" name="templateIds" value={id} />)}
      {fixedGroupIds?.map((id) => <input key={id} type="hidden" name="groupIds" value={id} />)}
      {templates && list("templateIds", "Choose from your library", templates)}
      {groups && list("groupIds", "Assign to groups", groups)}
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="text-sm">
          Opens
          <input name="releaseLocal" type="datetime-local" className="input mt-1" value={opens} onChange={(e) => setOpens(e.target.value)} required />
        </label>
        <label className="text-sm">
          Deadline
          <input name="deadlineLocal" type="datetime-local" className="input mt-1" value={due} onChange={(e) => setDue(e.target.value)} required />
        </label>
        <label className="text-sm">
          Attempts
          <input name="maxAttempts" type="number" min={1} max={50} defaultValue={1} className="input mt-1" required />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={saving}>
          {saving ? "Adding…" : submitLabel}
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
