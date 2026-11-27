"use server";
import { randomInt } from "crypto";
import { del } from "@vercel/blob";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAssignedCopy } from "@/lib/assessments";
import { requireUser } from "@/lib/session";

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const makeCode = () => Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
const refresh = () => revalidatePath("/", "layout");
const clampAttempts = (v: FormDataEntryValue | null) => Math.max(1, Math.min(50, parseInt(String(v ?? "1"), 10) || 1));

// ---------------- onboarding, profile, joining ----------------
export async function completeOnboarding(fd: FormData) {
  const user = await requireUser();
  if (user.role) redirect("/");

  if (fd.get("teacher") === "on") {
    const expected = process.env.TEACHER_ACCESS_CODE;
    if (!expected || fd.get("teacherCode") !== expected) redirect("/onboarding?error=teacher");
    await prisma.user.update({ where: { id: user.id }, data: { role: "TEACHER" } });
    redirect("/teacher");
  }

  const code = String(fd.get("groupCode") ?? "").trim().toUpperCase();
  const group = await prisma.group.findUnique({ where: { code } });
  if (!group) redirect("/onboarding?error=group");
  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { role: "STUDENT" } }),
    prisma.membership.create({ data: { userId: user.id, groupId: group.id } }),
  ]);
  redirect("/student");
}

export async function joinGroup(fd: FormData) {
  const user = await requireUser("STUDENT");
  const code = String(fd.get("groupCode") ?? "").trim().toUpperCase();
  const group = await prisma.group.findUnique({ where: { code } });
  if (!group) redirect("/student/settings?error=group");
  await prisma.membership.upsert({
    where: { userId_groupId: { userId: user.id, groupId: group.id } },
    update: {},
    create: { userId: user.id, groupId: group.id },
  });
  refresh();
  redirect("/student/settings?joined=1");
}

export async function updateProfile(fd: FormData): Promise<{ ok?: boolean; error?: string }> {
  const user = await requireUser();
  const name = String(fd.get("name") ?? "").trim().slice(0, 60);
  const raw = String(fd.get("username") ?? "").trim().toLowerCase();
  if (!name) return { error: "Name can't be empty" };
  let username: string | null = null;
  if (raw) {
    if (!/^[a-z0-9_]{3,20}$/.test(raw)) return { error: "Username must be 3 to 20 letters, numbers or underscores" };
    username = raw;
  }
  try {
    await prisma.user.update({ where: { id: user.id }, data: { name, username } });
  } catch (e: any) {
    if (e?.code === "P2002") return { error: "That username is already taken" };
    throw e;
  }
  refresh();
  return { ok: true };
}

// ---------------- groups ----------------
export async function createGroup(fd: FormData) {
  const user = await requireUser("TEACHER");
  const name = String(fd.get("name") ?? "").trim();
  if (!name) return;
  for (let i = 0; i < 5; i++) {
    try {
      const g = await prisma.group.create({ data: { name, code: makeCode(), teacherId: user.id } });
      refresh();
      redirect(`/teacher/groups/${g.id}`);
    } catch (e: any) {
      if (e?.code !== "P2002") throw e; // retry only when the random code was already taken
    }
  }
}

async function ownGroup(id: string, teacherId: string) {
  return prisma.group.findFirst({ where: { id, teacherId } });
}

export async function renameGroup(id: string, fd: FormData) {
  const user = await requireUser("TEACHER");
  const name = String(fd.get("name") ?? "").trim();
  if (!name || !(await ownGroup(id, user.id))) return;
  await prisma.group.update({ where: { id }, data: { name } });
  refresh();
}

export async function deleteGroup(id: string) {
  const user = await requireUser("TEACHER");
  if (!(await ownGroup(id, user.id))) return;
  await prisma.group.delete({ where: { id } }); // members, its practice sets/exams and their submissions go too; library items stay
  refresh();
  redirect("/teacher/groups");
}

export async function removeMember(groupId: string, userId: string) {
  const user = await requireUser("TEACHER");
  if (!(await ownGroup(groupId, user.id))) return;
  await prisma.membership.deleteMany({ where: { groupId, userId } });
  refresh();
}

export async function addMembers(groupId: string, fd: FormData) {
  const user = await requireUser("TEACHER");
  if (!(await ownGroup(groupId, user.id))) return;
  const ids = fd.getAll("userIds").map(String);
  // Only students who already belong to one of this teacher's groups can be added.
  const known = await prisma.membership.findMany({ where: { userId: { in: ids }, group: { teacherId: user.id } }, select: { userId: true } });
  const ok = [...new Set(known.map((k) => k.userId))];
  if (ok.length) await prisma.membership.createMany({ data: ok.map((userId) => ({ groupId, userId })), skipDuplicates: true });
  refresh();
}

