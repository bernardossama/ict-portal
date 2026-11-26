import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { grade, type QType } from "@/lib/questions";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Not signed in", { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "STUDENT") return new Response("Students only", { status: 403 });

  const a = await prisma.assessment.findUnique({ where: { id: params.id }, include: { questions: true } });
  if (!a || !a.groupId) return new Response("Not found", { status: 404 });
  const member = await prisma.membership.findUnique({ where: { userId_groupId: { userId: user.id, groupId: a.groupId } } });
  if (!member) return new Response("You are not in this group", { status: 403 });

  // Release date and deadline are enforced here, on the server.
  const now = new Date();
  if (now < a.releaseAt) return new Response("This hasn't opened yet", { status: 403 });
  if (now > a.deadlineAt) return new Response("The deadline has passed", { status: 403 });

  const used = await prisma.submission.count({ where: { assessmentId: a.id, userId: user.id } });
  if (used >= a.maxAttempts) return new Response("You have no attempts left", { status: 409 });

  const { answers } = await req.json();
  const scores: Record<string, number | null> = {};
  let total = 0;
  let max = 0;
  let pending = false;
  for (const q of a.questions) {
    max += q.points;
    const s = grade({ type: q.type as QType, points: q.points, data: q.data }, answers?.[q.id]);
    scores[q.id] = s;
    if (s === null) pending = true;
    else total += s;
  }

  try {
    await prisma.submission.create({
      data: { assessmentId: a.id, userId: user.id, attempt: used + 1, answers: answers ?? {}, scores, score: total, maxScore: max, pending },
    });
  } catch {
    return new Response("That attempt was already submitted", { status: 409 });
  }
  return Response.json({ score: total, maxScore: max, pending, attemptsLeft: a.maxAttempts - (used + 1) });
}
