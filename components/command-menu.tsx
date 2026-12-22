"use client"

import {
  BoxIcon,
  CalendarDaysIcon,
  CornerDownLeftIcon,
  FolderIcon,
  SparklesIcon,
  ListChecksIcon,
  type LucideIcon,
  MessageSquareQuoteIcon,
  MoonIcon,
  PlusIcon,
  SearchIcon,
  SendIcon,
  SunIcon,
  UserIcon,
  UsersIcon,
  VideoIcon,
} from "lucide-react"
import { useTheme } from "next-themes"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

import { ProjectDot, UserAvatar } from "@/components/bits"
import { openNewMeeting } from "@/components/new-meeting-dialog"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import type { TaskPriority, TaskStatus } from "@/lib/db/enums"
import { STATUS } from "@/lib/labels"
import type { MemberLite, ProjectLite } from "@/lib/options"
import type { TaskIndexRow } from "@/lib/queries"
import { feedbackHref, highlightsHref, projectHref, projectIdFromPath, taskHref, tasksHref, updatesHref } from "@/lib/routes"
import { cn } from "@/lib/utils"

// Fired by C, the sidebar's New task, ⌘K and panels; NewTaskHost opens the New task page with the detail as its preset.
export const NEW_TASK_EVENT = "wetrack:new-task"
// The header's search button opens the one CommandMenu with this.
export const SEARCH_EVENT = "wetrack:search"
// Fields a caller can fill in before the page opens (a priority group's "Add task", a 3D station's "New task").
// `projectId` picks the project; without one, NewTaskHost uses the project you're in.
export type NewTaskPreset = { priority?: TaskPriority; status?: TaskStatus; projectId?: string; assigneeId?: string; labelId?: string }

type Item = {
  id: string
  group: string
  label: string
  hint?: React.ReactNode
  icon: React.ReactNode
  keywords?: string
  run: () => void
}

const kbd = "grid h-5 min-w-5 place-items-center rounded-md bg-muted px-1 font-sans text-[11px] text-foreground"
const icon = (Icon: LucideIcon) => <Icon className="size-4 text-muted-foreground" />

