"use client"

import { ClipboardListIcon, FlagIcon, LayoutGridIcon, ListIcon, PlusIcon, SearchXIcon, Table2Icon } from "lucide-react"
import { motion } from "motion/react"
import { useSearchParams } from "next/navigation"

import { LabelTag, StatusIcon, UserAvatar } from "@/components/bits"
import { Button } from "@/components/coss/button"
import { NEW_TASK_EVENT } from "@/components/command-menu"
import {
  DataEmpty,
  DataFrame,
  DataPagination,
  PageHead,
  SearchField,
  setSearchParams,
  useClampPage,
} from "@/components/data-table"
import { openTask, useRoomy, useWide } from "@/components/detail-panel"
import { spring } from "@/components/motion-bits"
import { ProjectPeople } from "@/components/project-people"
import { TaskList } from "@/components/task-card"
import { type GridTask, TaskGrid } from "@/components/task-grid"
import { TaskPriorityTable } from "@/components/task-priority-table"
import { type StatusCounts, TaskTable } from "@/components/task-table"
import { TaskViewMenu } from "@/components/task-view-menu"
import { STATUS } from "@/lib/labels"
import type { MemberLite } from "@/lib/options"
import { taskIdFromHref } from "@/lib/panel"
import { assignable } from "@/lib/project-people"
import type { LabelLite } from "@/lib/task-labels"
import { groupByDate, groupByStatus, normalizeParams, paramsKey, readParams, STATUS_TABS, type StatusTab, type TaskView } from "@/lib/task-views"
import { type ListPage, useServerList } from "@/lib/use-server-list"
import { cn } from "@/lib/utils"

export type BrowserTask = GridTask & {
  assigneeId: string | null
  label: LabelLite | null
  completedAt: number | null
}

const STATUS_LABEL: Record<StatusTab, string> = { open: "Open", active: "In progress", done: "Completed", all: "All" }
const FRAME_TITLE: Record<StatusTab, string> = { open: "Open tasks", active: "In progress", done: "Completed", all: "All tasks" }
const VIEWS: { value: TaskView; label: string; icon: typeof Table2Icon }[] = [
  { value: "table", label: "Table", icon: Table2Icon },
  { value: "cards", label: "Cards", icon: LayoutGridIcon },
  { value: "date", label: "Date", icon: ListIcon },
  { value: "priority", label: "Priority", icon: FlagIcon },
]
const EVERYONE = "everyone"
const ANY_LABEL = "any"
const FRAME = "tasks-table"

