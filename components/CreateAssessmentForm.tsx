"use client";
import { useEffect, useState } from "react";
import { createAssessment, createLibraryAssessment } from "@/app/actions";
import { toLocalInput } from "@/lib/dates";

// With a groupId: creates a practice set/exam for that group (dates + attempts).
// Without one: creates an item in the Library (assign it to groups later).
export default function CreateAssessmentForm({ groupId, kind }: { groupId?: string; kind?: "PRACTICE" | "TEST" }) {
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [opens, setOpens] = useState("");
  const [due, setDue] = useState("");
  const noun = kind === "TEST" ? "exam" : kind === "PRACTICE" ? "practice set" : "practice set or exam";

  useEffect(() => {
    const now = new Date();
    setOpens(toLocalInput(now));
    setDue(toLocalInput(new Date(now.getTime() + 7 * 864e5)));
  }, []);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    if (groupId) {
      // The browser knows the teacher's time zone; send real UTC instants.
      fd.set("releaseAt", new Date(String(fd.get("releaseLocal"))).toISOString());
      fd.set("deadlineAt", new Date(String(fd.get("deadlineLocal"))).toISOString());
    }
    setSaving(true);
    const res = await (groupId ? createAssessment(fd) : createLibraryAssessment(fd));
    if (res?.error) {
      setError(res.error);
      setSaving(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-3">
      <h3 className="font-semibold">New {noun}</h3>
      {groupId && <input type="hidden" name="groupId" value={groupId} />}
      <div className="grid gap-3 sm:grid-cols-2">
        {kind ? (
          <input type="hidden" name="kind" value={kind} />
        ) : (
          <select name="kind" className="input" aria-label="Type">
            <option value="PRACTICE">Practice set</option>
            <option value="TEST">Exam</option>
          </select>
        )}
        <input name="title" className="input" placeholder={kind === "TEST" ? "Title, e.g. Mock exam 1" : "Title, e.g. Loops practice 1"} required />
        {groupId && (
          <>
            <label className="text-sm">
              Opens
              <input name="releaseLocal" type="datetime-local" className="input mt-1" value={opens} onChange={(e) => setOpens(e.target.value)} required />
            </label>
            <label className="text-sm">
              Deadline
              <input name="deadlineLocal" type="datetime-local" className="input mt-1" value={due} onChange={(e) => setDue(e.target.value)} required />
            </label>
          </>
        )}
      </div>
      {groupId && (
        <label className="block text-sm">
          Attempts allowed
          <input name="maxAttempts" type="number" min={1} max={50} defaultValue={1} className="input mt-1 w-28" required />
          <span className="mt-1 block text-slate-500">Use 1 for a final exam, or more for practice and mock exams. The best score counts.</span>
        </label>
      )}
      {error && <p className="text-sm text-red-700">{error}</p>}
      <button className="btn" disabled={saving}>
        {saving ? "Creating…" : "Create and add questions"}
      </button>
    </form>
  );
}
