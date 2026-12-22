// The right panel's URL: ?task=<id> shows a task, ?new=<preset> a draft. Pure, so it is tested.
import type { NewTaskPreset } from "@/components/command-menu"
import type { TaskDetailData } from "@/components/task-detail"
import type { ProjectLite } from "@/lib/options"

// The task a link goes to: the canonical task page only, not /new, feedback or anything else.
export const taskIdFromHref = (href: string) => href.match(/^\/projects\/[^/?#]+\/tasks\/(?!new(?:[?#]|$))([^/?#]+)$/)?.[1] ?? null

// J / K: the neighbour in the list, stopping at either end. With nothing current, start at the top.
export function stepId(ids: string[], current: string | null, step: 1 | -1) {
  const at = current ? ids.indexOf(current) : -1
  if (at < 0) return ids[0] ?? null
  return ids[Math.max(0, Math.min(ids.length - 1, at + step))]
}

// Always non-empty (`project=` even without one), because an empty ?new= would be dropped from the URL.
export function draftParam(preset: NewTaskPreset) {
  const q = new URLSearchParams({ project: preset.projectId ?? "" })
  if (preset.priority) q.set("priority", preset.priority)
  if (preset.status) q.set("status", preset.status)
  if (preset.assigneeId) q.set("assigneeId", preset.assigneeId)
  if (preset.labelId) q.set("labelId", preset.labelId)
  return q.toString()
}

// A blank task for draft mode, so New task looks like the task before it exists. The values come from a URL or an
// event; createTask validates them again on the server.
// It starts with the preset's person, or you; with nobody when that person isn't in the project.
export function blankTask(preset: NewTaskPreset, meId: string, projects: ProjectLite[] = []): TaskDetailData {
  const who = preset.assigneeId ?? meId
  const project = projects.find((p) => p.id === preset.projectId)
  const people = project?.memberIds
  const assigneeId = !people || people.includes(who) ? who : null
  return {
    id: "",
    title: "",
    description: null,
    status: preset.status ?? "not_started",
    priority: preset.priority ?? "normal",
    type: "development",
    progress: 0,
    startDate: null,
    deadline: null,
    projectId: preset.projectId ?? "",
    labelId: project?.labels.find((l) => l.id === preset.labelId)?.id ?? null,
    assigneeId,
    assigneeIds: assigneeId ? [assigneeId] : [],
    health: "no_deadline",
    daysLeft: null,
    createdAt: new Date().toISOString(),
    release: null,
    ancestors: [],
    family: [],
    subtasks: [],
    comments: [],
    commentTotal: 0,
  }
}

export function readDraft(param: string): NewTaskPreset {
  const q = new URLSearchParams(param)
  return {
    projectId: q.get("project") || undefined,
    priority: (q.get("priority") ?? undefined) as NewTaskPreset["priority"],
    status: (q.get("status") ?? undefined) as NewTaskPreset["status"],
    assigneeId: q.get("assigneeId") ?? undefined,
    labelId: q.get("labelId") ?? undefined,
  }
}
