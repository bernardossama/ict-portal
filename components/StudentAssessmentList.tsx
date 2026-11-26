import LocalTime from "@/components/LocalTime";
import { Empty } from "@/components/ui";
import type { SItem } from "@/lib/studentData";

function Card({ i }: { i: SItem }) {
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="font-medium">{i.title}</div>
        <div className="text-xs text-slate-500">{i.groupName}</div>
        <div className="mt-1 text-sm text-slate-600">
          {i.status === "upcoming" ? (
            <>Opens <LocalTime iso={i.releaseAt.toISOString()} /></>
          ) : (
            <>
              {i.best ? (
                <>Best score {i.best.score}/{i.best.maxScore}{i.best.pending && " (some answers still being marked)"}. </>
              ) : i.status === "finished" ? (
                <>Closed, not submitted. </>
              ) : null}
              {(i.maxAttempts > 1 || i.used > 0) && <>{i.used} of {i.maxAttempts} {i.maxAttempts === 1 ? "attempt" : "attempts"} used. </>}
              {i.deadlineAt > new Date() && <>Due <LocalTime iso={i.deadlineAt.toISOString()} /></>}
            </>
          )}
        </div>
      </div>
      {i.status !== "upcoming" && (i.status === "open" || i.used > 0) && (
        // A plain link on purpose: a full page load is what makes live code input work.
        <a href={`/student/assessments/${i.id}`} className={i.status === "open" ? "btn" : "btn-secondary"}>
          {i.status === "open" ? (i.used > 0 ? `Start attempt ${i.used + 1}` : "Start") : "View results"}
        </a>
      )}
    </div>
  );
}

export default function StudentAssessmentList({ items, noun }: { items: SItem[]; noun: string }) {
  const by = (s: SItem["status"]) => items.filter((i) => i.status === s);
  const open = by("open").sort((a, b) => +a.deadlineAt - +b.deadlineAt);
  const upcoming = by("upcoming").sort((a, b) => +a.releaseAt - +b.releaseAt);
  const finished = by("finished").sort((a, b) => +b.deadlineAt - +a.deadlineAt);
  if (items.length === 0) return <Empty>Your teacher hasn't added any {noun}s yet.</Empty>;
  return (
    <div className="space-y-6">
      {[
        ["Open now", open],
        ["Coming up", upcoming],
        ["Finished", finished],
      ].map(([title, list]) =>
        (list as SItem[]).length ? (
          <section key={title as string} className="space-y-2">
            <h2 className="text-lg font-semibold">{title as string}</h2>
            {(list as SItem[]).map((i) => <Card key={i.id} i={i} />)}
          </section>
        ) : null
      )}
    </div>
  );
}
