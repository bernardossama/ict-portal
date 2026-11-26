"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BookOpen, ClipboardList, GraduationCap, LayoutDashboard, Library, LogOut, Menu, Settings, Users, UsersRound, X } from "lucide-react";

const ICONS = {
  dashboard: LayoutDashboard,
  students: Users,
  groups: UsersRound,
  library: Library,
  settings: Settings,
  practice: ClipboardList,
  exams: GraduationCap,
  materials: BookOpen,
};
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

function NavContent({ items, name, handle, role, signOutAction }: { items: NavItem[]; name: string; handle: string; role: string; signOutAction: () => Promise<void> }) {
  const pathname = usePathname();
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="flex h-full flex-col">
      <div className="px-5 py-5">
        <div className="text-lg font-bold text-accent-dark">ICT Portal</div>
        <div className="text-xs uppercase tracking-wide text-slate-500">{role}</div>
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Main">
        {items.map((it) => {
          const active = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(it.href + "/");
          const Icon = ICONS[it.icon];
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm ${active ? "bg-accent-soft font-semibold text-accent-dark" : "text-slate-700 hover:bg-slate-100"}`}
            >
              <Icon size={18} aria-hidden />
              {it.label}
            </Link>
          );
        })}
      </nav>
      <div className="border-t border-slate-200 p-3">
        <div className="mb-2 flex items-center gap-3 px-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white" aria-hidden>
            {initials || "?"}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{name}</div>
            <div className="truncate text-xs text-slate-500">{handle}</div>
          </div>
        </div>
        <form action={signOutAction}>
          <button className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-700 hover:bg-slate-100">
            <LogOut size={18} aria-hidden /> Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

export default function Sidebar(props: { items: NavItem[]; name: string; handle: string; role: string; signOutAction: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-slate-200 bg-white md:block">
        <NavContent {...props} />
      </aside>

      {/* Mobile top bar + slide-over menu */}
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 md:hidden">
        <span className="text-lg font-bold text-accent-dark">ICT Portal</span>
        <button type="button" className="rounded-md p-2 hover:bg-slate-100" aria-label="Open menu" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen(true)}>
          <Menu size={24} />
        </button>
      </div>
      {open && (
        <div className="fixed inset-0 z-40 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} aria-hidden />
          <div id="mobile-nav" role="dialog" aria-modal="true" aria-label="Menu" className="absolute left-0 top-0 h-full w-72 max-w-[85%] bg-white shadow-xl">
            <button type="button" className="absolute right-3 top-4 rounded-md p-2 hover:bg-slate-100" aria-label="Close menu" onClick={() => setOpen(false)}>
              <X size={22} />
            </button>
            <NavContent {...props} />
          </div>
        </div>
      )}
    </>
  );
}
