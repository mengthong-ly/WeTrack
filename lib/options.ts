import { TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from "@/lib/db/enums"
import { PRIORITY, STATUS, TYPE } from "@/lib/labels"
import type { LabelLite } from "@/lib/task-labels"

export const statusOptions = TASK_STATUSES.map((v) => ({ value: v, label: STATUS[v].label }))
export const priorityOptions = TASK_PRIORITIES.map((v) => ({ value: v, label: PRIORITY[v].label }))
export const typeOptions = TASK_TYPES.map((v) => ({ value: v, label: TYPE[v] }))
export const UNASSIGNED = "none"

/** `memberIds`: the people invited into it, the only ones its tasks can go to. */
export type ProjectLite = { id: string; name: string; color: string; memberIds: string[]; labels: LabelLite[] }
/** Who is in a project; undefined when it isn't known (none picked yet, or archived). */
export const memberIdsOf = (projects: ProjectLite[], projectId: string) => projects.find((p) => p.id === projectId)?.memberIds
export type MemberLite = { id: string; name: string; image: string | null }
