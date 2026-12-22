"use client"

// The parts of a task that the full task page (task-detail.tsx) and the right panel (task-panel.tsx) share.

import type { Editor } from "@tiptap/react"
import {
  CalendarIcon,
  CircleDashedIcon,
  FlagIcon,
  FolderIcon,
  GaugeIcon,
  ListTreeIcon,
  PlusIcon,
  RocketIcon,
  SendIcon,
  ShapesIcon,
  SparklesIcon,
  TagIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"
import { format } from "date-fns"
import { AnimatePresence, motion } from "motion/react"
import dynamic from "next/dynamic"
import Link from "next/link"
import { useOptimistic, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { addComment, addSubtask, createTask, updateTask } from "@/app/actions"
import { AssigneePicker } from "@/components/assignee-picker"
import { AvatarStack, LabelTag, LoadMore, ProgressCircle, ProjectDot, StatusIcon, StatusText, UserAvatar } from "@/components/bits"
import { SideProp } from "@/components/editor-tools"
import { spring } from "@/components/motion-bits"
import { Pick } from "@/components/pick"
import type { TaskDetailData } from "@/components/task-detail"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import type { TaskPriority, TaskStatus, TaskType } from "@/lib/db/enums"
import { uploadTo } from "@/lib/image"
import { formatDate, HEALTH, PRIORITY, RELEASE_STAGE, STATUS } from "@/lib/labels"
import { memberIdsOf, type MemberLite, priorityOptions, type ProjectLite, statusOptions, typeOptions } from "@/lib/options"
import { assignable, assigneesAfterMove } from "@/lib/project-people"
import { type Captured, parseCapture } from "@/lib/quick-capture"
import { taskHref } from "@/lib/routes"
import { useFeed } from "@/lib/use-server-list"
import { cn } from "@/lib/utils"

// Tiptap loads after the page; until then read-only text shows as written. `loading` also
// gives it its own Suspense boundary: without one, the first editor on a page hides everything up to the nearest one.
export const RichText = dynamic(() => import("@/components/rich-text").then((m) => m.RichText), { loading: () => <div className="h-6" /> })

// Local state that follows the server: an edit made elsewhere (the list, the panel) replaces what's shown.
function useSynced<T>(value: T) {
  const [local, setLocal] = useState(value)
  const [seen, setSeen] = useState(value)
  if (value !== seen) {
    setSeen(value)
    setLocal(value)
  }
  return [local, setLocal] as const
}

const NO_LABEL = "none"

export type SaveTask = (patch: Parameters<typeof updateTask>[1]) => void

// A task before it exists: edits stay here (sub-tasks queued) until `create`. Nothing is saved earlier, because
// createTask notifies the assignee and writes the activity log.
export function useTaskDraft(initial: TaskDetailData, { projects, members, meId }: { projects: ProjectLite[]; members: MemberLite[]; meId: string }) {
  const [task, setTask] = useState(initial)
  const [queued, setQueued] = useState<string[]>([])
  const [captured, setCaptured] = useState<Captured>({ title: "" })
  const [creating, startCreate] = useTransition()

  // Moving the draft to another project keeps only the people who are in that one, and drops the label (it was the old project's).
  const move = (t: TaskDetailData, projectId: string) => {
    const assigneeIds = assigneesAfterMove(t.assigneeIds, memberIdsOf(projects, projectId) ?? t.assigneeIds)
    return { ...t, projectId, labelId: null, assigneeIds, assigneeId: assigneeIds[0] ?? null }
  }
  const save: SaveTask = (patch) => setTask((t) => ({ ...(patch.projectId ? move(t, patch.projectId) : t), ...patch }))

  // Quick capture: "#project @person due fri !urgent" in the new title fills the fields as you type.
  // Only fields whose token changed are applied, so picking a value by hand afterwards sticks.
  function onTitle(text: string) {
    // "@person" finds only the project's people, so the project in the title is read first.
    const ctx = { projects, members, meId, today: format(new Date(), "yyyy-MM-dd") }
    const inProject = memberIdsOf(projects, parseCapture(text, ctx).projectId ?? task.projectId)
    const next = parseCapture(text, { ...ctx, members: assignable(members, inProject) })
    const patch: Partial<TaskDetailData> = { title: text }
    if (next.projectId && next.projectId !== captured.projectId) patch.projectId = next.projectId
    if (next.assigneeId && next.assigneeId !== captured.assigneeId) { patch.assigneeId = next.assigneeId; patch.assigneeIds = [next.assigneeId] }
    if (next.priority && next.priority !== captured.priority) patch.priority = next.priority
    if (next.deadline && next.deadline !== captured.deadline) patch.deadline = next.deadline
    setTask((t) => ({ ...(patch.projectId ? move(t, patch.projectId) : t), ...patch }))
    setCaptured(next)
  }

  function create(description: string, done: (id: string) => void) {
    if (creating) return
    const title = (captured.title || task.title).trim()
    if (!title) return void toast.error("Give the task a title.")
    if (!task.projectId) return void toast.error("Pick a project for this task.")
    startCreate(async () => {
      const res = await createTask({
        title,
        description,
        projectId: task.projectId,
        assigneeId: task.assigneeIds[0] ?? null,
        assigneeIds: task.assigneeIds,
        labelId: task.labelId,
        type: task.type,
        priority: task.priority,
        status: task.status,
        progress: task.status === "completed" ? 100 : task.progress,
        startDate: task.startDate,
        deadline: task.deadline,
      })
      if (res.error || !res.id) {
        toast.error(res.error ?? "Couldn't add the task.")
        return
      }
      for (const t of queued) await addSubtask(res.id, t)
      toast.success("Task added")
      done(res.id)
    })
  }

  return {
    task,
    save,
    captured,
    creating,
    onTitle,
    create,
    /** The queued titles as sub-task rows. */
    subtasks: queued.map((title, i) => ({ id: `tmp-${i}`, title, status: "not_started" as const, priority: "normal" as const, deadline: null, assignees: [], subtasks: 0 })),
    addSubtask: (title: string) => setQueued((q) => [...q, title]),
  }
}

// What quick capture read from the title, or how to use it.
export function CaptureHint({ captured, projects, members }: { captured: Captured; projects: ProjectLite[]; members: MemberLite[] }) {
  const picked = [
    captured.projectId && projects.find((p) => p.id === captured.projectId)?.name,
    captured.assigneeId && members.find((m) => m.id === captured.assigneeId)?.name.split(" ")[0],
    captured.deadline && `Due ${formatDate(captured.deadline)}`,
    captured.priority && PRIORITY[captured.priority].label,
  ].filter(Boolean) as string[]
  return (
    <p className="mt-2 flex min-h-6 flex-wrap items-center gap-1.5 text-xs text-muted-foreground" aria-live="polite">
      {picked.length ? (
        <>
          <SparklesIcon className="size-3.5" />
          Picked up
          {picked.map((p) => (
            <span key={p} className="rounded-full bg-muted px-2 py-0.5 text-foreground">{p}</span>
          ))}
        </>
      ) : (
        <>Type <Token>#project</Token> <Token>@person</Token> <Token>due fri</Token> <Token>!urgent</Token> to fill the fields</>
      )}
    </p>
  )
}

function Token({ children }: { children: React.ReactNode }) {
  return <code className="rounded-md bg-muted px-1.5 py-0.5 font-sans text-foreground/80">{children}</code>
}

// The round checkbox (sub-tasks, feedback points).
export function RoundCheck({ checked, label, ...props }: { checked: boolean; label: string } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      aria-label={label}
      aria-pressed={checked}
      className={cn(
        "relative z-10 grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] outline-none transition-[background-color,border-color,scale] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-90",
        checked ? "border-primary bg-primary text-primary-foreground" : "border-foreground/30 hover:border-foreground/60"
      )}
    >
      {checked && (
        <svg viewBox="0 0 24 24" className="size-3" fill="none">
          <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  )
}

// `onDraft` (a new task) reports every keystroke and Enter moves on to the description, as in a document.
export function EditableTitle({
  value,
  onSave,
  onDraft,
  onEnter,
  className = "text-4xl sm:text-5xl",
}: {
  value: string
  onSave: (v: string) => void
  onDraft?: (v: string) => void
  onEnter?: () => void
  className?: string
}) {
  const [draft, setDraft] = useSynced(value)
  return (
    <textarea
      aria-label="Task title"
      value={draft}
      rows={1}
      autoFocus={!!onDraft}
      placeholder={onDraft && "What needs doing?"}
      onChange={(e) => {
        const v = e.target.value.replace(/\n/g, "")
        setDraft(v)
        onDraft?.(v)
      }}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.metaKey || e.ctrlKey) return
        e.preventDefault()
        if (onEnter) onEnter()
        else e.currentTarget.blur()
      }}
      onBlur={() => {
        if (onDraft) return
        const next = draft.trim()
        if (!next) return setDraft(value)
        if (next !== value) onSave(next)
      }}
      className={cn("field-sizing-content w-full resize-none overflow-hidden bg-transparent leading-tight font-light tracking-tight outline-none placeholder:text-muted-foreground/60", className)}
    />
  )
}

