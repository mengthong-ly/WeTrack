"use client"

import { CalendarIcon, FlagIcon, ListChecksIcon } from "lucide-react"
import { AnimatePresence, motion } from "motion/react"
import Link from "next/link"
import { useOptimistic, useTransition } from "react"
import { toast } from "sonner"

import { updateTask } from "@/app/actions"
import {
  PriorityChip,
  ProgressCircle,
  ProjectDot,
  StatusText,
  AvatarStack,
} from "@/components/bits"
import { spring } from "@/components/motion-bits"
import type { TaskPriority, TaskStatus } from "@/lib/db/enums"
import { formatDate, HEALTH, PRIORITY } from "@/lib/labels"
import type { Health } from "@/lib/schedule"
import { cn } from "@/lib/utils"
import { taskHref } from "@/lib/routes"

export type TaskCardData = {
  id: string
  title: string
  description: string | null
  status: TaskStatus
  priority: TaskPriority
  deadline: string | null
  progress: number
  health: Health
  projectId: string
  project: { name: string; color: string }
  assignee: { name: string; image: string | null } | null
  /** Everyone it's assigned to, the lead first. */
  assignees: { id: string; name: string; image: string | null }[]
  subtasks: { done: number; total: number }
}

export function TaskCard({
  task,
  index = 0,
  readOnly = false,
  compact = false,
  narrow = false,
  selected = false,
}: {
  task: TaskCardData
  index?: number
  readOnly?: boolean
  compact?: boolean
  // A compact row in a side column: title only, no project or status, so the title has room.
  narrow?: boolean
  /** The task open in the panel. */
  selected?: boolean
}) {
  const [, start] = useTransition()
  const [done, setDone] = useOptimistic(task.status === "completed")
  const health = HEALTH[done ? "done" : task.health]

  function toggle() {
    start(async () => {
      setDone(!done)
      const res = await updateTask(task.id, {
        status: done ? "in_progress" : "completed",
      })
      if (res.error) toast.error(res.error)
      else if (!done) toast.success(`Completed “${task.title}”`)
    })
  }

  const motionProps = {
    layout: true,
    initial: { opacity: 0, y: 10 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, scale: 0.97, transition: { duration: 0.18 } },
    transition: { ...spring, delay: Math.min(index, 8) * 0.035 },
  }
  const late = !done && (task.health === "overdue" || task.health === "due_soon")

  // One line per task, for the quieter "Up next" list under the task you're on.
  if (compact)
    return (
      <motion.li
        {...motionProps}
        className="group relative flex items-center gap-3 rounded-row bg-muted/60 py-2.5 pr-4 pl-3 transition-colors hover:bg-muted"
      >
        <Check done={done} readOnly={readOnly} onToggle={toggle} />
        <FlagIcon aria-label={PRIORITY[task.priority].label} className={cn("size-3.5 shrink-0 fill-current", PRIORITY[task.priority].className)} />
        {readOnly ? (
          <span className={cn("min-w-0 flex-1 truncate", done && "text-muted-foreground line-through decoration-foreground/30")}>{task.title}</span>
        ) : (
          <Link
            href={taskHref(task.projectId, task.id)}
            className={cn(
              "min-w-0 flex-1 truncate after:absolute after:inset-0 after:rounded-row",
              done && "text-muted-foreground line-through decoration-foreground/30"
            )}
          >
            {task.title}
          </Link>
        )}
        <span className={cn("hidden shrink-0 items-center gap-1.5 text-xs text-muted-foreground", !narrow && "sm:inline-flex")}>
          <ProjectDot color={task.project.color} />
          {task.project.name}
        </span>
        {task.deadline && (
          <span className={cn("shrink-0 text-xs text-muted-foreground tabular", late && health.className)}>
            {formatDate(task.deadline)}
          </span>
        )}
        <StatusText status={done ? "completed" : task.status} className={cn("hidden shrink-0 text-xs", !narrow && "sm:inline")} />
      </motion.li>
    )

  return (
    <motion.li
      {...motionProps}
      className={cn("group relative rounded-card bg-muted/80 p-4 transition-colors hover:bg-muted sm:p-5", selected && "task-selected")}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
        <PriorityChip priority={task.priority} />
        {task.deadline && (
          <span
            className={cn(
              "inline-flex items-center gap-1.5",
              !done && task.health !== "on_track" && health.className
            )}
          >
            <CalendarIcon className="size-4" />
            {formatDate(task.deadline)}
            {!done &&
              (task.health === "overdue" || task.health === "due_soon") && (
                <span className="font-medium">· {health.label}</span>
              )}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <ProjectDot color={task.project.color} />
          {task.project.name}
        </span>
        <AvatarStack users={task.assignees} className="ml-auto" />
      </div>

      <div className="mt-3 flex items-start gap-3">
        <Check done={done} readOnly={readOnly} onToggle={toggle} />
        <div className="min-w-0 flex-1">
          {readOnly ? (
            <span
              className={cn(
                "block text-lg leading-snug sm:text-xl",
                done &&
                  "text-muted-foreground line-through decoration-foreground/30"
              )}
            >
              {task.title}
            </span>
          ) : (
            <Link
              href={taskHref(task.projectId, task.id)}
              aria-current={selected || undefined}
              className={cn(
                "block text-lg leading-snug transition-colors after:absolute after:inset-0 after:rounded-card sm:text-xl",
                done &&
                  "text-muted-foreground line-through decoration-foreground/30"
              )}
            >
              {task.title}
            </Link>
          )}
          {task.description && (
            <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">
              {task.description}
            </p>
          )}
        </div>
      </div>

      {(task.subtasks.total > 0 ||
        task.status === "in_progress" ||
        task.status === "review" ||
        task.status === "blocked") &&
        !done && (
          <div className="mt-4 flex items-center gap-3 pl-9 text-xs text-muted-foreground">
            <ProgressCircle value={task.progress} />
            {task.subtasks.total > 0 && (
              <span className="inline-flex items-center gap-1">
                <ListChecksIcon className="size-3.5" />
                {task.subtasks.done}/{task.subtasks.total}
              </span>
            )}
            <StatusText status={task.status} className="ml-auto text-xs" />
          </div>
        )}
    </motion.li>
  )
}

// The round done checkbox, shared by the full card and the compact row.
function Check({ done, readOnly, onToggle }: { done: boolean; readOnly: boolean; onToggle: () => void }) {
  return (
    <>
    {readOnly ? (
      <span
        aria-hidden
        className={cn(
          "mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-[1.5px]",
          done
            ? "border-primary bg-primary text-primary-foreground"
            : "border-foreground/30"
        )}
      >
        {done && (
          <svg viewBox="0 0 24 24" className="size-3.5" fill="none">
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </span>
    ) : (
      <button
        type="button"
        onClick={onToggle}
        aria-label={done ? "Mark as not done" : "Mark as done"}
        aria-pressed={done}
        className="relative z-10 mt-0.5 grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-foreground/30 transition-colors hover:border-foreground/60 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        <motion.span
          className="absolute inset-0 rounded-full bg-primary"
          initial={false}
          animate={{ scale: done ? 1 : 0 }}
          transition={spring}
        />
        <motion.svg
          viewBox="0 0 24 24"
          className="relative size-3.5 text-primary-foreground"
          fill="none"
        >
          <motion.path
            d="M5 12.5l4.5 4.5L19 7.5"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={false}
            animate={{ pathLength: done ? 1 : 0 }}
            transition={{ duration: 0.25, delay: done ? 0.08 : 0 }}
          />
        </motion.svg>
      </button>
    )}
    </>
  )
}

export function TaskList({
  tasks,
  empty,
  readOnly,
  compact,
  narrow,
  selectedId,
}: {
  tasks: TaskCardData[]
  empty?: React.ReactNode
  readOnly?: boolean
  compact?: boolean
  narrow?: boolean
  selectedId?: string | null
}) {
  if (tasks.length === 0) return <>{empty}</>
  return (
    <motion.ul layout className={cn("relative flex flex-col", compact ? "gap-1.5" : "gap-2.5")}>
      <AnimatePresence mode="popLayout" initial={false}>
        {tasks.map((t, i) => (
          <TaskCard key={t.id} task={t} index={i} readOnly={readOnly} compact={compact} narrow={narrow} selected={t.id === selectedId} />
        ))}
      </AnimatePresence>
    </motion.ul>
  )
}
