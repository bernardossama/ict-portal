import Link from "next/link";
import { unassignAssessment } from "@/app/actions";
import ConfirmButton from "@/components/ConfirmButton";

export default function AssignedGroups({
  title,
  assigned,
}: {
  title: string;
  assigned: { groupId: string; groupName: string; assessmentId: string }[];
}) {
  if (assigned.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <div className="text-sm font-medium">Currently assigned</div>
      <ul className="space-y-1">
        {assigned.map((item) => (
          <li key={item.assessmentId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 px-3 py-1.5 text-sm">
            <Link href={`/teacher/assessments/${item.assessmentId}`} className="text-accent underline">
              {item.groupName}
            </Link>
            <ConfirmButton
              action={unassignAssessment.bind(null, item.assessmentId)}
              message={`Unassign "${title}" from "${item.groupName}"? Student submissions for it in this group will be deleted. Your library copy stays intact.`}
              className="btn-secondary px-2.5 py-1 text-xs text-red-700"
            >
              Unassign
            </ConfirmButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
