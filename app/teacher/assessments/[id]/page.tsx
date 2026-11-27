import Link from "next/link";
import { notFound } from "next/navigation";
import { deleteAssessment, deleteQuestion, updateMaxAttempts } from "@/app/actions";
import AssignedGroups from "@/components/AssignedGroups";
import AssignForm from "@/components/AssignForm";
import ConfirmButton from "@/components/ConfirmButton";
import ImportCsv from "@/components/ImportCsv";
import LocalTime from "@/components/LocalTime";
import QuestionForm from "@/components/QuestionForm";
import { assignedGroupsForTemplate } from "@/lib/assessments";
import { prisma } from "@/lib/prisma";
import { LABELS, sectionOf, type QType } from "@/lib/questions";
import { requireUser } from "@/lib/session";

export default async function AssessmentAdmin({ params }: { params: { id: string } }) {
  const user = await requireUser("TEACHER");
  const a = await prisma.assessment.findFirst({
    where: { id: params.id, ownerId: user.id },
    include: {
      group: true,
      questions: { orderBy: { position: "asc" } },
      submissions: { include: { user: true }, orderBy: [{ submittedAt: "desc" }] },
    },
  });
  if (!a) notFound();
  const isLibrary = !a.group;
  const total = a.questions.reduce((s, q) => s + q.points, 0);
  const noun = a.kind === "TEST" ? "exam" : "practice set";
  const tab = a.kind === "TEST" ? "exams" : "practice";
  const [groups, groupCopies] = isLibrary
    ? await Promise.all([
        prisma.group.findMany({ where: { teacherId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
        prisma.assessment.findMany({
          where: { ownerId: user.id, groupId: { not: null }, kind: a.kind },
          select: { id: true, groupId: true, templateId: true, kind: true, title: true },
        }),
      ])
    : [[], []];
  const assigned = isLibrary ? assignedGroupsForTemplate(a, groups, groupCopies) : [];
  const assignedIds = new Set(assigned.map((g) => g.groupId));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          {a.group ? (
            <Link href={`/teacher/groups/${a.group.id}?tab=${tab}`} className="text-sm text-accent underline">{a.group.name}</Link>
          ) : (
            <Link href={`/teacher/library?tab=${tab}`} className="text-sm text-accent underline">Library</Link>
          )}
          <h1 className="mt-1 text-2xl font-bold">
            {a.title} <span className="badge align-middle">{a.kind === "TEST" ? "Exam" : "Practice set"}</span>
            {isLibrary && <span className="badge ml-2 align-middle">Library</span>}
          </h1>
          <p className="text-sm text-slate-600">
            {a.group && (
              <>
                Opens <LocalTime iso={a.releaseAt.toISOString()} />, due <LocalTime iso={a.deadlineAt.toISOString()} />.{" "}
              </>
            )}
            {a.questions.length} questions, {total} points. Each student sees the questions in their own random order.
          </p>
        </div>
        {a.group && (
          <ConfirmButton
            action={deleteAssessment.bind(null, a.id)}
            message={`Unassign "${a.title}" from "${a.group.name}"? Student submissions for this ${noun} in this group will also be deleted. Your library is not affected.`}
            className="btn-secondary px-3 py-1.5 text-red-700"
          >
            Unassign from group
          </ConfirmButton>
        )}
      </div>

      {a.group && (
        <form action={updateMaxAttempts.bind(null, a.id)} className="card flex flex-wrap items-end gap-3">
          <label className="text-sm">
            Attempts allowed per student
            <input name="maxAttempts" type="number" min={1} max={50} defaultValue={a.maxAttempts} className="input mt-1 w-28" />
          </label>
          <button className="btn-secondary">Save</button>
          <span className="text-sm text-slate-500">The best attempt counts. Every attempt gets a new random question order.</span>
        </form>
      )}

      {isLibrary && (
        <section className="card space-y-3">
          <h2 className="text-lg font-semibold">Assign to groups</h2>
          <p className="text-sm text-slate-600">Students only see this once it is assigned. Each group gets its own copy with its own dates, attempts and results, so later edits here don't change copies already assigned.</p>
          <AssignedGroups title={a.title} assigned={assigned} />
          {groups.length === 0 ? (
            <p className="text-sm">Create a group first.</p>
          ) : (
            <AssignForm
              fixedTemplateIds={[a.id]}
              groups={groups.map((g) => ({ id: g.id, label: g.name, assigned: assignedIds.has(g.id) }))}
              submitLabel="Assign"
            />
          )}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Questions</h2>
        {a.questions.length === 0 && <p className="text-slate-600">No questions yet. Add one below or import a CSV.</p>}
        <div className="space-y-2">
          {a.questions.map((q) => (
            <div key={q.id} className="card flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap gap-2">
                  <span className="badge">{sectionOf(q.type as QType) === "THEORY" ? "Theory" : "Programming"}</span>
                  <span className="badge">{LABELS[q.type as QType]}</span>
                  <span className="text-xs text-slate-500">{q.points} pt</span>
                </div>
                <p className="line-clamp-2 whitespace-pre-wrap text-sm">{q.prompt}</p>
              </div>
              <ConfirmButton action={deleteQuestion.bind(null, q.id)} message="Delete this question?" className="btn-secondary px-3 py-1 text-red-700">
                Delete
              </ConfirmButton>
            </div>
          ))}
        </div>
        <ImportCsv assessmentId={a.id} />
        <QuestionForm assessmentId={a.id} />
      </section>

      {a.group && (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">Submissions</h2>
          {a.submissions.length === 0 && <p className="text-slate-600">No submissions yet.</p>}
          <div className="space-y-2">
            {a.submissions.map((s) => (
              <Link key={s.id} href={`/teacher/submissions/${s.id}`} className="card flex items-center justify-between hover:border-accent">
                <span>
                  {s.user.name ?? s.user.email} <span className="text-sm text-slate-500">attempt {s.attempt}</span>
                </span>
                <span className="text-sm">
                  {s.score}/{s.maxScore} {s.pending && <span className="text-amber-700">(to mark)</span>}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <ConfirmButton
        action={deleteAssessment.bind(null, a.id)}
        message={`Delete this ${noun}${a.group ? " and all its submissions" : ""}?`}
        className="btn-secondary text-red-700"
      >
        Delete this {noun}{a.group ? " and its submissions" : ""}
      </ConfirmButton>
    </div>
  );
}
