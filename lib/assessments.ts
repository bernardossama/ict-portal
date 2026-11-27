export type TemplateRef = { id: string; kind: string; title: string };
export type GroupCopyRef = { id: string; groupId: string | null; templateId: string | null; kind: string; title: string };

/**
 * Checks whether a group assessment copy corresponds to a given library template.
 * Uses `templateId` when present and falls back to matching `(kind, title)` for legacy copies.
 */
export function isAssignedCopy(
  copy: Pick<GroupCopyRef, "templateId" | "kind" | "title">,
  template: TemplateRef,
): boolean {
  if (copy.templateId) return copy.templateId === template.id;
  return copy.kind === template.kind && copy.title.trim().toLowerCase() === template.title.trim().toLowerCase();
}

/**
 * Maps each group that already has a copy of `template` to that group's assessment copy ID.
 */
export function assignedGroupsForTemplate(
  template: TemplateRef,
  groups: { id: string; name: string }[],
  groupCopies: GroupCopyRef[],
): { groupId: string; groupName: string; assessmentId: string }[] {
  const byGroup = new Map<string, string>();
  for (const copy of groupCopies) {
    if (copy.groupId && !byGroup.has(copy.groupId) && isAssignedCopy(copy, template)) {
      byGroup.set(copy.groupId, copy.id);
    }
  }
  return groups
    .filter((g) => byGroup.has(g.id))
    .map((g) => ({ groupId: g.id, groupName: g.name, assessmentId: byGroup.get(g.id)! }));
}
