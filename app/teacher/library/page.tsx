import Link from "next/link";
import { Trash2 } from "lucide-react";
import { deleteAssessment, deleteMaterial, setMaterialGroups } from "@/app/actions";
import AssignedGroups from "@/components/AssignedGroups";
import AssignForm from "@/components/AssignForm";
import ConfirmButton from "@/components/ConfirmButton";
import CreateAssessmentForm from "@/components/CreateAssessmentForm";
import UploadMaterial from "@/components/UploadMaterial";
import { Empty, PageHeader, Tabs } from "@/components/ui";
import { assignedGroupsForTemplate } from "@/lib/assessments";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

const TABS = [
  { key: "materials", label: "Materials" },
  { key: "practice", label: "Practice sets" },
  { key: "exams", label: "Exams" },
];

export default async function Library({ searchParams }: { searchParams: { tab?: string } }) {
  const user = await requireUser("TEACHER");
  const tab = TABS.some((t) => t.key === searchParams.tab) ? searchParams.tab! : "materials";
  const groups = await prisma.group.findMany({ where: { teacherId: user.id }, orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <div className="space-y-6">
      <PageHeader title="Library" subtitle="Your own collection. Build materials, practice sets and exams here, then share or assign them to groups whenever you like." />
      <Tabs base="/teacher/library" tabs={TABS} active={tab} />
      {tab === "materials" ? <MaterialsTab teacherId={user.id} groups={groups} /> : <AssessmentsTab teacherId={user.id} groups={groups} kind={tab === "exams" ? "TEST" : "PRACTICE"} />}
    </div>
  );
}

async function MaterialsTab({ teacherId, groups }: { teacherId: string; groups: { id: string; name: string }[] }) {
  const materials = await prisma.material.findMany({
    where: { ownerId: teacherId },
    include: { groups: { select: { groupId: true } } },
    orderBy: { createdAt: "desc" },
  });
  return (
    <div className="space-y-4">
      {materials.length === 0 && <Empty>No materials yet. Upload a file below.</Empty>}
      <ul className="space-y-2">
        {materials.map((m) => {
          const shared = new Set(m.groups.map((g) => g.groupId));
          return (
            <li key={m.id} className="card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <a href={m.url} target="_blank" className="font-medium text-accent underline">{m.title}</a>
                  <div className="text-sm text-slate-600">Shared with {shared.size} {shared.size === 1 ? "group" : "groups"}</div>
                </div>
                <ConfirmButton action={deleteMaterial.bind(null, m.id)} message={`Delete "${m.title}" for good? It disappears from every group.`} className="btn-secondary gap-1 px-3 py-1.5 text-red-700">
                  <Trash2 size={16} /> Delete
                </ConfirmButton>
              </div>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-accent-dark">Choose groups</summary>
                {groups.length === 0 ? (
                  <p className="mt-2 text-sm text-slate-600">Create a group first.</p>
                ) : (
                  <form action={setMaterialGroups.bind(null, m.id)} className="mt-2 space-y-2">
                    <div className="space-y-1">
                      {groups.map((g) => (
                        <label key={g.id} className="flex items-center gap-2 text-sm">
                          <input type="checkbox" name="groupIds" value={g.id} defaultChecked={shared.has(g.id)} /> {g.name}
                        </label>
                      ))}
                    </div>
                    <button className="btn-secondary px-3 py-1.5">Save</button>
                  </form>
                )}
              </details>
            </li>
          );
        })}
      </ul>
      <div className="card space-y-2">
        <h3 className="font-semibold">Upload a file</h3>
        <UploadMaterial />
      </div>
    </div>
  );
}

async function AssessmentsTab({ teacherId, groups, kind }: { teacherId: string; groups: { id: string; name: string }[]; kind: "PRACTICE" | "TEST" }) {
  const [items, groupCopies] = await Promise.all([
    prisma.assessment.findMany({
      where: { ownerId: teacherId, groupId: null, kind },
      include: { _count: { select: { questions: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.assessment.findMany({
      where: { ownerId: teacherId, groupId: { not: null }, kind },
      select: { id: true, groupId: true, templateId: true, kind: true, title: true },
    }),
  ]);
  const noun = kind === "TEST" ? "exam" : "practice set";
  return (
    <div className="space-y-4">
      {items.length === 0 && <Empty>No {noun}s in your library yet.</Empty>}
      <ul className="space-y-2">
        {items.map((a) => {
          const assigned = assignedGroupsForTemplate(a, groups, groupCopies);
          const assignedIds = new Set(assigned.map((g) => g.groupId));
          return (
            <li key={a.id} className="card space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <Link href={`/teacher/assessments/${a.id}`} className="font-medium underline">{a.title}</Link>
                  <div className="text-sm text-slate-600">
                    {a._count.questions} questions · Assigned to {assigned.length} {assigned.length === 1 ? "group" : "groups"}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Link href={`/teacher/assessments/${a.id}`} className="btn-secondary px-3 py-1.5">Edit questions</Link>
                  <ConfirmButton action={deleteAssessment.bind(null, a.id)} message={`Delete "${a.title}" from your library? Copies already assigned to groups are kept.`} className="btn-secondary gap-1 px-3 py-1.5 text-red-700">
                    <Trash2 size={16} /> Delete
                  </ConfirmButton>
                </div>
              </div>
              <details>
                <summary className="cursor-pointer text-sm font-medium text-accent-dark">Assign to groups</summary>
                <div className="mt-3 space-y-4">
                  <AssignedGroups title={a.title} assigned={assigned} />
                  {groups.length === 0 ? (
                    <p className="text-sm text-slate-600">Create a group first.</p>
                  ) : (
                    <AssignForm
                      fixedTemplateIds={[a.id]}
                      groups={groups.map((g) => ({ id: g.id, label: g.name, assigned: assignedIds.has(g.id) }))}
                      submitLabel="Assign"
                    />
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <CreateAssessmentForm kind={kind} />
    </div>
  );
}
