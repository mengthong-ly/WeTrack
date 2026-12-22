import type { ProjectRow } from "@/components/project-table"
import { formatDate } from "@/lib/labels"
import type { listProjects, TaskRow } from "@/lib/queries"
import { effectiveProgress, health, projectHealth } from "@/lib/schedule"
import { assignedTo, byDeadline } from "@/lib/task-view"
import { attachmentSrc } from "@/lib/utils"

// Each project with its numbers, for the /projects table and Home's cards.
export function projectRows(
  projects: Awaited<ReturnType<typeof listProjects>>,
  tasks: TaskRow[],
  unreported: Map<string | null, number>,
  meId: string,
  today: string
): (ProjectRow & { description: string | null })[] {
  return projects.map((p) => {
    const pt = tasks.filter((t) => t.projectId === p.id)
    const open = pt.filter((t) => t.status !== "completed")
    const next = open.filter((t) => t.deadline).sort(byDeadline)[0]
    return {
      id: p.id,
      name: p.name,
      description: p.description,
      color: p.color,
      icon: p.icon,
      logo: p.logoId && attachmentSrc(p.logoId),
      health: pt.length ? projectHealth(pt, today) : null,
      progress: pt.length ? Math.round(pt.reduce((n, t) => n + effectiveProgress(t), 0) / pt.length) : 0,
      open: open.length,
      done: pt.length - open.length,
      yours: open.filter((t) => assignedTo(t, meId)).length,
      overdue: open.filter((t) => health(t, today) === "overdue").length,
      nextDue: next?.deadline ? formatDate(next.deadline) : null,
      nextDueOn: next?.deadline ?? null,
      toTell: unreported.get(p.id) ?? 0,
    }
  })
}
