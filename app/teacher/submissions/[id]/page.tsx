import Link from "next/link";
import { notFound } from "next/navigation";
import { gradeSubmission } from "@/app/actions";
import { prisma } from "@/lib/prisma";
import { LABELS, type QType } from "@/lib/questions";
import { requireUser } from "@/lib/session";

function Answer({ q, ans }: { q: { type: string; data: any }; ans: any }) {
  const d = q.data;
  switch (q.type as QType) {
    case "MCQ":
    case "FIND_ERROR":
    case "GUESS_OUTPUT":
      return (
        <div className="space-y-1 text-sm">
          {d.code && <pre className="overflow-x-auto rounded bg-slate-900 p-2 font-mono text-slate-100">{d.code}</pre>}
          <div>Student chose: {ans === undefined ? <em>no answer</em> : d.options[ans]}</div>
          <div className="text-slate-500">Correct: {d.options[d.correct]}</div>
        </div>
      );
    case "MATCHING":
      return (
        <ul className="space-y-1 text-sm">
          {d.pairs.map((p: any) => (
            <li key={p.term}>
              {p.term}: {ans?.[p.term] ?? <em>no answer</em>} {ans?.[p.term] === p.definition ? "✓" : `✗ (correct: ${p.definition})`}
            </li>
          ))}
        </ul>
      );
    case "ESSAY":
      return <p className="whitespace-pre-wrap rounded bg-slate-50 p-2 text-sm">{ans || <em>no answer</em>}</p>;
    case "WRITE_CODE":
      return (
        <div className="space-y-1 text-sm">
          <pre className="overflow-x-auto rounded bg-slate-900 p-2 font-mono text-slate-100">{ans?.code ?? "(no code)"}</pre>
          <div className="text-slate-500">
            Browser reported {ans?.passed ?? 0} of {d.tests.length} tests passed. Override the score below if needed.
          </div>
        </div>
      );
  }
}

export default async function Review({ params }: { params: { id: string } }) {
  const user = await requireUser("TEACHER");
  const s = await prisma.submission.findFirst({
    where: { id: params.id, assessment: { ownerId: user.id } },
    include: { user: true, assessment: { include: { questions: { orderBy: { position: "asc" } } } } },
  });
  if (!s) notFound();
  const answers = s.answers as Record<string, any>;
  const scores = s.scores as Record<string, number | null>;

  return (
    <div className="space-y-6">
      <div>
        <Link href={`/teacher/assessments/${s.assessmentId}`} className="text-sm text-accent underline">
          {s.assessment.title}
        </Link>
        <h1 className="mt-1 text-2xl font-bold">
          {s.user.name ?? s.user.email} <span className="text-base font-normal text-slate-500">attempt {s.attempt}</span>
        </h1>
        <p className="text-slate-600">
          {s.score}/{s.maxScore} {s.pending && "· some answers still need marking"}
        </p>
      </div>
      <form action={gradeSubmission.bind(null, s.id)} className="space-y-3">
        {s.assessment.questions.map((q, i) => (
          <div key={q.id} className="card space-y-2">
            <div className="flex justify-between gap-3">
              <p className="whitespace-pre-wrap font-medium">
                {i + 1}. {q.prompt} <span className="badge">{LABELS[q.type as QType]}</span>
              </p>
            </div>
            <Answer q={q} ans={answers[q.id]} />
            <label className="flex items-center gap-2 text-sm">
              Score
              <input name={`score_${q.id}`} type="number" step="0.5" min={0} max={q.points} defaultValue={scores[q.id] ?? ""} className="input w-24" />
              out of {q.points}
            </label>
          </div>
        ))}
        <button className="btn">Save marks</button>
      </form>
    </div>
  );
}
