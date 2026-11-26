import { signOut } from "@/auth";
import { requireUser } from "@/lib/session";
import Sidebar, { type NavItem } from "./Sidebar";

const TEACHER_NAV: NavItem[] = [
  { href: "/teacher", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/teacher/students", label: "Students", icon: "students" },
  { href: "/teacher/groups", label: "Groups", icon: "groups" },
  { href: "/teacher/library", label: "Library", icon: "library" },
  { href: "/teacher/settings", label: "Settings", icon: "settings" },
];

const STUDENT_NAV: NavItem[] = [
  { href: "/student", label: "Dashboard", icon: "dashboard", exact: true },
  { href: "/student/practice", label: "Practice sets", icon: "practice" },
  { href: "/student/exams", label: "Exams", icon: "exams" },
  { href: "/student/materials", label: "Materials", icon: "materials" },
  { href: "/student/settings", label: "Settings", icon: "settings" },
];

export default async function AppShell({ role, children }: { role: "TEACHER" | "STUDENT"; children: React.ReactNode }) {
  const user = await requireUser(role);
  async function logout() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }
  return (
    <div className="min-h-screen md:flex">
      <Sidebar
        items={role === "TEACHER" ? TEACHER_NAV : STUDENT_NAV}
        name={user.name ?? user.email ?? "You"}
        handle={user.username ? `@${user.username}` : user.email ?? ""}
        role={role === "TEACHER" ? "Teacher" : "Student"}
        signOutAction={logout}
      />
      <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
