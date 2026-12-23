"use client"

import { ChevronRightIcon, FlagIcon, GripVerticalIcon, ListTreeIcon, MoreHorizontalIcon, PenLineIcon, Trash2Icon } from "lucide-react"
import Link from "next/link"
import { useEffect, useOptimistic, useState, useTransition } from "react"
import { flushSync } from "react-dom"
import { toast } from "sonner"

import { deleteTask, loadSubtasks, moveTask, updateTask } from "@/app/actions"
import { AssigneePicker } from "@/components/assignee-picker"
import { LabelTag, StatusIcon } from "@/components/bits"
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@/components/coss/alert-dialog"
import { Button } from "@/components/coss/button"
import { Menu, MenuItem, MenuLinkItem, MenuPopup, MenuSeparator, MenuTrigger } from "@/components/coss/menu"
import { Spinner } from "@/components/coss/spinner"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/coss/table"
import { SortHead } from "@/components/data-table"
import { Pick } from "@/components/pick"
import { dragRow } from "@/components/row-drag"
import type { BrowserTask } from "@/components/task-browser"
import type { MemberLite } from "@/lib/options"
import { TASK_PRIORITIES, TASK_STATUSES, type TaskPriority, type TaskStatus } from "@/lib/db/enums"
import { formatDate, HEALTH, PRIORITY, STATUS } from "@/lib/labels"
import type { Sort } from "@/lib/paging"
import { taskHref } from "@/lib/routes"
import { groupByStatus, startsOpen, type TaskSort } from "@/lib/task-views"
import { cn } from "@/lib/utils"

const STATUS_OPTIONS = TASK_STATUSES.map((s) => ({
  value: s,
  label: (
    <span className={cn("flex min-w-0 items-center gap-2", STATUS[s].className)}>
      <StatusIcon status={s} />
      <span className="truncate">{STATUS[s].label}</span>
    </span>
  ),
}))
const PRIORITY_OPTIONS = TASK_PRIORITIES.map((p) => ({
  value: p,
  label: (
    <span className={cn("flex items-center gap-1.5", PRIORITY[p].className)}>
      <FlagIcon className="size-3.5 fill-current" />
      {PRIORITY[p].label}
    </span>
  ),
}))
// Inline selects: flush with the cell until hovered, so the row reads as text.
const inline = "ml-0 h-8 w-full justify-between rounded-lg px-2.5 hover:bg-muted dark:bg-transparent dark:hover:bg-muted"
export type StatusCounts = Partial<Record<TaskStatus, number>>
type Patch = { status?: TaskStatus; priority?: TaskPriority; assigneeIds?: string[] }

// The tree column: sub-tasks sit one step in from their parent, joined to it by a line that runs down the parent's
// chevron and bends into each child (the docs-sidebar tree). `guides[i]` says whether the ancestor at level i + 1 has
// more children below, so its line carries on through this row.
const INDENT = 24
const BASE = 20
const trunk = (level: number) => BASE + (level - 1) * INDENT + INDENT / 2

