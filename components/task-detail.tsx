"use client"

import type { Editor } from "@tiptap/react"
import { ArrowUpIcon, CalendarIcon, MessageSquareQuoteIcon, PlusIcon, Trash2Icon, VideoIcon } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useRef, useTransition } from "react"
import { toast } from "sonner"

import { deleteTask, markTaskSeen, updateTask } from "@/app/actions"
import { AvatarStack, Crumbs, ProjectDot, StatusText } from "@/components/bits"
import { FocusLayout, PanelToggle, SideAction, SideSection, Tuned } from "@/components/editor-tools"
import { ImageGallery } from "@/components/image-gallery"
import { MeetingList } from "@/components/meeting-list"
import { openNewMeeting } from "@/components/new-meeting-dialog"
import { CaptureHint, Comments, EditableTitle, RichText, type SaveTask, Subtasks, TaskFields, useTaskDraft } from "@/components/task-parts"
import { Button } from "@/components/ui/button"
import { useCloseRoute } from "@/components/workspace-drawer"
import type { TaskPriority, TaskStatus, TaskType } from "@/lib/db/enums"
import { uploadTo } from "@/lib/image"
import { formatDate, HEALTH, PRIORITY, STATUS } from "@/lib/labels"
import type { MemberLite, ProjectLite } from "@/lib/options"
import { feedbackHref, taskHref, tasksHref } from "@/lib/routes"
import type { MeetingItem } from "@/lib/queries"
import type { Health, ReleaseStage } from "@/lib/schedule"
import { cn } from "@/lib/utils"

export type TaskDetailData = {
  id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  type: TaskType
  progress: number
  startDate: string | null
  deadline: string | null
  projectId: string
  /** The lead assignee. */
  assigneeId: string | null
  /** Everyone it is assigned to, the lead first. */
  assigneeIds: string[]
  health: Health
  daysLeft: number | null
  createdAt: string
  release: {
    version: string
    stage: ReleaseStage
    stagingPlanned: string | null
    stagingActual: string | null
    prodPlanned: string | null
    prodActual: string | null
  } | null
  /** Parents above this task, root first. */
  ancestors: { id: string; title: string }[]
  /** The whole family from the root down, in reading order, for the contents column. */
  family: { id: string; title: string; status: TaskStatus; depth: number }[]
  /** Direct children, oldest first. `subtasks` is how many they have under them. */
  subtasks: {
    id: string
    title: string
    status: TaskStatus
    priority: TaskPriority
    deadline: string | null
    assignees: { id: string; name: string; image: string | null }[]
    subtasks: number
  }[]
  /** The latest page, newest first. */
  comments: { id: string; body: string; createdAt: string; author: { name: string; image: string | null } | null }[]
  commentTotal: number
}

