"use client"

// What the right panel shows: a task (?task=), a new task's draft (?new=) or, on a project's Tasks page with neither,
// the project itself (`aside`).

import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"
import { motion } from "motion/react"
import dynamic from "next/dynamic"
import { usePathname, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"

import { closePanel, DetailPanel, openTask, useNeighbours, useRoomy, usedKeyboard, usePanelKeys } from "@/components/detail-panel"
import { Skeleton } from "@/components/ui/skeleton"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import type { MemberLite, ProjectLite } from "@/lib/options"
import { cn, whenIdle } from "@/lib/utils"

// A task's contents (fields, calendar, comments) load in idle time after the page, not with it: most pages open with
// no task showing. The placeholder is for the rare open that beats it.
const loadBody = () => import("@/components/task-panel-body")
const LoadedTask = dynamic(() => loadBody().then((m) => m.LoadedTask), { loading: () => <PanelLoading /> })
const Draft = dynamic(() => loadBody().then((m) => m.Draft), { loading: () => <PanelLoading /> })

export type Lists = { projects: ProjectLite[]; members: MemberLite[]; meId: string }

export const iconButton =
  "grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none transition-[background-color,color,scale] hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"

// `projects` is a new array on every server render, which every action triggers (revalidatePath). The open task
// refetches when it changes, so edits made in the list show here.
export function TaskPanel({ projects, members, meId, aside }: Lists & { aside?: React.ReactNode }) {
  const search = useSearchParams()
  const taskId = search.get("task")
  const draft = search.get("new")
  const open = !!(taskId || draft)
  const roomy = useRoomy()
  const onTasks = /^\/projects\/[^/]+\/tasks$/.test(usePathname())
  const home = !open && roomy && onTasks && !!aside
  // Kept while the panel fades out.
  const [shown, setShown] = useState({ taskId, draft })
  if ((open || home) && (shown.taskId !== taskId || shown.draft !== draft)) setShown({ taskId, draft })
  usePanelKeys(taskId, open)
  useEffect(() => whenIdle(() => void loadBody()), [])

  return (
    <DetailPanel open={open || home} resting={!shown.draft && !shown.taskId} label={shown.draft ? "New task" : shown.taskId ? "Task" : "Project"} onClose={closePanel}>
      <div className="relative">
      {!shown.draft && shown.taskId && <Arrows taskId={shown.taskId} />}
      {/* Keyed, so one task's fields, editor and fetch never carry into another; it only crossfades. */}
      <motion.div
        key={shown.draft ?? shown.taskId ?? "project"}
        initial={usedKeyboard() ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.12 }}
      >
        {shown.draft ? (
          <Draft preset={shown.draft} projects={projects} members={members} meId={meId} />
        ) : shown.taskId ? (
          <LoadedTask taskId={shown.taskId} rev={projects} />
        ) : (
          aside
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

export const PanelLoading = () => (
  <div aria-busy className="flex flex-col gap-3 px-2">
    <Skeleton className="h-7 w-3/4" />
    <Skeleton className="h-64 w-full rounded-row" />
  </div>
)