// One page of tasks under their status, in the server's order (status, then a sorted column, or overdue first then by deadline). The whole row opens the task; status,
// priority and assignees change in place (optimistic, the server reconciles). A task with sub-tasks has an arrow that opens
// them underneath, any depth. Narrow screens scroll the table, never the page.
export function TaskTable({
  tasks,
  counts,
  searching,
  members,
  inProject,
  sort,
  doneTab,
  selectedId,
  compact = false,
}: {
  tasks: BrowserTask[]
  /** How many match in each status, on every page. */
  counts: StatusCounts
  searching: boolean
  members: MemberLite[]
  /** Who tasks here can go to. */
  inProject: string[]
  sort: Sort<TaskSort>
  /** Showing the Completed tab, whose tasks start in the order they were finished. */
  doneTab: boolean
  /** The task open in the panel. */
  selectedId?: string | null
  /** Beside the panel: no priority or assignee column, and no status either when very narrow. */
  compact?: boolean
}) {
  // Only the groups someone opened or closed; the rest follow startsOpen().
  const [toggled, setToggled] = useState<Partial<Record<TaskStatus, boolean>>>({})
  // A group someone has just dragged into order, until the server's rows come back in it.
  const [, start] = useTransition()
  const [moved, setMoved] = useOptimistic({} as Partial<Record<TaskStatus, string[]>>, (s, p: Partial<Record<TaskStatus, string[]>>) => ({ ...s, ...p }))
  const [said, setSaid] = useState("")
  const groups = groupByStatus(tasks).map((g) => {
    const order = moved[g.status]
    return order ? { ...g, tasks: g.tasks.toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id)) } : g
  })
  // A column sort decides the order inside the groups, so there is nothing to drag then.
  const byHand = !sort.sort || sort.sort === "status"

  function move(status: TaskStatus, tasks: BrowserTask[], task: BrowserTask, to: number) {
    if (to < 0 || to >= tasks.length) return
    const ids = tasks.map((t) => t.id).filter((id) => id !== task.id).toSpliced(to, 0, task.id)
    // At once, so the row can settle from where it was dropped and the handle keeps the focus.
    flushSync(() => {
      setSaid(`“${task.title}” is now ${to + 1} of ${tasks.length} in ${STATUS[status].label}`)
      start(async () => {
        setMoved({ [status]: ids })
        const res = await moveTask(task.id, { after: ids[to - 1] ?? null, before: ids[to + 1] ?? null, doneTab })
        if (res.error) toast.error(res.error)
      })
    })
  }

  return (
    <>
    <p role="status" className="sr-only">{said}</p>
    <Table className={cn("table-fixed", compact ? "@max-4xl:[&_.extra]:hidden @max-xl:[&_.status]:hidden @max-md:[&_.count]:hidden" : "min-w-4xl")}>
      <TableHeader>
        <TableRow className="hover:bg-transparent">
          <SortHead column="title" label="Task" sort={sort} className="ps-5" />
          <SortHead column="status" label="Status" sort={sort} className="status w-40" />
          <SortHead column="priority" label="Priority" sort={sort} className="extra w-32" />
          <SortHead column="assignee" label="Assignee" sort={sort} className="extra w-48" />
          <SortHead column="deadline" label="Deadline" sort={sort} className="w-28" />
          <TableHead className="w-14 pe-3">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {/* Headings and rows are siblings in one body, so a task that changes status moves and keeps its open sub-tasks. */}
        {groups.flatMap(({ status, tasks }) => {
          const open = toggled[status] ?? startsOpen(status, { only: groups.length === 1, searching })
          return [
            <GroupHead key={status} status={status} count={counts[status] ?? tasks.length} open={open} onToggle={() => setToggled((g) => ({ ...g, [status]: !open }))} />,
            ...(open
              ? tasks.map((t, i) => (
                  <Row
                    key={t.id}
                    task={t}
                    members={members}
                    inProject={inProject}
                    selectedId={selectedId}
                    handle={
                      byHand && tasks.length > 1 && (
                        <Handle
                          title={t.title}
                          onDrag={(e) => dragRow(e, tasks.map((x) => x.id), t.id, (to) => move(status, tasks, t, to))}
                          onStep={(by) => move(status, tasks, t, i + by)}
                        />
                      )
                    }
                  />
                ))
              : []),
          ]
        })}
      </TableBody>
    </Table>
    </>
  )
}

// Moves a task within its group: drag it, or focus it and press ↑ / ↓. In the gutter before the title, shown on hover
// and focus; always on touch.
function Handle({ title, onDrag, onStep }: { title: string; onDrag: (e: React.PointerEvent<HTMLElement>) => void; onStep: (by: number) => void }) {
  return (
    <Button
      variant="ghost"
      size="icon-xs"
      aria-label={`Move “${title}”. Press the up or down arrow key, or drag.`}
      className="absolute inset-y-0 left-0 z-10 my-auto w-4 cursor-grab touch-none text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 active:cursor-grabbing pointer-coarse:opacity-100 sm:w-4"
      onPointerDown={onDrag}
      onKeyDown={(e) => {
        if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return
        e.preventDefault()
        const handle = e.currentTarget
        onStep(e.key === "ArrowUp" ? -1 : 1)
        // A row that moves in the page loses focus.
        handle.focus({ preventScroll: true })
        handle.scrollIntoView({ block: "nearest" })
      }}
    >
      <GripVerticalIcon />
    </Button>
  )
}

