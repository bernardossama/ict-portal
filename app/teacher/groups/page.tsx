import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";
import { createGroup, deleteGroup } from "@/app/actions";
import ConfirmButton from "@/components/ConfirmButton";
import ShareCode from "@/components/ShareCode";
import { Empty, PageHeader } from "@/components/ui";
import { fmtPct, groupSummary } from "@/lib/stats";
import { loadTeacherData } from "@/lib/teacherData";
import { requireUser } from "@/lib/session";

export default async function GroupsPage() {
  const user = await requireUser("TEACHER");
  const d = await loadTeacherData(user.id);

  return (
    <div className="space-y-6">
      <PageHeader title="Groups" subtitle="Each group has its own join code, students, practice sets, exams and materials." />
      <form action={createGroup} className="card flex flex-col gap-2 sm:flex-row">
        <input name="name" className="input" placeholder="New group name, e.g. Grade 10 Python" required />
        <button className="btn shrink-0">Create group</button>
      </form>
      {d.groups.length === 0 && <Empty>No groups yet. Create one to get a join code for your students.</Empty>}
      <div className="grid gap-4 md:grid-cols-2">
        {d.groups.map((g) => {
          const s = groupSummary(d, g.id);
          return (
            <div key={g.id} className="card space-y-3">
              <Link href={`/teacher/groups/${g.id}`} className="block">
                <div className="text-lg font-semibold underline-offset-2 hover:underline">{g.name}</div>
                <div className="mt-1 text-sm text-slate-600">
                  {s.students} students · {s.practice.length} practice sets · {s.exams.length} exams · average {fmtPct(s.avgPct)}
                </div>
              </Link>
              <ShareCode code={g.code} groupName={g.name} />
              <div className="flex flex-wrap gap-2">
                <Link href={`/teacher/groups/${g.id}/edit`} className="btn-secondary gap-1 px-3 py-1.5">
                  <Pencil size={16} /> Edit name or members
                </Link>
                <ConfirmButton action={deleteGroup.bind(null, g.id)} message={`Delete "${g.name}"? Its students are removed from it and its practice sets, exams and results are deleted. Your Library is not affected.`} className="btn-secondary gap-1 px-3 py-1.5 text-red-700">
                  <Trash2 size={16} /> Delete
                </ConfirmButton>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
