import { prisma } from "@/lib/prisma";
import { mean, pct, type Kind } from "@/lib/stats";

export type SItem = {
  id: string;
  title: string;
  kind: Kind;
  groupName: string;
  releaseAt: Date;
  deadlineAt: Date;
  maxAttempts: number;
  used: number;
  left: number;
  best: { score: number; maxScore: number; pending: boolean } | null;
  status: "open" | "upcoming" | "finished";
};

export async function loadStudentData(userId: string) {
  const memberships = await prisma.membership.findMany({
    where: { userId },
    include: {
      group: {
        include: {
          assessments: true,
          materials: { include: { material: true }, orderBy: { assignedAt: "desc" } },
        },
      },
    },
  });
  const subs = await prisma.submission.findMany({ where: { userId }, orderBy: { submittedAt: "desc" } });
  return { memberships, subs };
}
export type SData = Awaited<ReturnType<typeof loadStudentData>>;

export function studentItems(data: SData, now = new Date()): SItem[] {
  const stats = new Map<string, { used: number; best: SData["subs"][number] }>();
  for (const s of data.subs) {
    const cur = stats.get(s.assessmentId);
    stats.set(s.assessmentId, { used: (cur?.used ?? 0) + 1, best: !cur || s.score > cur.best.score ? s : cur.best });
  }
  const items: SItem[] = [];
  for (const { group } of data.memberships) {
    for (const a of group.assessments) {
      const st = stats.get(a.id);
      const used = st?.used ?? 0;
      const left = a.maxAttempts - used;
      const upcoming = a.releaseAt > now;
      const closed = a.deadlineAt < now;
      items.push({
        id: a.id,
        title: a.title,
        kind: a.kind,
        groupName: group.name,
        releaseAt: a.releaseAt,
        deadlineAt: a.deadlineAt,
        maxAttempts: a.maxAttempts,
        used,
        left,
        best: st ? { score: st.best.score, maxScore: st.best.maxScore, pending: st.best.pending } : null,
        status: upcoming ? "upcoming" : !closed && left > 0 ? "open" : "finished",
      });
    }
  }
  return items;
}

export function studentSummary(items: SItem[]) {
  const released = items.filter((i) => i.status !== "upcoming");
  const of = (k: Kind) => {
    const list = released.filter((i) => i.kind === k);
    return { done: list.filter((i) => i.used > 0).length, total: list.length };
  };
  return {
    practice: of("PRACTICE"),
    exams: of("TEST"),
    avgPct: mean(released.filter((i) => i.best).map((i) => pct(i.best!.score, i.best!.maxScore))),
    open: items.filter((i) => i.status === "open").length,
  };
}