export function TaskDetail({
  task: saved,
  projects,
  members,
  meetings,
  inPanel = false,
  draft,
}: {
  task: TaskDetailData
  projects: ProjectLite[]
  members: MemberLite[]
  meetings: MeetingItem[]
  /** Shown in the workspace's side sheet: after a delete, go back to the workspace. */
  inPanel?: boolean
  /** The New task page: `task` is a blank preset, edits stay local until "Add task" creates it. */
  draft?: { meId: string }
}) {
  const router = useRouter()
  // Opening a saved task marks it seen for you, so Home stops listing it.
  useEffect(() => {
    if (!draft) void markTaskSeen(saved.id)
  }, [draft, saved.id])
  // In a workspace drawer, Back and Delete close the drawer (it slides out, then goes back).
  const back = useCloseRoute() ?? router.back
  const [, start] = useTransition()
  const local = useTaskDraft(saved, { projects, members, meId: draft?.meId ?? "" })
  const task = draft ? local.task : saved
  const save: SaveTask = draft
    ? local.save
    : (patch) =>
        start(async () => {
          const res = await updateTask(saved.id, patch)
          if (res.error) toast.error(res.error)
        })
  const { captured, creating } = local
  const body = useRef<Editor>(null)
  const project = projects.find((p) => p.id === task.projectId)
  const assignees = task.assigneeIds.map((id) => members.find((m) => m.id === id)).filter((m) => !!m)
  const addRef = useRef<HTMLInputElement>(null)

  async function remove() {
    const also = task.subtasks.length ? " and everything under it" : ""
    if (!confirm(`Delete “${task.title}”${also}? This can't be undone.`)) return
    const res = await deleteTask(task.id)
    if (res.error) return toast.error(res.error)
    toast.success("Task deleted")
    const parent = task.ancestors.at(-1)
    if (inPanel) back()
    else router.push(parent ? taskHref(task.projectId, parent.id) : tasksHref(task.projectId))
  }

  // The new task's page takes this one's place, so Back skips the empty form.
  const create = () =>
    local.create(body.current && !body.current.isEmpty ? body.current.getMarkdown() : "", (id) => router.replace(taskHref(task.projectId, id)))

  if (draft && projects.length === 0)
    return (
      <div className="rounded-card bg-muted/60 px-5 py-6 text-sm text-muted-foreground">
        Tasks live inside a project or client. Create a project first.
        <Button className="mt-4 flex w-fit rounded-full" nativeButton={false} render={<Link href="/projects" />}>
          Go to projects
        </Button>
      </div>
    )

  return (
    // In the workspace sheet there's no app chrome to hide, and the page behind keeps its own.
    <div
      data-focus={inPanel ? undefined : ""}
      className="flex flex-col gap-6"
      onKeyDown={(e) => draft && (e.metaKey || e.ctrlKey) && e.key === "Enter" && (e.preventDefault(), create())}
    >
      <div className="flex items-center justify-between gap-2">
        <Crumbs
          onBack={back}
          trail={[
            { href: tasksHref(task.projectId), label: "Tasks" },
            ...task.ancestors.map((a) => ({ href: taskHref(task.projectId, a.id), label: a.title })),
          ]}
          current={draft ? "New task" : task.title}
        />
        <div className="flex shrink-0 items-center gap-2">
          {draft && (
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <kbd className={kbd}>⌘</kbd>
              <kbd className={kbd}>↵</kbd>
              to add
            </span>
          )}
          <PanelToggle />
          {draft && (
            <Button
              type="button"
              onClick={create}
              className="h-11 gap-2 rounded-full px-5 transition-[background-color,scale] active:scale-95"
              disabled={creating}
            >
              {creating ? "Adding…" : "Add task"}
              {!creating && <ArrowUpIcon className="size-4" />}
            </Button>
          )}
        </div>
      </div>

      <ImageGallery>
      <FocusLayout
        contents={task.family.length > 1 && <Contents family={task.family} current={task.id} />}
        side={
          <>
            <SideSection label="Task">
              <TaskFields task={task} projects={projects} members={members} save={save} />
            </SideSection>
            <SideSection label="Actions">
              <SideAction icon={PlusIcon} onClick={() => addRef.current?.focus()}>Add sub-task</SideAction>
              {!draft && (
                <>
                  <SideAction icon={MessageSquareQuoteIcon} onClick={() => router.push(`${feedbackHref(task.projectId)}/new?task=${task.id}`)}>Give feedback</SideAction>
                  <SideAction icon={VideoIcon} onClick={() => openNewMeeting({ title: task.title, taskId: task.id })}>Schedule meeting</SideAction>
                  <SideAction icon={Trash2Icon} onClick={remove} destructive>Delete task</SideAction>
                </>
              )}
            </SideSection>
            {meetings.length > 0 && (
              <section aria-label="Meetings" className="flex flex-col gap-2">
                <h2 className="px-2 pt-1 text-xs text-muted-foreground">Meetings</h2>
                <MeetingList meetings={meetings} />
              </section>
            )}
            {!draft && <p className="px-2 pt-1 text-xs text-muted-foreground">Created {formatDate(task.createdAt.slice(0, 10), true)}</p>}
          </>
        }
        tabs={draft ? [] : [
          {
            key: "comments",
            label: task.commentTotal ? `Comments ${task.commentTotal}` : "Comments",
            content: <Comments key={task.id} taskId={task.id} comments={task.comments} total={task.commentTotal} />,
          },
        ]}
      >
        {/* The task as one document: title, its facts in a quiet line, the description, then its sub-tasks. */}
        <article className="flex flex-col rounded-tile bg-card px-5 py-6 shadow-sm sm:px-10 sm:py-9">
          {draft ? (
            <EditableTitle value="" onSave={() => {}} onDraft={local.onTitle} onEnter={() => body.current?.commands.focus("start")} />
          ) : (
            <EditableTitle value={task.title} onSave={(title) => save({ title })} />
          )}
          <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {project && (
              <span className="inline-flex items-center gap-1.5">
                <ProjectDot color={project.color} />
                {project.name}
              </span>
            )}
            <StatusText status={task.status} />
            {task.priority !== "normal" && <span className={PRIORITY[task.priority].className}>{PRIORITY[task.priority].label}</span>}
            {assignees.length > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <AvatarStack users={assignees} className="-space-x-1" />
                {assignees.map((a) => a.name).join(", ")}
              </span>
            )}
            {task.deadline && (
              <span className={cn("inline-flex items-center gap-1.5 tabular", task.health !== "done" && task.health !== "on_track" && HEALTH[task.health].className)}>
                <CalendarIcon className="size-3.5" />
                Due {formatDate(task.deadline)}
              </span>
            )}
          </p>
          {draft && <CaptureHint captured={captured} projects={projects} members={members} />}
          <div className="mt-6 mb-6 h-px bg-foreground/5" />
          <Tuned>
            <RichText
              aria-label="Description"
              defaultValue={task.description}
              placeholder="Add details, or type / for headings, checklists and images…"
              onBlur={(md) => md !== (task.description ?? "") && save({ description: md || null })}
              onImage={uploadTo}
              onReady={(e) => (body.current = e)}
              contentClassName="min-h-40 text-base"
            />
          </Tuned>
          {draft ? (
            <Subtasks taskId="" projectId={task.projectId} subtasks={local.subtasks} addRef={addRef} onAdd={local.addSubtask} />
          ) : (
            <Subtasks taskId={task.id} projectId={task.projectId} subtasks={task.subtasks} addRef={addRef} />
          )}
        </article>
      </FocusLayout>
      </ImageGallery>
    </div>
  )
}

