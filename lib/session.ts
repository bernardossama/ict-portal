import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function requireUser(role?: "TEACHER" | "STUDENT") {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");
  if (role) {
    if (!user.role) redirect("/onboarding");
    if (user.role !== role) redirect(user.role === "TEACHER" ? "/teacher" : "/student");
  }
  return user;
}
