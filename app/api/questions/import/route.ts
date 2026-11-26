import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { parseRow } from "@/lib/questions";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return Response.json({ error: "Not signed in" }, { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "TEACHER") return Response.json({ error: "Teachers only" }, { status: 403 });

  const { assessmentId, rows } = await req.json();
  if (!Array.isArray(rows) || rows.length === 0) return Response.json({ error: "The file has no rows" }, { status: 400 });
  if (rows.length > 500) return Response.json({ error: "Import at most 500 rows at a time" }, { status: 400 });

  const a = await prisma.assessment.findFirst({ where: { id: assessmentId, ownerId: user.id } });
  if (!a) return Response.json({ error: "Assessment not found" }, { status: 404 });

  const errors: { row: number; message: string }[] = [];
  const parsed: NonNullable<ReturnType<typeof parseRow>> extends infer T ? Exclude<T, string>[] : never = [];
  rows.forEach((r: Record<string, string>, i: number) => {
    const p = parseRow(r);
    if (typeof p === "string") errors.push({ row: i + 2, message: p });
    else parsed.push(p);
  });
  if (errors.length) return Response.json({ errors, error: "Nothing was imported. Fix the rows below and upload again." }, { status: 400 });

  const last = await prisma.question.aggregate({ where: { assessmentId }, _max: { position: true } });
  let pos = (last._max.position ?? -1) + 1;
  await prisma.question.createMany({
    data: parsed.map((p) => ({ assessmentId, type: p.type, prompt: p.prompt, points: p.points, data: p.data, position: pos++ })),
  });
  return Response.json({ imported: parsed.length });
}
