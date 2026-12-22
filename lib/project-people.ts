// Who a task can go to: people invited into its project. Pure, so it is tested; the server (resolveAssignees in
// app/actions.ts) and the pickers use the same rules.

// The people a picker offers: the project's, plus anyone already on the task, so someone who left the project can still
// be unticked. Without a project yet (a draft that hasn't picked one), everyone.
export function assignable<M extends { id: string }>(team: M[], memberIds: string[] | undefined, current: string[] = []): M[] {
  return memberIds ? team.filter((m) => memberIds.includes(m.id) || current.includes(m.id)) : team
}

// A task that moves to another project keeps the people who are in that one too; the rest come off it.
export function assigneesAfterMove(assigneeIds: string[], memberIds: string[]): string[] {
  // TODO(human): decide what happens when nobody on the task is in the new project. Today it ends up unassigned.
  return assigneeIds.filter((id) => memberIds.includes(id))
}
