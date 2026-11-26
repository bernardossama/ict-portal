// Pure analytics helpers (no database access), so they are easy to test.
export type Kind = "PRACTICE" | "TEST";

export type TData = {
  groups: { id: string; name: string; code: string; createdAt: Date }[];
  memberships: {
    groupId: string;
    userId: string;
    joinedAt: Date;
    user: { id: string; name: string | null; email: string | null; username: string | null };
  }[];
  assessments: {
    id: string;
    groupId: string | null;
    kind: Kind;
    title: string;
    releaseAt: Date;
    deadlineAt: Date;
    maxAttempts: number;
    _count: { questions: number };
  }[];
  subs: { id: string; userId: string; assessmentId: string; attempt: number; score: number; maxScore: number; pending: boolean; submittedAt: Date }[];
};

export const pct = (score: number, max: number) => (max > 0 ? (score / max) * 100 : 0);
export const fmtPct = (n: number | null | undefined) => (n === null || n === undefined ? "-" : `${Math.round(n)}%`);
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const kindLabel = (k: Kind) => (k === "TEST" ? "Exam" : "Practice set");

export type Best = { subId: string; assessmentId: string; userId: string; score: number; maxScore: number; pct: number; pending: boolean; count: number };

// Each student's best attempt per assessment. Only current members of the group count.
export function bestMap(d: TData) {
  const members = new Set(d.memberships.map((m) => `${m.groupId}:${m.userId}`));
  const byId = new Map(d.assessments.map((a) => [a.id, a]));
  const best = new Map<string, Best>();
  for (const s of d.subs) {
    const a = byId.get(s.assessmentId);
    if (!a || !a.groupId || !members.has(`${a.groupId}:${s.userId}`)) continue;
    const key = `${s.assessmentId}:${s.userId}`;
    const p = pct(s.score, s.maxScore);
    const cur = best.get(key);
    const count = (cur?.count ?? 0) + 1;
    if (!cur || p > cur.pct) best.set(key, { subId: s.id, assessmentId: s.assessmentId, userId: s.userId, score: s.score, maxScore: s.maxScore, pct: p, pending: s.pending, count });
    else cur.count = count;
  }
  return best;
}

export type AStat = {
  id: string;
  title: string;
  kind: Kind;
  groupId: string;
  groupName: string;
  members: number;
  completed: number;
  avgPct: number | null;
  pending: number;
  releaseAt: Date;
  deadlineAt: Date;
  maxAttempts: number;
  questionCount: number;
};

export function assessmentStats(d: TData, groupId?: string): AStat[] {
  const best = bestMap(d);
  const entries = new Map<string, Best[]>();
  for (const b of best.values()) entries.set(b.assessmentId, [...(entries.get(b.assessmentId) ?? []), b]);
  const memberCount = new Map<string, number>();
  for (const m of d.memberships) memberCount.set(m.groupId, (memberCount.get(m.groupId) ?? 0) + 1);
  const gName = new Map(d.groups.map((g) => [g.id, g.name]));

  return d.assessments
    .filter((a) => a.groupId && (!groupId || a.groupId === groupId))
    .map((a) => {
      const es = entries.get(a.id) ?? [];
      return {
        id: a.id,
        title: a.title,
        kind: a.kind,
        groupId: a.groupId!,
        groupName: gName.get(a.groupId!) ?? "",
        members: memberCount.get(a.groupId!) ?? 0,
        completed: es.length,
        avgPct: mean(es.map((e) => e.pct)),
        pending: es.filter((e) => e.pending).length,
        releaseAt: a.releaseAt,
        deadlineAt: a.deadlineAt,
        maxAttempts: a.maxAttempts,
        questionCount: a._count.questions,
      };
    });
}

export type StudentRow = {
  id: string;
  name: string | null;
  email: string | null;
  username: string | null;
  groups: { id: string; name: string }[];
  assigned: number;
  completed: number;
  avgPct: number | null;
  lastActive: Date | null;
  joinedAt: Date;
};

