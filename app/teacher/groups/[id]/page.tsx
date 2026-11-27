import Link from "next/link";
import { notFound } from "next/navigation";
import { Pencil } from "lucide-react";
import { linkMaterials, unassignAssessment, unlinkMaterial } from "@/app/actions";
import AssignForm from "@/components/AssignForm";
import ConfirmButton from "@/components/ConfirmButton";
import CreateAssessmentForm from "@/components/CreateAssessmentForm";
import LocalTime from "@/components/LocalTime";
import ShareCode from "@/components/ShareCode";
import UploadMaterial from "@/components/UploadMaterial";
import { Empty, PageHeader, Progress, StatCard, Tabs } from "@/components/ui";
import { isAssignedCopy } from "@/lib/assessments";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { assessmentStats, bestMap, fmtPct, groupSummary, type AStat } from "@/lib/stats";
import { loadTeacherData } from "@/lib/teacherData";

const TABS = [
  { key: "practice", label: "Practice sets" },
  { key: "exams", label: "Exams" },
  { key: "materials", label: "Materials" },
  { key: "students", label: "Students" },
];

function AssessmentCard({ a }: { a: AStat }) {
  const noun = a.kind === "TEST" ? "exam" : "practice set";
  return (
    <div className="card space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href={`/teacher/assessments/${a.id}`} className="text-lg font-semibold underline-offset-2 hover:underline">{a.title}</Link>
          <p className="text-sm text-slate-600">
            {a.completed} of {a.members} students completed · Average {fmtPct(a.avgPct)}
            {a.pending > 0 && <span className="ml-2 text-amber-700">{a.pending} to mark</span>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/teacher/assessments/${a.id}`} className="btn-secondary px-3 py-1.5">Open</Link>
          <ConfirmButton
            action={unassignAssessment.bind(null, a.id)}
            message={`Unassign "${a.title}" from this group? Any student submissions for this ${noun} in this group will be deleted. Your library is not affected.`}
            className="btn-secondary px-3 py-1.5 text-red-700"
          >
            Unassign
          </ConfirmButton>
        </div>
      </div>
      <Progress value={a.members ? (a.completed / a.members) * 100 : 0} label={`${a.title} completion`} />
      <p className="text-xs text-slate-500">
        {a.questionCount} questions · opens <LocalTime iso={a.releaseAt.toISOString()} /> · due <LocalTime iso={a.deadlineAt.toISOString()} /> · {a.maxAttempts} {a.maxAttempts === 1 ? "attempt" : "attempts"}
      </p>
    </div>
  );
}

export default async function GroupPage({ params, searchParams }: { params: { id: string }; searchParams: { tab?: string } }) {
  const user = await requireUser("TEACHER");
  const d = await loadTeacherData(user.id);
  const group = d.groups.find((g) => g.id === params.id);
  if (!group) notFound();
  const tab = TABS.some((t) => t.key === searchParams.tab) ? searchParams.tab! : "practice";
  const base = `/teacher/groups/${group.id}`;
  const sum = groupSummary(d, group.id);

  return (
    <div className="space-y-6">
      <div>
        <Link href="/teacher/groups" className="text-sm text-accent underline">All groups</Link>
        <div className="mt-1">
          <PageHeader
            title={group.name}
            subtitle={`${sum.students} students`}
            actions={
              <Link href={`${base}/edit`} className="btn-secondary gap-1 px-3 py-1.5">
                <Pencil size={16} /> Edit
              </Link>
            }
          />
        </div>
        <div className="mt-3"><ShareCode code={group.code} groupName={group.name} /></div>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <StatCard label="Students" value={sum.students} />
        <StatCard label="Average score" value={fmtPct(sum.avgPct)} />
        <StatCard label="Completion" value={fmtPct(sum.completionRate)} hint="Of work already open" />
      </div>

      <Tabs base={base} tabs={TABS} active={tab} />

      {(tab === "practice" || tab === "exams") && <AssessmentTab d={d} groupId={group.id} kind={tab === "exams" ? "TEST" : "PRACTICE"} list={tab === "exams" ? sum.exams : sum.practice} />}
      {tab === "materials" && <MaterialsTab groupId={group.id} teacherId={user.id} />}
      {tab === "students" && <StudentsTab d={d} groupId={group.id} />}
    </div>
  );
}

function AssessmentTab({ d, groupId, kind, list }: { d: Awaited<ReturnType<typeof loadTeacherData>>; groupId: string; kind: "PRACTICE" | "TEST"; list: AStat[] }) {
  const noun = kind === "TEST" ? "exam" : "practice set";
  return (
    <div className="space-y-4">
      {list.length === 0 && <Empty>No {noun}s in this group yet.</Empty>}
      {[...list].sort((a, b) => +a.releaseAt - +b.releaseAt).map((a) => <AssessmentCard key={a.id} a={a} />)}
      <LibraryAdd groupId={groupId} kind={kind} noun={noun} />
    </div>
  );
}

// "Create new" and "Add from library" panels (async because the library list comes from the database).
async function LibraryAdd({ groupId, kind, noun }: { groupId: string; kind: "PRACTICE" | "TEST"; noun: string }) {
  const user = await requireUser("TEACHER");
  const [lib, existing] = await Promise.all([
    prisma.assessment.findMany({
      where: { ownerId: user.id, groupId: null, kind },
      include: { _count: { select: { questions: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.assessment.findMany({
      where: { ownerId: user.id, groupId, kind },
      select: { templateId: true, kind: true, title: true },
    }),
  ]);
  return (
    <div className="space-y-3">
      <details className="card">
        <summary className="cursor-pointer font-medium">Create a new {noun}</summary>
        <div className="mt-3"><CreateAssessmentForm groupId={groupId} kind={kind} /></div>
      </details>
      <details className="card">
        <summary className="cursor-pointer font-medium">Add a {noun} from your library</summary>
        <div className="mt-3">
          {lib.length === 0 ? (
            <p className="text-sm text-slate-600">
              Your library has no {noun}s yet. <Link href={`/teacher/library?tab=${kind === "TEST" ? "exams" : "practice"}`} className="text-accent underline">Add some in the Library</Link>.
            </p>
          ) : (
            <AssignForm
              templates={lib.map((t) => ({
                id: t.id,
                label: `${t.title} (${t._count.questions} questions)`,
                assigned: existing.some((e) => isAssignedCopy(e, t)),
              }))}
              fixedGroupIds={[groupId]}
              submitLabel="Add to group"
            />
          )}
        </div>
      </details>
    </div>
  );
}

async function MaterialsTab({ groupId, teacherId }: { groupId: string; teacherId: string }) {
  const [linked, available] = await Promise.all([
    prisma.materialGroup.findMany({ where: { groupId }, include: { material: true }, orderBy: { assignedAt: "desc" } }),
    prisma.material.findMany({ where: { ownerId: teacherId, groups: { none: { groupId } } }, orderBy: { createdAt: "desc" } }),
  ]);
  return (
    <div className="space-y-4">
      {linked.length === 0 && <Empty>No materials shared with this group yet.</Empty>}
      <ul className="space-y-2">
        {linked.map(({ material: m }) => (
          <li key={m.id} className="card flex items-center justify-between gap-3">
            <a href={m.url} target="_blank" className="min-w-0 truncate text-accent underline">{m.title}</a>
            <ConfirmButton action={unlinkMaterial.bind(null, groupId, m.id)} message={`Stop sharing "${m.title}" with this group? It stays in your library.`} className="btn-secondary px-3 py-1.5">
              Remove
            </ConfirmButton>
          </li>
        ))}
      </ul>

      <details className="card">
        <summary className="cursor-pointer font-medium">Upload a new file</summary>
        <div className="mt-3"><UploadMaterial groupId={groupId} /></div>
      </details>
      <details className="card">
        <summary className="cursor-pointer font-medium">Add from your library</summary>
        <div className="mt-3">
          {available.length === 0 ? (
            <p className="text-sm text-slate-600">Everything in your library is already shared with this group.</p>
          ) : (
            <form action={linkMaterials.bind(null, groupId)} className="space-y-3">
              <div className="max-h-52 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
                {available.map((m) => (
                  <label key={m.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" name="materialIds" value={m.id} /> {m.title}
                  </label>
                ))}
              </div>
              <button className="btn">Add selected</button>
            </form>
          )}
        </div>
      </details>
    </div>
  );
}

function StudentsTab({ d, groupId }: { d: Awaited<ReturnType<typeof loadTeacherData>>; groupId: string }) {
  const members = d.memberships.filter((m) => m.groupId === groupId).sort((a, b) => +a.joinedAt - +b.joinedAt);
  const stats = assessmentStats(d, groupId).sort((a, b) => +a.releaseAt - +b.releaseAt);
  const best = bestMap(d);
  if (members.length === 0) return <Empty>No students yet. Share the join code above.</Empty>;
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="bg-slate-50">
          <tr>
            <th className="p-3">Student</th>
            {stats.map((a) => (
              <th key={a.id} className="p-3">
                <Link href={`/teacher/assessments/${a.id}`} className="underline">{a.title}</Link>
                <div className="text-xs font-normal text-slate-500">{a.kind === "TEST" ? "Exam" : "Practice"}</div>
              </th>
            ))}
            <th className="p-3">Overall</th>
          </tr>
        </thead>
        <tbody>
          {members.map((m) => {
            const mine = stats.map((a) => best.get(`${a.id}:${m.userId}`));
            const got = mine.reduce((s, b) => s + (b?.score ?? 0), 0);
            const max = mine.reduce((s, b) => s + (b?.maxScore ?? 0), 0);
            return (
              <tr key={m.userId} className="border-t border-slate-100">
                <td className="p-3">
                  <div className="font-medium">{m.user.name ?? m.user.email}</div>
                  <div className="text-xs text-slate-500">{m.user.username ? `@${m.user.username} · ` : ""}{m.user.email}</div>
                </td>
                {mine.map((b, i) => (
                  <td key={stats[i].id} className="p-3">
                    {b ? (
                      <Link href={`/teacher/submissions/${b.subId}`} className="underline">
                        {b.score}/{b.maxScore}
                        {b.pending && <span className="ml-1 text-amber-700">(to mark)</span>}
                        {b.count > 1 && <span className="ml-1 text-xs text-slate-500">best of {b.count}</span>}
                      </Link>
                    ) : (
                      <span className="text-slate-400">Not submitted</span>
                    )}
                  </td>
                ))}
                <td className="p-3 font-medium">{max ? `${Math.round((got / max) * 100)}%` : "-"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
