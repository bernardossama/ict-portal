import Link from "next/link";
import { notFound } from "next/navigation";
import AssessmentRunner from "@/components/AssessmentRunner";
import LocalTime from "@/components/LocalTime";
import { prisma } from "@/lib/prisma";
import { sectionOf, toClient, type QType } from "@/lib/questions";
import { requireUser } from "@/lib/session";
import { seededShuffle } from "@/lib/shuffle";

export default async function TakeAssessment({ params }: { params: { id: string } }) {
  const user = await requireUser("STUDENT");
  const a = await prisma.assessment.findUnique({
    where: { id: params.id },
    include: { questions: { orderBy: { position: "asc" } } },
  });
  if (!a || !a.groupId) notFound();
  const member = await prisma.membership.findUnique({ where: { userId_groupId: { userId: user.id, groupId: a.groupId } } });
  if (!member) notFound();

  const now = new Date();
  const header = (
    <>
      <Link href={a.kind === "TEST" ? "/student/exams" : "/student/practice"} className="text-sm text-accent underline">
        Back to {a.kind === "TEST" ? "exams" : "practice sets"}
      </Link>
      <h1 className="mt-1 text-2xl font-bold">{a.title}</h1>
    </>
  );

  if (a.releaseAt > now)
    return (
      <div className="space-y-3">
        {header}
        <p>
          This opens <LocalTime iso={a.releaseAt.toISOString()} />.
        </p>
      </div>
    );

  const subs = await prisma.submission.findMany({ where: { assessmentId: a.id, userId: user.id }, orderBy: { attempt: "asc" } });
  const used = subs.length;
  const left = a.maxAttempts - used;
  const closed = a.deadlineAt < now;
  const canStart = !closed && left > 0;
  const best = subs.reduce((m, s) => Math.max(m, s.score), 0);

  const history =
    used > 0 ? (
      <div className="card space-y-1">
        <p className="font-semibold">
          Your attempts ({used} of {a.maxAttempts} used){used > 1 && ` · best ${best}/${subs[0].maxScore}`}
        </p>
        <ul className="text-sm">
          {subs.map((s) => (
            <li key={s.id}>
              Attempt {s.attempt}: {s.score}/{s.maxScore}
              {s.pending && " (some answers still being marked)"}
            </li>
          ))}
        </ul>
      </div>
    ) : null;

  if (!canStart)
    return (
      <div className="space-y-3">
        {header}
        {history}
        <p className="text-slate-700">
          {closed ? (
            <>
              The deadline passed on <LocalTime iso={a.deadlineAt.toISOString()} />.
            </>
          ) : (
            "You have used all your attempts."
          )}
        </p>
      </div>
    );

  // Each attempt gets its own stable order: theory first, then programming,
  // shuffled inside each part with a seed built from student + assessment + attempt.
  const attempt = used + 1;
  const seed = `${user.id}:${a.id}:${attempt}`;
  const part = (s: "THEORY" | "PROGRAMMING") => seededShuffle(a.questions.filter((q) => sectionOf(q.type as QType) === s), seed + s);
  const questions = [...part("THEORY"), ...part("PROGRAMMING")].map((q) =>
    toClient({ id: q.id, type: q.type as QType, prompt: q.prompt, points: q.points, data: q.data }, seed)
  );

  return (
    <div className="space-y-4">
      {header}
      <p className="text-sm text-slate-600">
        Attempt {attempt} of {a.maxAttempts}. Due <LocalTime iso={a.deadlineAt.toISOString()} />. Your answers are saved on this device while you work. Submit when you're done.
      </p>
      {history}
      {questions.length === 0 ? (
        <p>No questions have been added yet.</p>
      ) : (
        <AssessmentRunner key={attempt} assessmentId={a.id} kind={a.kind} attempt={attempt} maxAttempts={a.maxAttempts} questions={questions} />
      )}
    </div>
  );
}
