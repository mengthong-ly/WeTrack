"use client"

// What the right panel shows: a task (?task=) or a new task's draft (?new=).

import type { Editor } from "@tiptap/react"
import { ArrowUpIcon, ChevronDownIcon, ChevronLeftIcon, ChevronUpIcon, LinkIcon, Maximize2Icon, MessageSquareQuoteIcon, Trash2Icon, VideoIcon, XIcon } from "lucide-react"
import { motion } from "motion/react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"
import { toast } from "sonner"

import { deleteTask, markTaskSeen, setFeedbackResolved, updateTask } from "@/app/actions"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { closePanel, DetailPanel, openTask, useNeighbours, usedKeyboard, usePanelKeys } from "@/components/detail-panel"
import { setSearchParams } from "@/components/data-table"
import { SideAction, SideSection } from "@/components/editor-tools"
import type { FeedbackItem } from "@/components/feedback"
import { ImageGallery } from "@/components/image-gallery"
import { MeetingList } from "@/components/meeting-list"
import { openNewMeeting } from "@/components/new-meeting-dialog"
import type { TaskDetailData } from "@/components/task-detail"
import { CaptureHint, Comments, EditableTitle, RichText, RoundCheck, type SaveTask, Subtasks, TaskFields, useTaskDraft } from "@/components/task-parts"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { uploadTo } from "@/lib/image"
import { plainText } from "@/lib/markdown"
import type { MemberLite, ProjectLite } from "@/lib/options"
import { blankTask, readDraft } from "@/lib/panel"
import type { MeetingItem } from "@/lib/queries"
import { feedbackHref, taskHref } from "@/lib/routes"
import { cn } from "@/lib/utils"

type Detail = { task: TaskDetailData; projects: ProjectLite[]; members: MemberLite[]; meetings: MeetingItem[]; feedback: FeedbackItem[] }
type Lists = { projects: ProjectLite[]; members: MemberLite[]; meId: string }

const TITLE = "text-lg"
const iconButton =
  "grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-[background-color,color,scale] hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"

// `projects` is a new array on every server render, which every action triggers (revalidatePath). The open task
// refetches when it changes, so edits made in the list show here.
export function TaskPanel({ projects, members, meId }: Lists) {
  const search = useSearchParams()
  const taskId = search.get("task")
  const draft = search.get("new")
  const open = !!(taskId || draft)
  // Kept while the panel fades out.
  const [shown, setShown] = useState({ taskId, draft })
  if (open && (shown.taskId !== taskId || shown.draft !== draft)) setShown({ taskId, draft })
  usePanelKeys(taskId, open)

  return (
    <DetailPanel open={open} label={shown.draft ? "New task" : "Task"} onClose={closePanel}>
      <div className="relative">
      {!shown.draft && <Arrows taskId={shown.taskId} />}
      {/* Keyed, so one task's fields, editor and fetch never carry into another; it only crossfades. */}
      <motion.div
        key={shown.draft ?? shown.taskId}
        initial={usedKeyboard() ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.12 }}
      >
        {shown.draft ? (
          <Draft preset={shown.draft} projects={projects} members={members} meId={meId} />
        ) : (
          shown.taskId && <LoadedTask taskId={shown.taskId} rev={projects} />
        )}
      </motion.div>
      </div>
    </DetailPanel>
  )
}

// Previous and next in the list, top left. Outside the keyed content, so a button keeps focus between tasks.
function Arrows({ taskId }: { taskId: string | null }) {
  const { previous, next } = useNeighbours(taskId)
  return (
    <div className="absolute top-0 left-0 z-10 flex">
      {[
        { id: previous, label: "Previous task", keys: "K", Icon: ChevronUpIcon },
        { id: next, label: "Next task", keys: "J", Icon: ChevronDownIcon },
      ].map(({ id, label, keys, Icon }) => (
        <Tooltip key={label}>
          <TooltipTrigger
            render={<button type="button" aria-label={label} disabled={!id} onClick={() => id && openTask(id)} className={cn(iconButton, "disabled:pointer-events-none disabled:opacity-40")} />}
          >
            <Icon className="size-4" />
          </TooltipTrigger>
          <TooltipContent>
            {label} ({keys})
          </TooltipContent>
        </Tooltip>
      ))}
    </div>
  )
}

function Head({ start, children, arrows }: { start: React.ReactNode; children?: React.ReactNode; arrows?: boolean }) {
  return (
    <div className="flex items-center gap-1">
      <div className={cn("min-w-0 flex-1 truncate text-sm text-muted-foreground", arrows && "pl-20")}>{start}</div>
      {children}
      <button type="button" aria-label="Close panel" onClick={closePanel} className={iconButton}>
        <XIcon className="size-4" />
      </button>
    </div>
  )
}

