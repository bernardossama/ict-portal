import { joinGroup } from "@/app/actions";
import SettingsForm from "@/components/SettingsForm";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export default async function StudentSettings({ searchParams }: { searchParams: { error?: string; joined?: string } }) {
  const user = await requireUser("STUDENT");
  const groups = await prisma.membership.findMany({ where: { userId: user.id }, include: { group: true }, orderBy: { joinedAt: "asc" } });
  return (
    <div className="space-y-8">
      <PageHeader title="Settings" subtitle="Your profile and groups." />
      <SettingsForm name={user.name ?? ""} username={user.username ?? ""} email={user.email ?? ""} role="Student" />

      <section className="max-w-lg space-y-3">
        <h2 className="text-xl font-semibold">Your groups</h2>
        <ul className="space-y-1">
          {groups.map((m) => (
            <li key={m.id} className="card">{m.group.name}</li>
          ))}
        </ul>
        <form action={joinGroup} className="card flex flex-col gap-2 sm:flex-row">
          <input name="groupCode" className="input uppercase tracking-widest" maxLength={6} placeholder="Join another group with its code" required />
          <button className="btn shrink-0">Join group</button>
        </form>
        {searchParams.error === "group" && <p className="text-sm text-red-700">No group has that code.</p>}
        {searchParams.joined && <p className="text-sm text-accent-dark">You joined the group.</p>}
      </section>
    </div>
  );
}
