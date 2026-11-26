import { Empty, PageHeader } from "@/components/ui";
import LocalTime from "@/components/LocalTime";
import StudentFilters from "@/components/StudentFilters";
import { fmtPct, studentRows, type StudentRow } from "@/lib/stats";
import { loadTeacherData } from "@/lib/teacherData";
import { requireUser } from "@/lib/session";

const cmpNum = (a: number | null, b: number | null, dir: 1 | -1) => (a === null && b === null ? 0 : a === null ? 1 : b === null ? -1 : (a - b) * dir);
const display = (r: StudentRow) => (r.name ?? r.email ?? "").toLowerCase();

export default async function StudentsPage({ searchParams }: { searchParams: { q?: string; group?: string; status?: string; sort?: string } }) {
  const user = await requireUser("TEACHER");
  const d = await loadTeacherData(user.id);
  const q = (searchParams.q ?? "").trim();
  const group = searchParams.group ?? "";
  const status = searchParams.status ?? "";
  const sort = searchParams.sort ?? "name";

  let rows = studentRows(d);
  const total = rows.length;
  if (q) rows = rows.filter((r) => [r.name, r.email, r.username].some((v) => v?.toLowerCase().includes(q.toLowerCase())));
  if (group) rows = rows.filter((r) => r.groups.some((g) => g.id === group));
  if (status === "low") rows = rows.filter((r) => r.avgPct !== null && r.avgPct < 50);
  if (status === "none") rows = rows.filter((r) => r.completed === 0);
  if (status === "done") rows = rows.filter((r) => r.assigned > 0 && r.completed === r.assigned);

  rows.sort((a, b) => {
    switch (sort) {
      case "name-desc": return display(b).localeCompare(display(a));
      case "avg-desc": return cmpNum(a.avgPct, b.avgPct, -1);
      case "avg-asc": return cmpNum(a.avgPct, b.avgPct, 1);
      case "completed-desc": return b.completed - a.completed;
      case "active": return +(b.lastActive ?? 0) - +(a.lastActive ?? 0);
      case "joined": return +b.joinedAt - +a.joinedAt;
      default: return display(a).localeCompare(display(b));
    }
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Students" subtitle={`${rows.length}${rows.length !== total ? ` of ${total}` : ""} ${total === 1 ? "student" : "students"}`} />
      <StudentFilters groups={d.groups.map((g) => ({ id: g.id, name: g.name }))} q={q} group={group} status={status} sort={sort} />
      {total === 0 ? (
        <Empty>No students yet. They appear here when they join one of your groups with its code.</Empty>
      ) : rows.length === 0 ? (
        <Empty>No students match these filters.</Empty>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="p-3">Student</th>
                <th className="p-3">Groups</th>
                <th className="p-3">Completed</th>
                <th className="p-3">Average</th>
                <th className="p-3">Last active</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100">
                  <td className="p-3">
                    <div className="font-medium">{r.name ?? r.email}</div>
                    <div className="text-xs text-slate-500">{r.username ? `@${r.username} · ` : ""}{r.email}</div>
                  </td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-1">
                      {r.groups.map((g) => (
                        <span key={g.id} className="badge">{g.name}</span>
                      ))}
                    </div>
                  </td>
                  <td className="p-3">{r.completed} of {r.assigned}</td>
                  <td className="p-3 font-medium">{fmtPct(r.avgPct)}</td>
                  <td className="p-3">{r.lastActive ? <LocalTime iso={r.lastActive.toISOString()} /> : <span className="text-slate-400">Not yet</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
