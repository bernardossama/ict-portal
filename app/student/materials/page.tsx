import { Empty, PageHeader } from "@/components/ui";
import { loadStudentData } from "@/lib/studentData";
import { requireUser } from "@/lib/session";

export default async function MaterialsPage() {
  const user = await requireUser("STUDENT");
  const { memberships } = await loadStudentData(user.id);
  return (
    <div className="space-y-6">
      <PageHeader title="Materials" subtitle="Files and notes shared by your teacher." />
      {memberships.length === 0 && <Empty>Join a group to see its materials.</Empty>}
      {memberships.map(({ group }) => (
        <section key={group.id} className="space-y-2">
          <h2 className="text-lg font-semibold">{group.name}</h2>
          {group.materials.length === 0 ? (
            <Empty>Nothing shared with this group yet.</Empty>
          ) : (
            <ul className="space-y-2">
              {group.materials.map(({ material: m }) => (
                <li key={m.id} className="card">
                  <a href={m.url} target="_blank" className="text-accent underline">{m.title}</a>
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
