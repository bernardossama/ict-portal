import StudentAssessmentList from "@/components/StudentAssessmentList";
import { PageHeader } from "@/components/ui";
import { loadStudentData, studentItems } from "@/lib/studentData";
import { requireUser } from "@/lib/session";

export default async function PracticePage() {
  const user = await requireUser("STUDENT");
  const items = studentItems(await loadStudentData(user.id)).filter((i) => i.kind === "PRACTICE");
  return (
    <div className="space-y-6">
      <PageHeader title="Practice sets" subtitle="Practise between sessions. Some sets allow several attempts." />
      <StudentAssessmentList items={items} noun="practice set" />
    </div>
  );
}