function LoadedTask({ taskId, rev }: { taskId: string; rev: unknown }) {
  const [data, setData] = useState<Detail | "missing" | "failed" | null>(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    const ctrl = new AbortController()
    fetch(`/api/tasks/${encodeURIComponent(taskId)}`, { signal: ctrl.signal })
      .then(async (r) => {
        if (r.status === 404) return setData("missing")
        if (!r.ok) throw new Error(`${r.status}`)
        setData(await r.json())
      })
      .catch((e: Error) => {
        if (e.name === "AbortError") return
        toast.error("Couldn't load the task. Try again.")
        setData((d) => d ?? "failed")
      })
    return () => ctrl.abort()
  }, [taskId, rev, retry])

  useEffect(() => {
    void markTaskSeen(taskId)
  }, [taskId])

  if (typeof data !== "object" || !data)
    return (
      <div className="flex flex-col gap-3">
        <Head arrows start={null} />
        {data === null ? (
          <div aria-busy className="flex flex-col gap-3 px-2">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-64 w-full rounded-row" />
          </div>
        ) : (
          <div className="rounded-card bg-muted/60 px-5 py-6 text-sm text-muted-foreground">
            {data === "missing" ? (
              "This task isn't here any more. Close the panel and pick another."
            ) : (
              <Button type="button" variant="secondary" className="rounded-full" onClick={() => { setData(null); setRetry((n) => n + 1) }}>
                Try again
              </Button>
            )}
          </div>
        )}
      </div>
    )

  return <Task data={data} change={(fn) => setData((d) => (typeof d === "object" && d ? fn(d) : d))} reload={() => setRetry((n) => n + 1)} />
}

function Task({ data, change, reload }: { data: Detail; change: (fn: (d: Detail) => Detail) => void; reload: () => void }) {
  const { task, projects, members, meetings, feedback } = data
  const [, start] = useTransition()
  const addRef = useRef<HTMLInputElement>(null)
  const parent = task.ancestors.at(-1)
  const href = taskHref(task.projectId, task.id)

  // Shown at once; the refetch after the action brings the derived facts (health, days left).
  const save: SaveTask = (patch) => {
    change((d) => ({ ...d, task: { ...d.task, ...(patch as Partial<TaskDetailData>) } }))
    start(async () => {
      const res = await updateTask(task.id, patch)
      if (!res.error) return
      toast.error(res.error)
      reload()
    })
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + href)
      toast.success("Link copied")
    } catch {
      toast.error("Couldn't copy the link. Open the full page and copy its address.")
    }
  }

  async function remove() {
    const also = task.subtasks.length ? " and everything under it" : ""
    if (!confirm(`Delete “${task.title}”${also}? This can't be undone.`)) return
    const res = await deleteTask(task.id)
    if (res.error) return void toast.error(res.error)
    toast.success("Task deleted")
    closePanel()
  }

  function resolve(id: string, resolved: boolean) {
    const set = (v: boolean) => change((d) => ({ ...d, feedback: d.feedback.map((f) => (f.id === id ? { ...f, resolved: v } : f)) }))
    set(resolved)
    start(async () => {
      const res = await setFeedbackResolved(id, resolved)
      if (!res.error) return
      toast.error(res.error)
      set(!resolved)
    })
  }

  return (
    <ImageGallery>
      <div className="flex flex-col gap-3">
        <Head
          arrows
          start={
            parent && (
              <button type="button" onClick={() => openTask(parent.id)} className="flex max-w-full items-center gap-1 rounded-md outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
                <ChevronLeftIcon className="size-4 shrink-0" />
                <span className="truncate">{parent.title}</span>
              </button>
            )
          }
        >
          <button type="button" aria-label="Copy link" onClick={copy} className={iconButton}>
            <LinkIcon className="size-4" />
          </button>
          <Link href={href} aria-label="Open full page" className={iconButton}>
            <Maximize2Icon className="size-4" />
          </Link>
        </Head>
        <div className="px-2">
          <EditableTitle value={task.title} onSave={(title) => save({ title })} className={TITLE} />
        </div>
        <SideSection label="Task">
          <TaskFields task={task} projects={projects} members={members} save={save} />
        </SideSection>
        <div className="px-2">
          <RichText
            aria-label="Description"
            defaultValue={task.description}
            placeholder="Add details, or type / for headings, checklists and images…"
            onBlur={(md) => md !== (task.description ?? "") && save({ description: md || null })}
            onImage={uploadTo}
            contentClassName="min-h-20 text-sm"
          />
        </div>
        <div className="px-2">
          <Subtasks taskId={task.id} projectId={task.projectId} subtasks={task.subtasks} addRef={addRef} onOpen={openTask} />
        </div>
        <Feedback items={feedback} projectId={task.projectId} taskId={task.id} onResolve={resolve} />
        <section aria-label="Comments" className="flex flex-col gap-2">
          <h2 className="px-2 pt-1 text-lg">
            Comments {task.commentTotal > 0 && <span className="tabular text-sm text-muted-foreground">{task.commentTotal}</span>}
          </h2>
          <Comments taskId={task.id} comments={task.comments} total={task.commentTotal} />
        </section>
        <SideSection label="Actions">
          <SideAction icon={VideoIcon} onClick={() => openNewMeeting({ title: task.title, taskId: task.id })}>Schedule meeting</SideAction>
          <SideAction icon={Trash2Icon} onClick={remove} destructive>Delete task</SideAction>
        </SideSection>
        {meetings.length > 0 && <MeetingList meetings={meetings} />}
      </div>
    </ImageGallery>
  )
}