// Left column on wide screens: the task's family as an outline, like a document's table of contents.
function Contents({ family, current }: { family: TaskDetailData["family"]; current: string }) {
  const { projectId } = useParams<{ projectId: string }>() // a task's family is all in its project
  return (
    <nav aria-label="Contents" className="flex flex-col gap-0.5">
      <h2 className="px-3 pb-1 text-xs text-muted-foreground">Contents</h2>
      {family.map((f) => {
        const here = f.id === current
        return (
          <Link
            key={f.id}
            href={taskHref(projectId, f.id)}
            aria-current={here ? "page" : undefined}
            style={{ paddingLeft: `${0.75 + f.depth * 1}rem` }}
            className={cn(
              "flex h-9 items-center gap-2.5 rounded-row pr-3 text-sm outline-none transition-[background-color,color,scale] focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-97",
              here ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:bg-card/60 hover:text-foreground"
            )}
          >
            <span aria-hidden className={cn("size-2 shrink-0 rounded-full bg-current", STATUS[f.status].className, f.status === "not_started" && "bg-transparent ring-1 ring-current")} />
            <span className={cn("truncate", f.status === "completed" && "line-through decoration-foreground/30")}>{f.title}</span>
          </Link>
        )
      })}
    </nav>
  )
}

const kbd = "grid h-5 min-w-5 place-items-center rounded-md bg-muted px-1 font-sans text-[11px] text-foreground"
