import Link from "next/link";
import { notFound } from "next/navigation";
import { Trash2 } from "lucide-react";
import { addMembers, deleteGroup, removeMember, renameGroup } from "@/app/actions";
import ConfirmButton from "@/components/ConfirmButton";
import ShareCode from "@/components/ShareCode";
import { Empty, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { loadTeacherData } from "@/lib/teacherData";

export default async function EditGroup({ params }: { params: { id: string } }) {
  const user = await requireUser("TEACHER");
  const d = await loadTeacherData(user.id);
  const group = d.groups.find((g) => g.id === params.id);
  if (!group) notFound();

  const members = d.memberships.filter((m) => m.groupId === group.id).sort((a, b) => +a.joinedAt - +b.joinedAt);
  const inGroup = new Set(members.map((m) => m.userId));
  const others = new Map<string, (typeof d.memberships)[number]["user"]>();
  for (const m of d.memberships) if (!inGroup.has(m.userId)) others.set(m.userId, m.user);

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/teacher/groups/${group.id}`} className="text-sm text-accent underline">Back to {group.name}</Link>
        <div className="mt-1"><PageHeader title="Edit group" /></div>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Name</h2>
        <form action={renameGroup.bind(null, group.id)} className="card flex flex-col gap-2 sm:flex-row">
          <input name="name" defaultValue={group.name} className="input" required aria-label="Group name" />
          <button className="btn shrink-0">Save name</button>
        </form>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Invitation code</h2>
        <div className="card"><ShareCode code={group.code} groupName={group.name} /></div>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold">Members ({members.length})</h2>
        {members.length === 0 && <Empty>No students yet.</Empty>}
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.userId} className="card flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="truncate font-medium">{m.user.name ?? m.user.email}</div>
                <div className="truncate text-xs text-slate-500">{m.user.username ? `@${m.user.username} · ` : ""}{m.user.email}</div>
              </div>
              <ConfirmButton action={removeMember.bind(null, group.id, m.userId)} message={`Remove ${m.user.name ?? m.user.email} from this group? Their results for this group's work stay saved.`} className="btn-secondary px-3 py-1.5">
                Remove
              </ConfirmButton>
            </li>
          ))}
        </ul>

        <details className="card">
          <summary className="cursor-pointer font-medium">Add students from your other groups</summary>
          <div className="mt-3">
            {others.size === 0 ? (
              <p className="text-sm text-slate-600">All your students are already in this group. New students can join with the invitation code.</p>
            ) : (
              <form action={addMembers.bind(null, group.id)} className="space-y-3">
                <div className="max-h-52 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
                  {[...others.values()].map((u) => (
                    <label key={u.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" name="userIds" value={u.id} /> {u.name ?? u.email} <span className="text-slate-500">{u.email}</span>
                    </label>
                  ))}
                </div>
                <button className="btn">Add selected</button>
              </form>
            )}
          </div>
        </details>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-red-800">Delete group</h2>
        <div className="card flex flex-wrap items-center justify-between gap-3 border-red-200">
          <p className="max-w-xl text-sm text-slate-700">Removes the group, its students' membership, and the practice sets, exams and results inside it. Your Library and uploaded files are not deleted.</p>
          <ConfirmButton action={deleteGroup.bind(null, group.id)} message={`Delete "${group.name}" and all its practice sets, exams and results?`} className="btn-secondary gap-1 text-red-700">
            <Trash2 size={16} /> Delete group
          </ConfirmButton>
        </div>
      </section>
    </div>
  );
}