// ⌘K / Ctrl+K anywhere: jump to a page, task, project or person, or run an action.
export function CommandMenu({
  tasks,
  projects,
  members,
  meId,
}: {
  tasks: TaskIndexRow[]
  projects: ProjectLite[]
  members: MemberLite[]
  meId: string
}) {
  const router = useRouter()
  // The project you're in (task mode): its pages and filters join the list. None while picking a project.
  const here = projectIdFromPath(usePathname())
  const { resolvedTheme, setTheme } = useTheme()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const list = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key?.toLowerCase() === "k") {
        e.preventDefault()
        setOpen((o) => !o)
      }
    }
    const onSearch = () => setOpen(true)
    window.addEventListener("keydown", onKey)
    window.addEventListener(SEARCH_EVENT, onSearch)
    return () => {
      window.removeEventListener("keydown", onKey)
      window.removeEventListener(SEARCH_EVENT, onSearch)
    }
  }, [])

  const items = useMemo<Item[]>(() => {
    const go = (href: string) => () => router.push(href)
    const inProject = (items: Item[]) => (here ? items : [])
    return [
      ...inProject([
        { id: "new", group: "Actions", label: "New task", icon: icon(PlusIcon), hint: <kbd className={kbd}>C</kbd>, run: () => window.dispatchEvent(new Event(NEW_TASK_EVENT)) },
        { id: "give-feedback", group: "Actions", label: "Give feedback", icon: icon(MessageSquareQuoteIcon), keywords: "review notes screenshots", run: go(here ? `${feedbackHref(here)}/new` : "/projects") },
      ]),
      { id: "meeting", group: "Actions", label: "New meeting", icon: icon(VideoIcon), keywords: "schedule google meet call", run: () => openNewMeeting() },
      ...inProject([{ id: "mine", group: "Actions", label: "My open tasks", icon: icon(UserIcon), run: go(tasksHref(here ?? "", `person=${meId}&status=open`)) }]),
      {
        id: "theme",
        group: "Actions",
        label: resolvedTheme === "dark" ? "Switch to light mode" : "Switch to dark mode",
        icon: icon(resolvedTheme === "dark" ? SunIcon : MoonIcon),
        keywords: "theme dark light",
        run: () => setTheme(resolvedTheme === "dark" ? "light" : "dark"),
      },
      ...inProject([
        { id: "tasks", group: "Go to", label: "Tasks", icon: icon(ListChecksIcon), keywords: "list project home", run: go(tasksHref(here ?? "")) },
        { id: "highlights", group: "Go to", label: "Highlights", icon: icon(SparklesIcon), keywords: "posts feed blog news", run: go(highlightsHref(here ?? "")) },
        { id: "feedback", group: "Go to", label: "Feedback", icon: icon(MessageSquareQuoteIcon), keywords: "review notes screenshots", run: go(feedbackHref(here ?? "")) },
        { id: "updates", group: "Go to", label: "Client updates", icon: icon(SendIcon), keywords: "report client", run: go(updatesHref(here ?? "")) },
      ]),
      { id: "projects", group: "Go to", label: "All projects", icon: icon(FolderIcon), keywords: "clients pick switch", run: go("/projects") },
      { id: "workspace", group: "Go to", label: "Workspace", icon: icon(BoxIcon), keywords: "3d overview", run: go("/workspace") },
      { id: "meetings", group: "Go to", label: "Meetings", icon: icon(CalendarDaysIcon), keywords: "calls google meet", run: go("/meetings") },
      { id: "team", group: "Go to", label: "Team", icon: icon(UsersIcon), keywords: "workload people", run: go("/team") },
      ...projects.map((p) => ({
        id: `p-${p.id}`,
        group: "Projects",
        label: p.name,
        icon: <ProjectDot color={p.color} className="mx-1" />,
        run: go(projectHref(p.id)),
      })),
      // In a project a person filters its tasks; while picking a project, the Team page shows everyone's load.
      ...members.map((m) => ({
        id: `m-${m.id}`,
        group: "People",
        label: m.id === meId ? `${m.name} (me)` : m.name,
        icon: <UserAvatar user={m} className="size-5 ring-0" />,
        run: go(here ? tasksHref(here, `person=${m.id}`) : "/team"),
      })),
      ...tasks.map((t) => ({
        id: `t-${t.id}`,
        group: "Tasks",
        label: t.title,
        keywords: t.projectName,
        icon: <ProjectDot color={t.projectColor} className="mx-1" />,
        hint: <span className={cn("text-xs", STATUS[t.status].className)}>{STATUS[t.status].label}</span>,
        run: go(taskHref(t.projectId, t.id)),
      })),
    ]
  }, [tasks, projects, members, meId, router, resolvedTheme, setTheme, here])

  const q = query.trim().toLowerCase()
  const shown = useMemo(() => {
    if (!q) return items.filter((i) => i.group !== "Tasks" && i.group !== "People").slice(0, 12)
    const words = q.split(/\s+/)
    const hits = items.filter((i) => {
      const hay = `${i.label} ${i.keywords ?? ""}`.toLowerCase()
      return words.every((w) => hay.includes(w))
    })
    // Keep groups together and cap the long ones.
    const capped: Item[] = []
    for (const g of ["Actions", "Go to", "Projects", "People", "Tasks"]) {
      capped.push(...hits.filter((i) => i.group === g).slice(0, g === "Tasks" ? 8 : 5))
    }
    return capped
  }, [items, q])

  const current = Math.min(active, Math.max(shown.length - 1, 0))

  function choose(i: Item | undefined) {
    if (!i) return
    setOpen(false)
    i.run()
  }

  useEffect(() => {
    list.current?.querySelector(`[data-index="${current}"]`)?.scrollIntoView({ block: "nearest" })
  }, [current])

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o)
          if (!o) {
            setQuery("")
            setActive(0)
          }
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="top-[12vh] translate-y-0 gap-0 overflow-hidden rounded-tile p-0 sm:max-w-xl"
        >
          <DialogTitle className="sr-only">Search and commands</DialogTitle>
          <div className="flex items-center gap-3 px-5 pt-4 pb-3">
            <SearchIcon className="size-5 shrink-0 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault()
                  setActive((current + 1) % Math.max(shown.length, 1))
                } else if (e.key === "ArrowUp") {
                  e.preventDefault()
                  setActive((current - 1 + shown.length) % Math.max(shown.length, 1))
                } else if (e.key === "Enter") {
                  e.preventDefault()
                  choose(shown[current])
                }
              }}
              role="combobox"
              aria-expanded
              aria-controls="command-list"
              aria-activedescendant={shown[current] ? `cmd-${shown[current].id}` : undefined}
              placeholder="Find a task, project or person…"
              className="h-10 w-full min-w-0 bg-transparent text-xl font-light tracking-tight outline-none placeholder:text-muted-foreground"
            />
          </div>
          <div ref={list} id="command-list" role="listbox" className="max-h-[min(26rem,60vh)] overflow-y-auto px-2 pb-2">
            {shown.length === 0 && (
              <p className="px-4 py-10 text-center text-sm text-muted-foreground">No matches. Try a project or a person’s name.</p>
            )}
            {shown.map((item, i) => (
              <div key={item.id}>
                {item.group !== shown[i - 1]?.group && (
                  <p className="px-3 pt-3 pb-1.5 text-xs text-muted-foreground">{item.group}</p>
                )}
                <div
                  id={`cmd-${item.id}`}
                  data-index={i}
                  role="option"
                  aria-selected={i === current}
                  onMouseMove={() => i !== current && setActive(i)}
                  onClick={() => choose(item)}
                  className={cn(
                    "flex h-11 cursor-pointer items-center gap-3 rounded-row px-3 text-sm",
                    i === current && "bg-muted"
                  )}
                >
                  <span className="grid w-5 shrink-0 place-items-center">{item.icon}</span>
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  {item.hint}
                  {i === current && <CornerDownLeftIcon className="size-3.5 shrink-0 text-muted-foreground" />}
                </div>
              </div>
            ))}
          </div>
          <div className="hidden items-center gap-4 border-t border-foreground/5 px-5 py-3 text-xs text-muted-foreground sm:flex">
            <span className="flex items-center gap-1.5"><kbd className={kbd}>↑</kbd><kbd className={kbd}>↓</kbd> to move</span>
            <span className="flex items-center gap-1.5"><kbd className={kbd}>↵</kbd> to open</span>
            <span className="flex items-center gap-1.5"><kbd className={kbd}>esc</kbd> to close</span>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
