import StudentAssessmentList from "@/components/StudentAssessmentList";
import { PageHeader } from "@/components/ui";
import { loadStudentData, studentItems } from "@/lib/studentData";
import { requireUser } from "@/lib/session";

export default async function ExamsPage() {
  const user = await requireUser("STUDENT");
  const items = studentItems(await loadStudentData(user.id)).filter((i) => i.kind === "TEST");
  return (
    <div className="space-y-6">
      <PageHeader title="Exams" subtitle="Check how many attempts each exam allows before you start." />
      <StudentAssessmentList items={items} noun="exam" />
    </div>
  );
}