export function studentRows(d: TData, now = new Date()): StudentRow[] {
  const best = bestMap(d);
  const gName = new Map(d.groups.map((g) => [g.id, g.name]));
  const lastAt = new Map<string, Date>();
  for (const s of d.subs) {
    const cur = lastAt.get(s.userId);
    if (!cur || s.submittedAt > cur) lastAt.set(s.userId, s.submittedAt);
  }
  const users = new Map<string, { user: TData["memberships"][number]["user"]; groups: { id: string; name: string }[]; joinedAt: Date }>();
  for (const m of d.memberships) {
    const cur = users.get(m.userId) ?? { user: m.user, groups: [], joinedAt: m.joinedAt };
    cur.groups.push({ id: m.groupId, name: gName.get(m.groupId) ?? "" });
    if (m.joinedAt < cur.joinedAt) cur.joinedAt = m.joinedAt;
    users.set(m.userId, cur);
  }
  return [...users.values()].map(({ user, groups, joinedAt }) => {
    const gIds = new Set(groups.map((g) => g.id));
    const assignedIds = d.assessments.filter((a) => a.groupId && gIds.has(a.groupId) && a.releaseAt <= now).map((a) => a.id);
    const pcts: number[] = [];
    for (const id of assignedIds) {
      const b = best.get(`${id}:${user.id}`);
      if (b) pcts.push(b.pct);
    }
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      username: user.username,
      groups,
      assigned: assignedIds.length,
      completed: pcts.length,
      avgPct: mean(pcts),
      lastActive: lastAt.get(user.id) ?? null,
      joinedAt,
    };
  });
}

export function groupSummary(d: TData, groupId: string, now = new Date()) {
  const stats = assessmentStats(d, groupId);
  const members = d.memberships.filter((m) => m.groupId === groupId);
  const released = stats.filter((a) => a.releaseAt <= now);
  const expected = released.reduce((s, a) => s + a.members, 0);
  const done = released.reduce((s, a) => s + a.completed, 0);
  const best = bestMap(d);
  const pcts = [...best.values()].filter((b) => stats.some((a) => a.id === b.assessmentId)).map((b) => b.pct);
  return {
    students: members.length,
    avgPct: mean(pcts),
    completionRate: expected ? (done / expected) * 100 : null,
    practice: stats.filter((a) => a.kind === "PRACTICE"),
    exams: stats.filter((a) => a.kind === "TEST"),
  };
}

export const BINS = ["0-19%", "20-39%", "40-59%", "60-79%", "80-100%"];

export function dashboard(d: TData, now = new Date()) {
  const best = bestMap(d);
  const kindOf = new Map(d.assessments.map((a) => [a.id, a.kind]));
  const groupOf = new Map(d.assessments.map((a) => [a.id, a.groupId]));
  const all = [...best.values()];
  const practice = all.filter((b) => kindOf.get(b.assessmentId) === "PRACTICE").map((b) => b.pct);
  const exams = all.filter((b) => kindOf.get(b.assessmentId) === "TEST").map((b) => b.pct);

  const stats = assessmentStats(d);
  const released = stats.filter((a) => a.releaseAt <= now);
  const expected = released.reduce((s, a) => s + a.members, 0);
  const done = released.reduce((s, a) => s + a.completed, 0);

  const students = new Set(d.memberships.map((m) => m.userId));
  const memberCount = new Map<string, number>();
  for (const m of d.memberships) memberCount.set(m.groupId, (memberCount.get(m.groupId) ?? 0) + 1);
  const groupAverages = d.groups.map((g) => ({
    id: g.id,
    name: g.name,
    students: memberCount.get(g.id) ?? 0,
    avg: mean(all.filter((b) => groupOf.get(b.assessmentId) === g.id).map((b) => b.pct)),
  }));

  const distribution = [0, 0, 0, 0, 0];
  for (const b of all) distribution[Math.min(4, Math.floor(b.pct / 20))]++;

  const members = new Set(d.memberships.map((m) => `${m.groupId}:${m.userId}`));
  const userName = new Map(d.memberships.map((m) => [m.userId, m.user.name ?? m.user.email ?? "Student"]));
  const title = new Map(d.assessments.map((a) => [a.id, a.title]));
  const pendingAll = d.subs
    .filter((s) => s.pending && members.has(`${groupOf.get(s.assessmentId)}:${s.userId}`))
    .sort((a, b) => +b.submittedAt - +a.submittedAt);

  return {
    students: students.size,
    groups: d.groups.length,
    practiceSets: d.assessments.filter((a) => a.kind === "PRACTICE" && a.groupId).length,
    exams: d.assessments.filter((a) => a.kind === "TEST" && a.groupId).length,
    avgPractice: mean(practice),
    avgExam: mean(exams),
    completionRate: expected ? (done / expected) * 100 : null,
    pendingToMark: pendingAll.length,
    pendingList: pendingAll.slice(0, 5).map((s) => ({ id: s.id, student: userName.get(s.userId) ?? "Student", title: title.get(s.assessmentId) ?? "", attempt: s.attempt })),
    groupAverages,
    distribution,
    assessments: stats,
  };
}
