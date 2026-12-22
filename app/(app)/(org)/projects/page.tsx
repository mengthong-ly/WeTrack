import type { Metadata } from "next"
import { Suspense } from "react"

import { Reveal } from "@/components/motion-bits"
import { ProjectTable } from "@/components/project-table"
import { summarize } from "@/lib/dashboard"
import { HEALTH, STATUS } from "@/lib/labels"
import { projectRows } from "@/lib/project-rows"
import { listProjects, listTasks, unreportedCounts } from "@/lib/queries"
import { todayISO } from "@/lib/schedule"
import { requireMember } from "@/lib/session"
import { assignedTo } from "@/lib/task-view"
import { greeting, longDate } from "@/lib/time"
import { cn } from "@/lib/utils"

export const metadata: Metadata = { title: "Projects" }

// Project selection mode's home and where everyone lands: your day in one line, then every project as a data table
// row to step into (task mode). Tasks are only ever worked on inside a project; meetings have their own page.
export default async function ProjectsPage() {
  const me = await requireMember()
  const today = todayISO()
  const [projects, tasks, unreported] = await Promise.all([listProjects(me.orgId), listTasks(me.orgId), unreportedCounts(me.orgId)])
  const s = summarize(
    tasks.filter((t) => assignedTo(t, me.user.id)),
    today
  )
  const facts = [
    { n: s.focus.length, label: "in progress" },
    { n: s.dueThisWeek, label: "due this week" },
    { n: s.overdue, label: "overdue", className: HEALTH.overdue.className },
    { n: s.blocked, label: "blocked", className: STATUS.blocked.className },
  ].filter((f, i) => i < 2 || f.n > 0)

  return (
    <Reveal className="flex flex-col gap-6">
      <Suspense>
        <ProjectTable
          greeting={
            <>
              {greeting()}, {me.user.name.split(" ")[0]}. {longDate()}
              {facts.map((f) => (
                <span key={f.label}>
                  <span aria-hidden> · </span>
                  <span className={cn("tabular text-foreground", f.n > 0 && f.className)}>{f.n}</span> {f.label}
                </span>
              ))}
            </>
          }
          projects={projectRows(projects, tasks, unreported, me.user.id, today)}
        />
      </Suspense>
    </Reveal>
  )
}
