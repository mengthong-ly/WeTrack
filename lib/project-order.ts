// The order of the project cards on /projects: the ones that need attention come first.
export type Orderable = { overdue: number; yours: number; nextDueOn: string | null }

export const byAttention = (a: Orderable, b: Orderable) => b.overdue - a.overdue || tieBreak(a, b)

// Two projects with the same number of overdue tasks. Negative puts `a` first; 0 keeps them in name order.
function tieBreak(a: Orderable, b: Orderable): number {
  // TODO(human): decide what comes next, using a.yours / b.yours and a.nextDueOn / b.nextDueOn.
  return 0
}
