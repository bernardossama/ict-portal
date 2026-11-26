"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import CodeEditor from "./CodeEditor";
import { LABELS, QTYPES } from "@/lib/questions";

export default function QuestionForm({ assessmentId }: { assessmentId: string }) {
  const router = useRouter();
  const [type, setType] = useState("MCQ");
  const [f, setF] = useState<Record<string, string>>({ correct: "A", language: "python", points: "1" });
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));
  const choice = type === "MCQ" || type === "FIND_ERROR" || type === "GUESS_OUTPUT";
  const showsCode = type === "FIND_ERROR" || type === "GUESS_OUTPUT";

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    const res = await fetch("/api/questions/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ assessmentId, rows: [{ ...f, type }] }),
    });
    const body = await res.json();
    setSaving(false);
    if (!res.ok) return setMsg(body.errors?.[0]?.message ?? body.error ?? "Could not save");
    setF({ correct: "A", language: f.language, points: "1" });
    setMsg("Question added");
    router.refresh();
  }

  return (
    <form onSubmit={save} className="card space-y-3">
      <h3 className="font-semibold">Add one question</h3>
      <div className="grid gap-3 sm:grid-cols-[2fr_1fr]">
        <select className="input" value={type} onChange={(e) => setType(e.target.value)}>
          {QTYPES.map((t) => (
            <option key={t} value={t}>
              {LABELS[t]}
            </option>
          ))}
        </select>
        <input className="input" type="number" min={1} value={f.points ?? "1"} onChange={(e) => set("points", e.target.value)} aria-label="Points" />
      </div>
      <textarea className="input min-h-[80px]" placeholder="Question text" value={f.prompt ?? ""} onChange={(e) => set("prompt", e.target.value)} required />

      {showsCode && (
        <>
          <select className="input" value={f.language} onChange={(e) => set("language", e.target.value)}>
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
          </select>
          <CodeEditor language={f.language} value={f.code ?? ""} onChange={(v) => set("code", v)} height={180} />
        </>
      )}

      {choice && (
        <div className="space-y-2">
          {["a", "b", "c", "d"].map((l) => (
            <input key={l} className="input" placeholder={`Option ${l.toUpperCase()}${l > "b" ? " (optional)" : ""}`} value={f["option_" + l] ?? ""} onChange={(e) => set("option_" + l, e.target.value)} />
          ))}
          <label className="flex items-center gap-2 text-sm">
            Correct option
            <select className="input w-24" value={f.correct} onChange={(e) => set("correct", e.target.value)}>
              {["A", "B", "C", "D"].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        </div>
      )}

      {type === "MATCHING" && (
        <textarea className="input min-h-[100px] font-mono text-sm" placeholder={"One pair per line:\nCPU::Processes instructions\nRAM::Temporary working memory"} value={f.pairs ?? ""} onChange={(e) => set("pairs", e.target.value)} />
      )}

      {type === "WRITE_CODE" && (
        <>
          <select className="input" value={f.language} onChange={(e) => set("language", e.target.value)}>
            <option value="python">Python</option>
            <option value="javascript">JavaScript</option>
          </select>
          <p className="text-sm text-slate-500">Starter code shown to the student:</p>
          <CodeEditor language={f.language} value={f.starter_code ?? ""} onChange={(v) => set("starter_code", v)} height={150} />
          <textarea
            className="input min-h-[90px] font-mono text-sm"
            placeholder={"Tests, one per line: code to run => expected output\nprint(add(2, 3)) => 5\nFor programs that use input(): <<< 3|4 => 7"}
            value={f.tests ?? ""}
            onChange={(e) => set("tests", e.target.value)}
          />
        </>
      )}

      <div className="flex items-center gap-3">
        <button className="btn" disabled={saving}>
          {saving ? "Saving…" : "Add question"}
        </button>
        {msg && <span className="text-sm text-slate-600">{msg}</span>}
      </div>
    </form>
  );
}