function Feedback({ items, projectId, taskId, onResolve }: { items: FeedbackItem[]; projectId: string; taskId: string; onResolve: (id: string, resolved: boolean) => void }) {
  const open = items.filter((f) => !f.resolved).length
  return (
    <section aria-label="Feedback" className="mt-5 flex flex-col gap-2 px-2">
      <h2 className="text-lg">
        Feedback {open > 0 && <span className="tabular text-sm text-muted-foreground">{open} open</span>}
      </h2>
      {items.length > 0 && (
        <ul className="flex flex-col gap-2">
          {items.map((f) => {
            const text = plainText(f.body ?? "").trim() || "Screenshot"
            return (
              <li key={f.id} className="relative flex items-center gap-3 rounded-row bg-muted/60 px-4 py-3 transition-colors hover:bg-muted">
                <RoundCheck
                  checked={f.resolved}
                  label={f.resolved ? `Reopen “${text}”` : `Mark “${text}” fixed`}
                  onClick={() => onResolve(f.id, !f.resolved)}
                />
                <Link
                  href={feedbackHref(projectId, f.id)}
                  className={cn("min-w-0 flex-1 truncate text-sm outline-none after:absolute after:inset-0 after:rounded-row focus-visible:underline", f.resolved && "text-muted-foreground line-through decoration-foreground/30")}
                >
                  {text}
                </Link>
                {f.author && <span className="max-w-20 shrink-0 truncate text-xs text-muted-foreground">{f.author.name.split(" ")[0]}</span>}
              </li>
            )
          })}
        </ul>
      )}
      <Link
        href={`${feedbackHref(projectId)}/new?task=${taskId}`}
        className="flex h-10 items-center gap-3 rounded-row px-2.5 text-sm outline-none transition-colors hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <MessageSquareQuoteIcon className="size-4 text-muted-foreground" />
        Give feedback
      </Link>
    </section>
  )
}

// New task: the same panel before the task exists. Nothing is saved until Enter or "Add task".
function Draft({ preset, projects, members, meId }: Lists & { preset: string }) {
  const draft = useTaskDraft(blankTask(readDraft(preset), meId), { projects, members, meId })
  const body = useRef<Editor>(null)
  const addRef = useRef<HTMLInputElement>(null)
  const create = () =>
    draft.create(body.current && !body.current.isEmpty ? body.current.getMarkdown() : "", (id) =>
      setSearchParams({ new: null, task: id }, { replace: true })
    )

  if (projects.length === 0)
    return (
      <div className="flex flex-col gap-3">
        <Head start="New task" />
        <div className="rounded-card bg-muted/60 px-5 py-6 text-sm text-muted-foreground">Tasks live inside a project. Create a project first.</div>
      </div>
    )

  return (
    <div
      className="flex flex-col gap-3"
      onKeyDown={(e) => (e.metaKey || e.ctrlKey) && e.key === "Enter" && (e.preventDefault(), create())}
    >
      <Head start="New task" />
      <div className="px-2">
        <EditableTitle value="" onSave={() => {}} onDraft={draft.onTitle} onEnter={create} className={TITLE} />
        <CaptureHint captured={draft.captured} projects={projects} members={members} />
      </div>
      <SideSection label="Task">
        <TaskFields task={draft.task} projects={projects} members={members} save={draft.save} />
      </SideSection>
      <div className="px-2">
        <RichText
          aria-label="Description"
          placeholder="Add details, or type / for headings, checklists and images…"
          onImage={uploadTo}
          onReady={(e) => (body.current = e)}
          contentClassName="min-h-20 text-sm"
        />
        <Subtasks taskId="" projectId={draft.task.projectId} subtasks={draft.subtasks} addRef={addRef} onAdd={draft.addSubtask} />
      </div>
      <Button type="button" onClick={create} disabled={draft.creating} className="h-11 gap-2 rounded-full transition-[background-color,scale] active:scale-95">
        {draft.creating ? "Adding…" : "Add task"}
        {!draft.creating && <ArrowUpIcon className="size-4" />}
      </Button>
    </div>
  )
}