// ---------------- materials (library) ----------------
export async function linkMaterials(groupId: string, fd: FormData) {
  const user = await requireUser("TEACHER");
  if (!(await ownGroup(groupId, user.id))) return;
  const ids = fd.getAll("materialIds").map(String);
  const own = await prisma.material.findMany({ where: { id: { in: ids }, ownerId: user.id }, select: { id: true } });
  if (own.length) await prisma.materialGroup.createMany({ data: own.map((m) => ({ materialId: m.id, groupId })), skipDuplicates: true });
  refresh();
}

export async function unlinkMaterial(groupId: string, materialId: string) {
  const user = await requireUser("TEACHER");
  if (!(await ownGroup(groupId, user.id))) return;
  await prisma.materialGroup.deleteMany({ where: { groupId, materialId } });
  refresh();
}

// Replace the set of groups a material is shared with.
export async function setMaterialGroups(materialId: string, fd: FormData) {
  const user = await requireUser("TEACHER");
  const m = await prisma.material.findFirst({ where: { id: materialId, ownerId: user.id } });
  if (!m) return;
  const wanted = fd.getAll("groupIds").map(String);
  const mine = await prisma.group.findMany({ where: { id: { in: wanted }, teacherId: user.id }, select: { id: true } });
  const ids = mine.map((g) => g.id);
  await prisma.$transaction([
    prisma.materialGroup.deleteMany({ where: { materialId, group: { teacherId: user.id }, groupId: { notIn: ids } } }),
    prisma.materialGroup.createMany({ data: ids.map((groupId) => ({ materialId, groupId })), skipDuplicates: true }),
  ]);
  refresh();
}

export async function deleteMaterial(id: string) {
  const user = await requireUser("TEACHER");
  const m = await prisma.material.findFirst({ where: { id, ownerId: user.id } });
  if (!m) return;
  await prisma.material.delete({ where: { id } });
  try {
    await del(m.url); // best effort: remove the stored file too
  } catch {}
  refresh();
}

// ---------------- practice sets and exams ----------------
export async function createAssessment(fd: FormData): Promise<{ error: string } | undefined> {
  const user = await requireUser("TEACHER");
  const groupId = String(fd.get("groupId"));
  if (!(await ownGroup(groupId, user.id))) return { error: "Group not found" };
  const title = String(fd.get("title") ?? "").trim();
  const kind = fd.get("kind") === "TEST" ? "TEST" : "PRACTICE";
  const releaseAt = new Date(String(fd.get("releaseAt")));
  const deadlineAt = new Date(String(fd.get("deadlineAt")));
  if (!title) return { error: "Enter a title" };
  if (isNaN(+releaseAt) || isNaN(+deadlineAt)) return { error: "Enter both dates" };
  if (deadlineAt <= releaseAt) return { error: "The deadline must be after the opening time" };
  const a = await prisma.assessment.create({
    data: { ownerId: user.id, groupId, kind, title, releaseAt, deadlineAt, maxAttempts: clampAttempts(fd.get("maxAttempts")) },
  });
  refresh();
  redirect(`/teacher/assessments/${a.id}`);
}

// A library item has no group, so its dates and attempts are placeholders until it is assigned.
export async function createLibraryAssessment(fd: FormData): Promise<{ error: string } | undefined> {
  const user = await requireUser("TEACHER");
  const title = String(fd.get("title") ?? "").trim();
  const kind = fd.get("kind") === "TEST" ? "TEST" : "PRACTICE";
  if (!title) return { error: "Enter a title" };
  const now = new Date();
  const a = await prisma.assessment.create({ data: { ownerId: user.id, groupId: null, kind, title, releaseAt: now, deadlineAt: now, maxAttempts: 1 } });
  refresh();
  redirect(`/teacher/assessments/${a.id}`);
}

