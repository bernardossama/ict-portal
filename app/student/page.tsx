import Link from "next/link";
import LocalTime from "@/components/LocalTime";
import { Empty, PageHeader, StatCard } from "@/components/ui";
import { fmtPct, pct } from "@/lib/stats";
import { loadStudentData, studentItems, studentSummary } from "@/lib/studentData";
import { requireUser } from "@/lib/session";

export default async function StudentDashboard() {
  const user = await requireUser("STUDENT");
  const data = await loadStudentData(user.id);
  const items = studentItems(data);
  const sum = studentSummary(items);
  const due = items.filter((i) => i.status === "open").sort((a, b) => +a.deadlineAt - +b.deadlineAt).slice(0, 5);
  const title = new Map(items.map((i) => [i.id, i.title]));
  const recent = data.subs.filter((s) => title.has(s.assessmentId)).slice(0, 5);

  return (
    <div className="space-y-8">
      <PageHeader title={`Hi${user.name ? `, ${user.name.split(" ")[0]}` : ""}`} subtitle="Here's where you stand." />

      {data.memberships.length === 0 ? (
        <Empty>
          You're not in a group yet. <Link href="/student/settings" className="text-accent underline">Enter a group code</Link> from your teacher.
        </Empty>
      ) : (
        <>
          <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard label="Practice sets done" value={`${sum.practice.done} of ${sum.practice.total}`} />
            <StatCard label="Exams done" value={`${sum.exams.done} of ${sum.exams.total}`} />
            <StatCard label="Average score" value={fmtPct(sum.avgPct)} hint="Best attempts" />
            <StatCard label="Open now" value={sum.open} />
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Due soon</h2>
            {due.length === 0 ? (
              <Empty>Nothing is waiting for you. Nice work.</Empty>
            ) : (
              <div className="space-y-2">
                {due.map((i) => (
                  <div key={i.id} className="card flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="font-medium">{i.title} <span className="badge">{i.kind === "TEST" ? "Exam" : "Practice"}</span></div>
                      <div className="text-sm text-slate-600">{i.groupName} · due <LocalTime iso={i.deadlineAt.toISOString()} /></div>
                    </div>
                    {/* Plain link: full page load enables live code input */}
                    <a href={`/student/assessments/${i.id}`} className="btn">{i.used > 0 ? `Start attempt ${i.used + 1}` : "Start"}</a>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-xl font-semibold">Recent results</h2>
            {recent.length === 0 ? (
              <Empty>Your results will show up here after your first submission.</Empty>
            ) : (
              <div className="space-y-2">
                {recent.map((s) => (
                  <a key={s.id} href={`/student/assessments/${s.assessmentId}`} className="card flex items-center justify-between hover:border-accent">
                    <span>{title.get(s.assessmentId)} <span className="text-sm text-slate-500">attempt {s.attempt}</span></span>
                    <span className="text-sm font-medium">{s.score}/{s.maxScore} · {Math.round(pct(s.score, s.maxScore))}%</span>
                  </a>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