// A status over its tasks: far from the group above (32px), close to its own rows, its name in line with their titles.
// One cell, not a colSpan: spanning the columns `compact` hides would bring them back as empty ones.
// Sticky so the name stays in view when a narrow screen scrolls the table sideways (otherwise only its gap shows).
function GroupHead({ status, count, open, onToggle }: { status: TaskStatus; count: number; open: boolean; onToggle: () => void }) {
  return (
    <TableRow className="pointer-events-none border-0">
      <TableCell className="sticky left-0 px-4 pt-8 pb-1 in-[tr:first-child]:pt-3">
        <Button variant="ghost" size="sm" aria-expanded={open} onClick={onToggle} className="pointer-events-auto gap-2 ps-1 pe-2 font-normal">
          <StatusIcon status={status} />
          <span className="ps-1.75">{STATUS[status].label}</span>
          <span className="tabular text-muted-foreground">{count}</span>
          <ChevronRightIcon className={cn("text-muted-foreground transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} />
        </Button>
      </TableCell>
    </TableRow>
  )
}

function Row({
  task,
  members,
  inProject,
  depth = 0,
  guides = [],
  last = false,
  onPatched,
  onRemoved,
  selectedId,
  handle,
  block = task.id,
}: {
  selectedId?: string | null
  /** What drags it (top-level tasks). */
  handle?: React.ReactNode
  /** The top-level task this row moves with: itself, or the one it's under. */
  block?: string
  task: BrowserTask
  members: MemberLite[]
  inProject: string[]
  depth?: number
  guides?: boolean[]
  last?: boolean
  onPatched?: (id: string, patch: Partial<BrowserTask>) => void
  onRemoved?: (id: string) => void
}) {
  const [, start] = useTransition()
  // `base` is what the server last told us (or we saved); `patches` sit on top while a save is in flight.
  const [base, setBase] = useState(task)
  const [seen, setSeen] = useState(task)
  if (task !== seen) {
    setSeen(task)
    setBase(task)
  }
  const [patches, patch] = useOptimistic({} as Patch, (s, p: Patch) => ({ ...s, ...p }))
  const [open, setOpen] = useState(false)
  const [kids, setKids] = useState<BrowserTask[] | null>(null)
  const [loading, setLoading] = useState(false)

  const asTask = (p: Patch): Partial<BrowserTask> => ({
    ...(p.status && { status: p.status }),
    ...(p.priority && { priority: p.priority }),
    ...(p.assigneeIds && {
      assignees: p.assigneeIds.map((id) => members.find((m) => m.id === id)).filter((m) => !!m),
      assigneeId: p.assigneeIds[0] ?? null,
    }),
  })
  const t = { ...base, ...asTask(patches) }
  const subtasks = kids ? { done: kids.filter((k) => k.status === "completed").length, total: kids.length } : t.subtasks
  const done = t.status === "completed"
  const late = !done && (t.health === "overdue" || t.health === "due_soon")

  function save(p: Patch) {
    start(async () => {
      patch(p)
      const res = await updateTask(t.id, p)
      if (res.error) {
        toast.error(res.error)
        return
      }
      setBase((b) => ({ ...b, ...asTask(p) }))
      onPatched?.(t.id, asTask(p))
      if (p.status === "completed") toast.success(`Completed “${t.title}”`)
    })
  }

  // The confirm stays open with its spinner until the server answers; a failure keeps it open to retry.
  const [confirming, setConfirming] = useState(false)
  const [deleting, startDelete] = useTransition()
  function remove() {
    startDelete(async () => {
      const res = await deleteTask(t.id)
      if (res.error) {
        toast.error(res.error)
        return
      }
      setConfirming(false)
      toast.success("Task deleted")
      onRemoved?.(t.id)
    })
  }

  // The sub-task rows are held here, so a later server render (an edit elsewhere) reloads them.
  useEffect(() => {
    if (!open) return
    let stale = false
    loadSubtasks(task.id).then((rows) => !stale && setKids(rows), () => {})
    return () => {
      stale = true
    }
    // Opening loads them in toggle(); this is only for a new `task`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [task])

  async function toggle() {
    const next = !open
    setOpen(next)
    if (!next || kids) return
    setLoading(true)
    try {
      setKids(await loadSubtasks(t.id))
    } catch {
      toast.error("Couldn't load the sub-tasks.")
      setOpen(false)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <TableRow data-block={block} data-state={t.id === selectedId ? "selected" : undefined} className={cn("group border-0 data-dragging:z-20 data-dragging:bg-card! data-dragging:shadow-md", t.id === selectedId && "task-selected", depth > 0 && "animate-in fade-in-0 duration-200 motion-reduce:animate-none")}>
        <TableCell className="h-12" style={{ paddingLeft: BASE + depth * INDENT }}>
          {handle}
          {guides.map((more, i) => more && <span key={i} aria-hidden className="absolute inset-y-0 w-px bg-border" style={{ left: trunk(i + 1) }} />)}
          {depth > 0 && (
            <>
              <span aria-hidden className="absolute top-0 h-1/2 w-3 rounded-bl-lg border-b border-l border-border" style={{ left: trunk(depth) }} />
              {!last && <span aria-hidden className="absolute top-1/2 bottom-0 w-px bg-border" style={{ left: trunk(depth) }} />}
            </>
          )}
          <span className="flex min-w-0 items-center gap-2">
            {subtasks.total > 0 ? (
              <button
                type="button"
                aria-expanded={open}
                aria-label={`${open ? "Hide" : "Show"} sub-tasks of “${t.title}”`}
                onClick={toggle}
                className="relative z-10 -ms-1 grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground outline-none transition-[background-color,color,scale] hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"
              >
                {loading ? <Spinner className="size-3.5" /> : <ChevronRightIcon className={cn("size-4 transition-transform duration-200 motion-reduce:transition-none", open && "rotate-90")} />}
              </button>
            ) : (
              <span aria-hidden className="-ms-1 size-6 shrink-0" />
            )}
            {/* The title's link covers the row; the selects sit above it (z-10). */}
            <Link
              href={taskHref(t.projectId, t.id)}
              aria-current={t.id === selectedId || undefined}
              className={cn(
                "truncate leading-normal outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset",
                done && "text-muted-foreground line-through decoration-foreground/30"
              )}
            >
              {t.title}
            </Link>
            {subtasks.total > 0 && (
              <span className="count tabular flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                <ListTreeIcon className="size-3.5" />
                {subtasks.done}/{subtasks.total}
              </span>
            )}
            {/* Only the dot when the table is narrow, so the title keeps its room. */}
            {t.label && <LabelTag label={t.label} className="max-w-32 shrink-0 gap-1.5 text-xs text-muted-foreground @max-5xl:[&>span:last-child]:sr-only" />}
          </span>
        </TableCell>
        <TableCell className="status relative z-10 px-1">
          <Pick
            aria-label={`Status of “${t.title}”`}
            variant="ghost"
            className={inline}
            value={t.status}
            onChange={(v) => v !== t.status && save({ status: v as TaskStatus })}
            options={STATUS_OPTIONS}
          />
        </TableCell>
        <TableCell className="extra relative z-10 px-1">
          <Pick
            aria-label={`Priority of “${t.title}”`}
            variant="ghost"
            className={inline}
            value={t.priority}
            onChange={(v) => v !== t.priority && save({ priority: v as TaskPriority })}
            options={PRIORITY_OPTIONS}
          />
        </TableCell>
        <TableCell className="extra relative z-10 px-1">
          <AssigneePicker
            aria-label={`Assignees of “${t.title}”`}
            members={members}
            inProject={inProject}
            value={t.assignees.map((a) => a.id)}
            onChange={(assigneeIds) => save({ assigneeIds })}
          />
        </TableCell>
        <TableCell className={cn("tabular", late ? HEALTH[t.health].className : "text-muted-foreground")}>
          {formatDate(t.deadline) ?? "—"}
        </TableCell>
        <TableCell className="relative z-10 pe-3 text-right">
          <Menu>
            <MenuTrigger
              render={<Button variant="ghost" size="icon" className="text-muted-foreground transition-[background-color,color,scale] active:scale-95" />}
              aria-label={`Actions for “${t.title}”`}
            >
              <MoreHorizontalIcon />
            </MenuTrigger>
            <MenuPopup align="end">
              <MenuLinkItem render={<Link href={taskHref(t.projectId, t.id)} />}>
                <PenLineIcon />
                Open task
              </MenuLinkItem>
              <MenuSeparator />
              <MenuItem variant="destructive" onClick={() => setConfirming(true)}>
                <Trash2Icon />
                Delete task
              </MenuItem>
            </MenuPopup>
          </Menu>
          <AlertDialog open={confirming} onOpenChange={(open) => !deleting && setConfirming(open)}>
            <AlertDialogPopup>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete “{t.title}”?</AlertDialogTitle>
                <AlertDialogDescription>
                  {subtasks.total ? `Its ${subtasks.total} sub-tasks go with it. ` : ""}This can’t be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogClose render={<Button variant="ghost" disabled={deleting} />}>Cancel</AlertDialogClose>
                <Button variant="destructive" loading={deleting} onClick={remove}>
                  Delete task
                </Button>
              </AlertDialogFooter>
            </AlertDialogPopup>
          </AlertDialog>
        </TableCell>
      </TableRow>
      {open &&
        kids?.map((k, i) => (
          <Row
            key={k.id}
            task={k}
            members={members}
            inProject={inProject}
            depth={depth + 1}
            block={block}
            selectedId={selectedId}
            guides={depth > 0 ? [...guides, !last] : guides}
            last={i === kids.length - 1}
            onPatched={(id, p) => setKids((list) => list && list.map((x) => (x.id === id ? { ...x, ...p } : x)))}
            onRemoved={(id) => setKids((list) => list && list.filter((x) => x.id !== id))}
          />
        ))}
    </>
  )
}