// Copies library items into groups. Each copy has its own dates, attempts and results.
export async function assignAssessments(fd: FormData): Promise<{ error?: string; created?: number; skipped?: number }> {
  const user = await requireUser("TEACHER");
  const templateIds = [...new Set(fd.getAll("templateIds").map(String).filter(Boolean))];
  const groupIds = [...new Set(fd.getAll("groupIds").map(String).filter(Boolean))];
  if (!templateIds.length) return { error: "Choose at least one item" };
  if (!groupIds.length) return { error: "Choose at least one group" };
  const releaseAt = new Date(String(fd.get("releaseAt")));
  const deadlineAt = new Date(String(fd.get("deadlineAt")));
  if (isNaN(+releaseAt) || isNaN(+deadlineAt)) return { error: "Enter both dates" };
  if (deadlineAt <= releaseAt) return { error: "The deadline must be after the opening time" };
  const maxAttempts = clampAttempts(fd.get("maxAttempts"));

  const [templates, groups, existing] = await Promise.all([
    prisma.assessment.findMany({ where: { id: { in: templateIds }, ownerId: user.id, groupId: null }, include: { questions: { orderBy: { position: "asc" } } } }),
    prisma.group.findMany({ where: { id: { in: groupIds }, teacherId: user.id }, select: { id: true } }),
    prisma.assessment.findMany({
      where: { ownerId: user.id, groupId: { in: groupIds } },
      select: { groupId: true, templateId: true, kind: true, title: true },
    }),
  ]);
  if (!templates.length || !groups.length) return { error: "Nothing to assign" };

  let created = 0;
  let skipped = 0;
  for (const g of groups) {
    for (const t of templates) {
      if (existing.some((e) => e.groupId === g.id && isAssignedCopy(e, t))) {
        skipped++;
        continue;
      }
      await prisma.assessment.create({
        data: {
          ownerId: user.id,
          groupId: g.id,
          templateId: t.id,
          kind: t.kind,
          title: t.title,
          releaseAt,
          deadlineAt,
          maxAttempts,
          questions: { create: t.questions.map((q) => ({ type: q.type, prompt: q.prompt, data: q.data as any, points: q.points, position: q.position })) },
        },
      });
      existing.push({ groupId: g.id, templateId: t.id, kind: t.kind, title: t.title });
      created++;
    }
  }
  if (created === 0) {
    return {
      error:
        templates.length === 1 && groups.length === 1
          ? `This ${templates[0].kind === "TEST" ? "exam" : "practice set"} is already assigned to the selected group`
          : "All selected items are already assigned to the chosen groups",
    };
  }
  refresh();
  return { created, skipped };
}

// Removes a group-assigned exam or practice set (and its group submissions), keeping any library template intact.
export async function unassignAssessment(id: string) {
  const user = await requireUser("TEACHER");
  const a = await prisma.assessment.findFirst({ where: { id, ownerId: user.id, groupId: { not: null } } });
  if (!a) return;
  await prisma.assessment.delete({ where: { id: a.id } });
  refresh();
}

export async function updateMaxAttempts(id: string, fd: FormData) {
  const user = await requireUser("TEACHER");
  const a = await prisma.assessment.findFirst({ where: { id, ownerId: user.id } });
  if (!a) return;
  await prisma.assessment.update({ where: { id }, data: { maxAttempts: clampAttempts(fd.get("maxAttempts")) } });
  refresh();
}

export async function deleteQuestion(id: string) {
  const user = await requireUser("TEACHER");
  const q = await prisma.question.findFirst({ where: { id, assessment: { ownerId: user.id } } });
  if (!q) return;
  await prisma.question.delete({ where: { id } });
  refresh();
}

export async function deleteAssessment(id: string) {
  const user = await requireUser("TEACHER");
  const a = await prisma.assessment.findFirst({ where: { id, ownerId: user.id } });
  if (!a) return;
  await prisma.assessment.delete({ where: { id } });
  refresh();
  const tab = a.kind === "TEST" ? "exams" : "practice";
  redirect(a.groupId ? `/teacher/groups/${a.groupId}?tab=${tab}` : `/teacher/library?tab=${tab}`);
}

export async function gradeSubmission(id: string, fd: FormData) {
  const user = await requireUser("TEACHER");
  const sub = await prisma.submission.findUnique({ where: { id }, include: { assessment: { include: { questions: true } } } });
  if (!sub || sub.assessment.ownerId !== user.id) throw new Error("Not found");
  const scores: Record<string, number | null> = {};
  let total = 0;
  let pending = false;
  for (const q of sub.assessment.questions) {
    const raw = String(fd.get("score_" + q.id) ?? "").trim();
    const n = Number(raw);
    if (raw === "" || !Number.isFinite(n)) {
      scores[q.id] = null;
      pending = true;
      continue;
    }
    const v = Math.max(0, Math.min(q.points, n));
    scores[q.id] = v;
    total += v;
  }
  await prisma.submission.update({ where: { id }, data: { scores, score: total, pending } });
  refresh();
  redirect(`/teacher/assessments/${sub.assessmentId}`);
}
