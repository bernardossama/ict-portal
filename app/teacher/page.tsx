import Link from "next/link";
import { Empty, PageHeader, Progress, StatCard } from "@/components/ui";
import LocalTime from "@/components/LocalTime";
import { BINS, dashboard, fmtPct, kindLabel } from "@/lib/stats";
import { loadTeacherData } from "@/lib/teacherData";
import { requireUser } from "@/lib/session";

export default async function TeacherDashboard() {
  const user = await requireUser("TEACHER");
  const d = dashboard(await loadTeacherData(user.id));
  const maxBin = Math.max(1, ...d.distribution);
  const rows = [...d.assessments].sort((a, b) => +b.deadlineAt - +a.deadlineAt).slice(0, 8);

  return (
    <div className="space-y-8">
      <PageHeader title={`Welcome${user.name ? `, ${user.name.split(" ")[0]}` : ""}`} subtitle="How your students are doing across all groups." />

      {d.groups === 0 ? (
        <Empty>
          You have no groups yet. <Link href="/teacher/groups" className="text-accent underline">Create your first group</Link> to get a join code for your students.
        </Empty>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Students" value={d.students} />
            <StatCard label="Groups" value={d.groups} />
            <StatCard label="Practice sets" value={d.practiceSets} />
            <StatCard label="Exams" value={d.exams} />
            <StatCard label="Average practice score" value={fmtPct(d.avgPractice)} hint="Best attempts" />
            <StatCard label="Average exam score" value={fmtPct(d.avgExam)} hint="Best attempts" />
            <StatCard label="Completion rate" value={fmtPct(d.completionRate)} hint="Of work already open" />
            <StatCard label="Waiting to be marked" value={d.pendingToMark} />
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="card space-y-3">
              <h2 className="font-semibold">Average score by group</h2>
              {d.groupAverages.map((g) => (
                <div key={g.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <Link href={`/teacher/groups/${g.id}`} className="underline">{g.name}</Link>
                    <span className="text-slate-600">{fmtPct(g.avg)} · {g.students} students</span>
                  </div>
                  <Progress value={g.avg ?? 0} label={`${g.name} average`} />
                </div>
              ))}
            </div>

            <div className="card">
              <h2 className="font-semibold">Score distribution</h2>
              <p className="text-sm text-slate-600">Best result per student for each practice set and exam</p>
              <div className="mt-4 flex h-40 items-end gap-3" role="img" aria-label={`Score distribution: ${BINS.map((b, i) => `${b} ${d.distribution[i]}`).join(", ")}`}>
                {d.distribution.map((n, i) => (
                  <div key={BINS[i]} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-xs text-slate-600">{n}</span>
                    <div className="w-full rounded-t bg-accent" style={{ height: `${(n / maxBin) * 100}%`, minHeight: n ? 4 : 0 }} />
                  </div>
                ))}
              </div>
              <div className="mt-1 flex gap-3">
                {BINS.map((b) => (
                  <span key={b} className="flex-1 text-center text-xs text-slate-500">{b}</span>
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Practice sets and exams</h2>
            {rows.length === 0 ? (
              <Empty>Nothing assigned yet. Open a group to add a practice set or exam.</Empty>
            ) : (
              <div className="card overflow-x-auto p-0">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr>
                      <th className="p-3">Title</th>
                      <th className="p-3">Group</th>
                      <th className="p-3">Completed</th>
                      <th className="p-3">Average</th>
                      <th className="p-3">Deadline</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((a) => (
                      <tr key={a.id} className="border-t border-slate-100">
                        <td className="p-3">
                          <Link href={`/teacher/assessments/${a.id}`} className="font-medium underline">{a.title}</Link>
                          <div className="text-xs text-slate-500">{kindLabel(a.kind)}</div>
                        </td>
                        <td className="p-3">{a.groupName}</td>
                        <td className="min-w-[10rem] p-3">
                          <div className="mb-1 text-xs text-slate-600">{a.completed} of {a.members}</div>
                          <Progress value={a.members ? (a.completed / a.members) * 100 : 0} label={`${a.title} completion`} />
                        </td>
                        <td className="p-3">{fmtPct(a.avgPct)}</td>
                        <td className="p-3"><LocalTime iso={a.deadlineAt.toISOString()} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {d.pendingList.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xl font-semibold">Waiting to be marked</h2>
              <div className="space-y-2">
                {d.pendingList.map((p) => (
                  <Link key={p.id} href={`/teacher/submissions/${p.id}`} className="card flex items-center justify-between hover:border-accent">
                    <span>{p.student} <span className="text-sm text-slate-500">attempt {p.attempt}</span></span>
                    <span className="text-sm text-slate-600">{p.title}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
