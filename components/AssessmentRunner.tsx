"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CodeRunPanel from "./CodeRunPanel";
import { runTests, warmPython } from "@/lib/runner";
import { sectionOf, type ClientQuestion, type WriteCodeQuestion } from "@/lib/questions";

type Answers = Record<string, any>;

type Result = { score: number; maxScore: number; pending: boolean; attemptsLeft: number };

export default function AssessmentRunner({
  assessmentId,
  kind,
  attempt,
  maxAttempts,
  questions,
}: {
  assessmentId: string;
  kind: "PRACTICE" | "TEST";
  attempt: number;
  maxAttempts: number;
  questions: ClientQuestion[];
}) {
  const router = useRouter();
  const draftKey = `draft:${assessmentId}:${attempt}`;
  const [answers, setAnswers] = useState<Answers>({});
  const [result, setResult] = useState<Result | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved) setAnswers(JSON.parse(saved));
    } catch {}
    if (questions.some((q) => q.type === "WRITE_CODE" && q.language === "python")) warmPython();
  }, [draftKey, questions]);

  const set = (id: string, v: any) =>
    setAnswers((a) => {
      const next = { ...a, [id]: v };
      try {
        localStorage.setItem(draftKey, JSON.stringify(next));
      } catch {}
      return next;
    });

  const codeOf = (q: WriteCodeQuestion) => answers[q.id]?.code ?? q.starterCode;

  async function submit() {
    if (!confirm("Submit your answers? You can't change them afterwards.")) return;
    setSubmitting(true);
    setError("");
    const payload: Answers = { ...answers };
    for (const q of questions) {
      if (q.type === "WRITE_CODE") {
        const code = codeOf(q);
        const { passed } = await runTests(q.language, code, q.tests);
        payload[q.id] = { code, passed };
      }
    }
    const res = await fetch(`/api/assessments/${assessmentId}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers: payload }),
    });
    if (!res.ok) {
      setError((await res.text()) || "Could not submit. Try again.");
      setSubmitting(false);
      return;
    }
    try {
      localStorage.removeItem(draftKey);
    } catch {}
    setResult(await res.json());
    window.scrollTo({ top: 0 });
  }

  if (result)
    return (
      <div className="card space-y-3">
        <h2 className="text-xl font-semibold">Submitted</h2>
        <p className="text-lg">
          Your score: {result.score} / {result.maxScore}
        </p>
        {result.pending && <p className="text-sm text-slate-600">Your teacher still needs to mark some answers, so this score may go up.</p>}
        <p className="text-sm text-slate-600">
          Attempt {attempt} of {maxAttempts}.
        </p>
        <div className="flex flex-wrap gap-2">
          {result.attemptsLeft > 0 && (
            <button type="button" className="btn" onClick={() => router.refresh()}>
              Start attempt {attempt + 1}
            </button>
          )}
          <a href="/student" className="btn-secondary">
            Back to dashboard
          </a>
        </div>
      </div>
    );

  let n = 0;
  let lastSection = "";
  return (
    <div className="space-y-6">
      {questions.map((q) => {
        const section = sectionOf(q.type);
        const heading = section !== lastSection ? (section === "THEORY" ? "Part 1: Theory" : "Part 2: Programming") : null;
        lastSection = section;
        n++;
        return (
          <div key={q.id}>
            {heading && <h2 className="mb-3 mt-4 text-xl font-semibold text-ink">{heading}</h2>}
            <div className="card space-y-3">
              <div className="flex items-start justify-between gap-3">
                <p className="whitespace-pre-wrap font-medium">
                  {n}. {q.prompt}
                </p>
                <span className="shrink-0 text-sm text-slate-500">{q.points} pt</span>
              </div>

              {(q.type === "MCQ" || q.type === "FIND_ERROR" || q.type === "GUESS_OUTPUT") && (
                <>
                  {q.code && <pre className="overflow-x-auto rounded-md bg-slate-900 p-3 font-mono text-sm text-slate-100">{q.code}</pre>}
                  <div className="space-y-2">
                    {q.options.map((o) => (
                      <label key={o.i} className="flex cursor-pointer items-start gap-2 rounded-md border border-slate-200 p-2 hover:bg-accent-soft">
                        <input type="radio" name={q.id} className="mt-1" checked={answers[q.id] === o.i} onChange={() => set(q.id, o.i)} />
                        <span className={q.type === "GUESS_OUTPUT" ? "font-mono text-sm" : ""}>{o.text}</span>
                      </label>
                    ))}
                  </div>
                </>
              )}

              {q.type === "MATCHING" && (
                <div className="space-y-2">
                  {q.terms.map((t) => (
                    <div key={t} className="grid gap-2 sm:grid-cols-[1fr_2fr] sm:items-center">
                      <span className="font-medium">{t}</span>
                      <select className="input" value={answers[q.id]?.[t] ?? ""} onChange={(e) => set(q.id, { ...(answers[q.id] ?? {}), [t]: e.target.value })}>
                        <option value="">Choose a definition</option>
                        {q.definitions.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              {q.type === "ESSAY" && (
                <textarea className="input min-h-[120px]" placeholder="Write your answer here" value={answers[q.id] ?? ""} onChange={(e) => set(q.id, e.target.value)} />
              )}

              {q.type === "WRITE_CODE" && (
                <>
                  <p className="text-sm text-slate-500">
                    {q.language === "python" ? "Python" : "JavaScript"}. Use {q.language === "python" ? "print() and input()" : "console.log and prompt()"}.
                  </p>
                  <CodeRunPanel
                    language={q.language}
                    code={codeOf(q)}
                    onChange={(code) => set(q.id, { ...(answers[q.id] ?? {}), code })}
                    tests={q.tests}
                    allowCheck={kind === "PRACTICE"}
                  />
                </>
              )}
            </div>
          </div>
        );
      })}

      {error && <p className="rounded-md bg-red-50 p-3 text-red-700">{error}</p>}
      <button type="button" className="btn" disabled={submitting} onClick={submit}>
        {submitting ? "Submitting…" : "Submit answers"}
      </button>
    </div>
  );
}