// shadcn's date picker (Popover + single Calendar), as a ghost trigger like the panel's `Pick`s. Saves yyyy-MM-dd.
export function DateInput({ value, onSave, "aria-label": label }: { value: string | null; onSave: (v: string | null) => void; "aria-label": string }) {
  const [date, setDate] = useSynced(value)
  const [open, setOpen] = useState(false)
  const day = date ? new Date(`${date}T00:00:00`) : undefined
  const set = (v: string | null) => {
    setDate(v)
    setOpen(false)
    if (v !== value) onSave(v)
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <div className="flex min-w-0 items-center">
        <PopoverTrigger
          aria-label={label}
          data-empty={!date}
          render={<Button variant="ghost" className="h-9 rounded-full px-2.5 font-normal tabular hover:bg-card data-[empty=true]:text-muted-foreground" />}
        >
          {formatDate(date, true) ?? "Pick a date"}
        </PopoverTrigger>
        {date && (
          <button
            type="button"
            aria-label={`Clear ${label.toLowerCase()}`}
            onClick={() => set(null)}
            className="grid size-7 place-items-center rounded-full text-muted-foreground transition-[background-color,color,scale] hover:bg-card hover:text-foreground active:scale-90"
          >
            <XIcon className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverContent align="start" className="w-auto rounded-tile p-3">
        <Calendar
          mode="single"
          selected={day}
          defaultMonth={day}
          onSelect={(d) => set(d ? format(d, "yyyy-MM-dd") : null)}
          className="p-1 [--cell-size:--spacing(9)] sm:[--cell-size:--spacing(10)]"
        />
      </PopoverContent>
    </Popover>
  )
}

function ProgressSlider({ value, disabled, onSave }: { value: number; disabled?: boolean; onSave: (v: number) => void }) {
  const [v, setV] = useSynced(value)
  return (
    <div className="flex w-full max-w-72 min-w-0 items-center gap-3">
      <input
        type="range"
        min={0}
        max={100}
        step={5}
        value={disabled ? 100 : v}
        disabled={disabled}
        aria-label="Progress"
        onChange={(e) => setV(Number(e.target.value))}
        onPointerUp={() => v !== value && onSave(v)}
        onKeyUp={() => v !== value && onSave(v)}
        className="h-1.5 min-w-0 flex-1 cursor-pointer appearance-none rounded-full bg-foreground/10 accent-primary disabled:cursor-not-allowed"
      />
      <ProgressCircle value={disabled ? 100 : v} className="size-5" />
    </div>
  )
}

// The task's fields, edited in place in the side panel's Info tab.
export function TaskFields({
  task,
  projects,
  members,
  save,
}: {
  task: TaskDetailData
  projects: ProjectLite[]
  members: MemberLite[]
  save: SaveTask
}) {
  const labels = projects.find((p) => p.id === task.projectId)?.labels ?? []
  return (
    <>
      <SideProp icon={CalendarIcon} label="Deadline">
        <div className="flex flex-wrap items-center gap-3">
          <DateInput aria-label="Deadline" value={task.deadline} onSave={(deadline) => save({ deadline })} />
          {task.health !== "no_deadline" && task.health !== "done" && (
            <span className={cn("text-xs", HEALTH[task.health].className)}>
              {HEALTH[task.health].label}
              {task.daysLeft !== null && task.daysLeft >= 0 && ` · ${task.daysLeft === 0 ? "today" : `${task.daysLeft}d left`}`}
            </span>
          )}
        </div>
      </SideProp>
      <SideProp icon={CalendarIcon} label="Start">
        <DateInput aria-label="Start date" value={task.startDate} onSave={(startDate) => save({ startDate })} />
      </SideProp>
      <SideProp icon={FolderIcon} label="Project">
        <Pick
          variant="ghost"
          aria-label="Project"
          placeholder="Pick a project"
          value={task.projectId || null}
          onChange={(projectId) => save({ projectId })}
          options={projects.map((p) => ({
            value: p.id,
            label: (
              <span className="flex items-center gap-2">
                <ProjectDot color={p.color} />
                {p.name}
              </span>
            ),
          }))}
        />
      </SideProp>
      <SideProp icon={FlagIcon} label="Priority">
        <Pick
          variant="ghost"
          aria-label="Priority"
          className={PRIORITY[task.priority].className}
          value={task.priority}
          onChange={(v) => save({ priority: v as TaskPriority })}
          options={priorityOptions}
        />
      </SideProp>
      <SideProp icon={TagIcon} label="Label">
        {labels.length ? (
          <Pick
            variant="ghost"
            aria-label="Label"
            value={task.labelId ?? NO_LABEL}
            onChange={(v) => save({ labelId: v === NO_LABEL ? null : v })}
            options={[
              { value: NO_LABEL, label: <span className="text-muted-foreground">No label</span> },
              ...labels.map((l) => ({ value: l.id, label: <LabelTag label={l} /> })),
            ]}
          />
        ) : (
          <span className="text-muted-foreground">None yet. Add labels in the sidebar.</span>
        )}
      </SideProp>
      <SideProp icon={UsersIcon} label="Assigned">
        <AssigneePicker
          className="-ml-2.5 w-auto min-w-0 max-w-full"
          members={members}
          inProject={memberIdsOf(projects, task.projectId)}
          value={task.assigneeIds}
          onChange={(assigneeIds) => save({ assigneeIds })}
        />
      </SideProp>
      <SideProp icon={CircleDashedIcon} label="Status">
        <Pick
          variant="ghost"
          aria-label="Status"
          className={STATUS[task.status].className}
          value={task.status}
          onChange={(v) => save({ status: v as TaskStatus })}
          options={statusOptions.map((o) => ({
            ...o,
            label: (
              <span className="flex items-center gap-2">
                <StatusIcon status={o.value} />
                {o.label}
              </span>
            ),
          }))}
        />
      </SideProp>
      <SideProp icon={GaugeIcon} label="Progress">
        <ProgressSlider
          value={task.status === "completed" ? 100 : task.progress}
          disabled={task.status === "completed"}
          onSave={(progress) => save({ progress })}
        />
      </SideProp>
      <SideProp icon={ShapesIcon} label="Type">
        <Pick
          variant="ghost"
          aria-label="Type"
          value={task.type}
          onChange={(v) => save({ type: v as TaskType })}
          options={typeOptions}
        />
      </SideProp>
      <SideProp icon={RocketIcon} label="Release">
        {task.release ? (
          <span>
            {task.release.version} · {RELEASE_STAGE[task.release.stage]}
            <span className="block text-xs text-muted-foreground">
              Staging {formatDate(task.release.stagingActual ?? task.release.stagingPlanned) ?? "—"} · Production{" "}
              {formatDate(task.release.prodActual ?? task.release.prodPlanned) ?? "—"}
            </span>
          </span>
        ) : (
          <span className="text-muted-foreground">Not in a release yet</span>
        )}
      </SideProp>
    </>
  )
}

// Direct children as full tasks: tick to complete (optimistic), open for everything else. Adding one makes a
// real task under this one, in its project.
export function Subtasks({
  taskId,
  subtasks,
  addRef,
  onAdd,
  onOpen,
  projectId,
}: {
  /** The parent's project: sub-tasks are always in it. */
  projectId: string
  /** In the panel: a plain click opens the sub-task there instead of its page. */
  onOpen?: (id: string) => void
  taskId: string
  subtasks: TaskDetailData["subtasks"]
  addRef: React.RefObject<HTMLInputElement | null>
  /** A task not saved yet: keep the title to add once it exists. */
  onAdd?: (title: string) => void
}) {
  const [, start] = useTransition()
  const [items, apply] = useOptimistic(
    subtasks,
    (state, action: { type: "toggle"; id: string } | { type: "add"; title: string }) => {
      if (action.type === "toggle")
        return state.map((s) => (s.id === action.id ? { ...s, status: s.status === "completed" ? ("not_started" as const) : ("completed" as const) } : s))
      return [...state, { id: `tmp-${state.length}`, title: action.title, status: "not_started" as const, priority: "normal" as const, deadline: null, assignees: [], subtasks: 0 }]
    }
  )
  // Titles added here. When the saved row (real id) replaces its optimistic "tmp-" row, it mounts in place
  // instead of fading in while the tmp row fades out, which read as a flicker.
  const [added, setAdded] = useState<string[]>([])
  const enter = (s: { id: string; title: string }) =>
    !s.id.startsWith("tmp-") && added.includes(s.title) ? false : { opacity: 0, y: 6 }
  const done = items.filter((s) => s.status === "completed").length

  const run = (fn: () => Promise<{ error?: string }>, optimistic: Parameters<typeof apply>[0]) =>
    start(async () => {
      apply(optimistic)
      const res = await fn()
      if (res.error) toast.error(res.error)
    })

  return (
    <section aria-label="Sub-tasks" className="mt-8 flex flex-col gap-2">
      <h2 className="flex items-baseline justify-between text-lg">
        Sub-tasks
        {items.length > 0 && (
          <span className="tabular text-sm text-muted-foreground">
            {done}/{items.length} done
          </span>
        )}
      </h2>
      <ul className="relative flex flex-col gap-2">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((s) => {
            const isDone = s.status === "completed"
            const tmp = s.id.startsWith("tmp-")
            return (
              <motion.li
                key={s.id}
                layout
                initial={enter(s)}
                animate={{ opacity: 1, y: 0 }}
                // A tmp row is swapped for the saved one, so it leaves at once; real rows fade and shrink.
                exit={tmp ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: 0.97, transition: { duration: 0.18 } }}
                transition={spring}
                className="relative flex items-center gap-3 rounded-row bg-muted/60 px-4 py-3 transition-colors hover:bg-muted"
              >
                <RoundCheck
                  checked={isDone}
                  disabled={tmp}
                  label={isDone ? `Mark “${s.title}” not done` : `Mark “${s.title}” done`}
                  onClick={() => run(() => updateTask(s.id, { status: isDone ? "not_started" : "completed" }), { type: "toggle", id: s.id })}
                />
                {tmp ? (
                  <span className="min-w-0 flex-1 truncate text-base">{s.title}</span>
                ) : (
                  <Link
                    href={taskHref(projectId, s.id)}
                    onClick={(e) => {
                      if (!onOpen || e.metaKey || e.ctrlKey || e.shiftKey) return
                      e.preventDefault()
                      onOpen(s.id)
                    }}
                    className={cn(
                      "min-w-0 flex-1 truncate text-base outline-none after:absolute after:inset-0 after:rounded-row focus-visible:underline",
                      isDone && "text-muted-foreground line-through decoration-foreground/30"
                    )}
                  >
                    {s.title}
                  </Link>
                )}
                <span className="flex shrink-0 items-center gap-3 text-xs text-muted-foreground">
                  {s.subtasks > 0 && (
                    <span className="inline-flex items-center gap-1 tabular" title="Sub-tasks under it">
                      <ListTreeIcon className="size-3.5" />
                      {s.subtasks}
                    </span>
                  )}
                  {!isDone && s.status !== "not_started" && <StatusText status={s.status} className="text-xs max-sm:hidden" />}
                  {s.deadline && <span className="tabular max-sm:hidden">{formatDate(s.deadline)}</span>}
                  {s.assignees.length > 0 && <AvatarStack users={s.assignees} />}
                </span>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
      <form
        action={(form) => {
          const title = String(form.get("title") ?? "").trim()
          if (!title) return
          addRef.current!.value = ""
          if (onAdd) return onAdd(title)
          setAdded((a) => [...a, title])
          run(() => addSubtask(taskId, title), { type: "add", title })
        }}
      >
        <label className="flex h-12 items-center gap-3 rounded-row border border-dashed border-foreground/15 px-4 text-muted-foreground transition-colors focus-within:border-foreground/30">
          <PlusIcon className="size-4 shrink-0" />
          <input
            ref={addRef}
            name="title"
            placeholder="Add a sub-task and press Enter"
            aria-label="New sub-task"
            className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground"
          />
        </label>
      </form>
    </section>
  )
}

// Oldest first, like a conversation: the latest page comes with the task, earlier ones load on demand.
export function Comments({ taskId, comments, total }: { taskId: string; comments: TaskDetailData["comments"]; total: number }) {
  const feed = useFeed(comments, total, `/api/tasks/${taskId}/comments`)
  const [pending, start] = useTransition()
  const editor = useRef<Editor>(null)
  function send() {
    const body = editor.current?.isEmpty ? "" : (editor.current?.getMarkdown().trim() ?? "")
    if (!body || pending) return
    start(async () => {
      const res = await addComment(taskId, body)
      if (res.error) toast.error(res.error)
      else editor.current?.commands.clearContent()
    })
  }
  return (
    <div className="flex flex-col gap-3">
      <LoadMore
        left={feed.left}
        pending={feed.pending}
        onClick={feed.more}
        label="Show earlier comments"
        className="bg-card shadow-sm ring-0 backdrop-blur-none"
      />
      <ul className="flex flex-col gap-3">
        {feed.rows.toReversed().map((c) => (
          <motion.li key={c.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
            <UserAvatar user={c.author ?? { name: "?" }} className="size-8 ring-0" />
            <div className="min-w-0 flex-1 rounded-row rounded-tl-md bg-card px-4 py-3 shadow-sm">
              <p className="text-xs text-muted-foreground">
                <span className="text-foreground">{c.author?.name ?? "Former member"}</span> ·{" "}
                {new Date(c.createdAt).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </p>
              <RichText editable={false} defaultValue={c.body} className="mt-1" contentClassName="text-base" />
            </div>
          </motion.li>
        ))}
        {feed.rows.length === 0 && <li className="px-1 text-sm text-muted-foreground">No comments yet.</li>}
      </ul>
      <div className="flex items-end gap-2 rounded-panel bg-card p-1.5 pl-5 shadow-sm ring-1 ring-foreground/5">
        <RichText
          aria-label="Comment"
          placeholder="Write a comment"
          onImage={uploadTo}
          onSubmit={send}
          onReady={(e) => (editor.current = e)}
          className="min-w-0 flex-1 py-2"
          contentClassName="max-h-80 overflow-y-auto text-sm"
        />
        <button
          type="button"
          onClick={send}
          disabled={pending}
          aria-label="Send comment"
          title="Send (⌘↵)"
          className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-[opacity,scale] hover:opacity-90 active:scale-95 disabled:opacity-50"
        >
          <SendIcon className="size-4" />
        </button>
      </div>
    </div>
  )
}
