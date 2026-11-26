import { put } from "@vercel/blob";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Not signed in", { status: 401 });
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (user?.role !== "TEACHER") return new Response("Teachers only", { status: 403 });

  const fd = await req.formData();
  const groupId = String(fd.get("groupId") ?? "");
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return new Response("Choose a file", { status: 400 });
  if (file.size > 4 * 1024 * 1024) return new Response("Files must be under 4 MB on this plan", { status: 400 });
  if (groupId) {
    const group = await prisma.group.findFirst({ where: { id: groupId, teacherId: user.id } });
    if (!group) return new Response("Group not found", { status: 404 });
  }

  const blob = await put(`materials/${user.id}/${file.name}`, file, { access: "public", addRandomSuffix: true });
  await prisma.material.create({
    data: {
      ownerId: user.id,
      title: String(fd.get("title") || "").trim() || file.name,
      url: blob.url,
      // With a group: upload and share it there in one step. Without: it just goes to the Library.
      ...(groupId ? { groups: { create: { groupId } } } : {}),
    },
  });
  return new Response("ok");
}