// One project's tasks as a data table, or the same page as cards, grouped by date or grouped by priority. Filters live in the URL and change through the
// History API (setSearchParams); old links are rewritten on the first change (normalizeParams).
export function TaskBrowser({
  initial,
  projectId,
  members,
  inProject,
  labels,
  meId,
  today,
}: {
  initial: ListPage<BrowserTask> & { counts: StatusCounts } // the page the server rendered for the URL
  projectId: string
  /** The whole team, for names; `inProject` are the ones invited here. */
  members: MemberLite[]
  inProject: string[]
  labels: LabelLite[]
  meId: string
  today: string
}) {
  const search = useSearchParams()
  const taskId = search.get("task")
  const wide = useWide()
  const roomy = useRoomy()
  // Beside the right panel (always there from xl) the table keeps the columns that fit.
  const compact = roomy || (wide && !!(taskId || search.get("new")))
  const params = { ...readParams(search, meId), projectId }
  const { view, status, person, label, page } = params
  const { rows, counts, total, pending } = useServerList(initial, paramsKey(params), "/api/tasks")
  useClampPage(page, total, rows.length, pending)

  // Rewrite old ?view=mine style links before the first change, so they don't linger in the URL.
  const set = (updates: Record<string, string | null>, opts?: { replace?: boolean }) => {
    const q = normalizeParams(new URLSearchParams(window.location.search), meId)
    window.history.replaceState(null, "", q.size ? `?${q}` : window.location.pathname)
    setSearchParams(updates, opts)
  }
  const filtering = !!(params.q || person || label || status !== "all")
  const addTask = (
    <Button onClick={() => window.dispatchEvent(new Event(NEW_TASK_EVENT))}>
      <PlusIcon />
      Add task
    </Button>
  )
  const empty = filtering ? (
    <DataEmpty
      icon={<SearchXIcon />}
      title="No tasks match"
      description="Nothing here fits this search and these filters."
      action={
        <Button variant="outline" onClick={() => set({ q: null, person: null, label: null, status: null })}>
          Clear filters
        </Button>
      }
    />
  ) : (
    <DataEmpty
      icon={<ClipboardListIcon />}
      title="No tasks yet"
      description="Add the first task for this project, or press C anywhere."
      action={addTask}
    />
  )
  const pagination = (
    <DataPagination frameId={FRAME} page={page} total={total} onPage={(p) => set({ page: p > 1 ? String(p) : null })} />
  )

  return (
    <>
      <PageHead tone="info"
        icon={<ClipboardListIcon />}
        title="Tasks"
        count={total}
        description={view === "table" ? "Grouped by status. Drag to reorder." : "Overdue first, then by deadline."}
        actions={
          <>
            <SearchField className="basis-full sm:w-56 sm:flex-none sm:basis-auto" value={params.q} onChange={(q) => set({ q: q || null }, { replace: true })} placeholder="Search tasks and people" />
            <TaskViewMenu
              summary={[status !== "all" && STATUS_LABEL[status], person && (person === meId ? "Me" : members.find((m) => m.id === person)?.name), label && (labels.find((l) => l.id === label)?.name ?? "Deleted label")].filter(Boolean).join(", ")}
              choices={[
                {
                  label: "View",
                  value: view,
                  onChange: (v) => set({ view: v === "table" ? null : v }),
                  options: VIEWS.map(({ value, label, icon: Icon }) => ({ value, label: <><Icon />{label}</> })),
                },
                {
                  label: "Status",
                  value: status,
                  onChange: (s) => set({ status: s === "all" ? null : s }),
                  options: STATUS_TABS.map((s) => ({ value: s, label: STATUS_LABEL[s] })),
                },
                {
                  label: "Assignee",
                  value: person ?? EVERYONE,
                  onChange: (v) => set({ person: v === EVERYONE ? null : v }),
                  options: [
                    { value: EVERYONE, label: "Everyone" },
                    ...assignable(members, inProject, person ? [person] : []).sort((a, b) => Number(b.id === meId) - Number(a.id === meId)).map((m) => ({
                      value: m.id,
                      label: <><UserAvatar user={m} className="size-5 ring-0" />{m.id === meId ? "Me" : m.name}</>,
                    })),
                  ],
                },
                ...(labels.length
                  ? [
                      {
                        label: "Label",
                        value: label ?? ANY_LABEL,
                        onChange: (v: string) => set({ label: v === ANY_LABEL ? null : v }),
                        options: [{ value: ANY_LABEL, label: "Any label" }, ...labels.map((l) => ({ value: l.id, label: <LabelTag label={l} /> }))],
                      },
                    ]
                  : []),
              ]}
            />
            <ProjectPeople projectId={projectId} team={members} inProject={inProject} />
            {addTask}
          </>
        }
      />

      {/* A plain click on a task opens it in the panel; ⌘-click and the address still give the full page. */}
      <div
        data-task-list
        className="@container flex flex-col gap-6"
        onClickCapture={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
          const link = (e.target as HTMLElement).closest("a[href]")
          const id = link && taskIdFromHref(link.getAttribute("href") ?? "")
          if (!id) return
          e.preventDefault() // Next's Link sees this and doesn't navigate
          openTask(id)
        }}
      >
      {view === "table" || rows.length === 0 ? (
        <DataFrame id={FRAME} title={FRAME_TITLE[status]} total={total} pending={pending} footer={total > 0 && pagination}>
          {rows.length ? (
            <>
              {/* Phones get the same page as status groups of one-line rows; the table needs ~900px to read. */}
              <div className="hidden sm:block">
                <TaskTable tasks={rows} counts={counts} searching={!!params.q} members={members} inProject={inProject} sort={params} doneTab={status === "done"} selectedId={taskId} compact={compact} />
              </div>
              <StatusGroups tasks={rows} counts={counts} selectedId={taskId} className="sm:hidden" />
            </>
          ) : (
            empty
          )}
        </DataFrame>
      ) : (
        // The other views show the same page of rows their own way, with the same pagination under them.
        <div id={FRAME} aria-busy={pending} className="flex scroll-mt-6 flex-col gap-4">
          <div className={cn("transition-opacity duration-200", pending && "opacity-60")}>
            {view === "cards" ? (
              <TaskGrid tasks={rows} empty={null} selectedId={taskId} />
            ) : view === "priority" ? (
              <TaskPriorityTable tasks={rows} selectedId={taskId} />
            ) : (
              <DateGroups tasks={rows} done={status === "done"} today={today} selectedId={taskId} />
            )}
          </div>
          <div className="px-1">{pagination}</div>
        </div>
      )}
      </div>
    </>
  )
}

// The Date view: the page's tasks under Overdue, each deadline day, No deadline and Completed earlier.
function DateGroups({ tasks, done, today, selectedId }: { tasks: BrowserTask[]; done: boolean; today: string; selectedId: string | null }) {
  const groups = done ? [{ key: "done", title: "Completed", tasks }] : groupByDate(tasks, today)
  // No `layout` on the sheet: a size animation scales the card, and when a tab switch interrupts it the sections'
  // counter-scale falls out of step and stretches everything inside.
  return (
    <div className="flex flex-col gap-6 rounded-sheet bg-card p-3 shadow-sm sm:p-4">
      {groups.map((g) => (
        <motion.section key={g.key} layout="position" transition={spring}>
          <h2 className="flex items-baseline justify-between px-3 pt-2 pb-3 text-lg">
            {g.title}
            <span className="tabular text-sm text-muted-foreground">{g.tasks.length}</span>
          </h2>
          <TaskList tasks={g.tasks} selectedId={selectedId} />
        </motion.section>
      ))}
    </div>
  )
}

// The table's phone layout: each status as a heading over its tasks as compact rows (check, priority, title, deadline).
function StatusGroups({ tasks, counts, selectedId, className }: { tasks: BrowserTask[]; counts: StatusCounts; selectedId: string | null; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-5 p-2", className)}>
      {groupByStatus(tasks).map(({ status, tasks }) => (
        <section key={status} aria-labelledby={`group-${status}`} className="flex flex-col gap-2">
          <h3 id={`group-${status}`} className="flex items-center gap-2 px-2 text-sm">
            <StatusIcon status={status} />
            {STATUS[status].label}
            <span className="tabular text-muted-foreground">{counts[status] ?? tasks.length}</span>
          </h3>
          <TaskList tasks={tasks} compact narrow selectedId={selectedId} />
        </section>
      ))}
    </div>
  )
}
