import { prisma } from "@/lib/prisma";
import type { TData } from "@/lib/stats";

// One round of queries that every teacher analytics page builds on.
export async function loadTeacherData(teacherId: string): Promise<TData> {
  const [groups, memberships, assessments, subs] = await Promise.all([
    prisma.group.findMany({ where: { teacherId }, orderBy: { createdAt: "desc" } }),
    prisma.membership.findMany({
      where: { group: { teacherId } },
      include: { user: { select: { id: true, name: true, email: true, username: true } } },
    }),
    prisma.assessment.findMany({
      where: { ownerId: teacherId, groupId: { not: null } },
      include: { _count: { select: { questions: true } } },
    }),
    prisma.submission.findMany({
      where: { assessment: { ownerId: teacherId, groupId: { not: null } } },
      select: { id: true, userId: true, assessmentId: true, attempt: true, score: true, maxScore: true, pending: true, submittedAt: true },
    }),
  ]);
  return { groups, memberships, assessments, subs };
}
