import SettingsForm from "@/components/SettingsForm";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/session";

export default async function TeacherSettings() {
  const user = await requireUser("TEACHER");
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Your profile." />
      <SettingsForm name={user.name ?? ""} username={user.username ?? ""} email={user.email ?? ""} role="Teacher" />
    </div>
  );
}
