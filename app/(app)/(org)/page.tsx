import type { Metadata } from "next"
import { Suspense } from "react"

import { GetStartedSteps, HomeHero } from "@/components/home-hero"
import { Reveal } from "@/components/motion-bits"
import { ProjectGrid } from "@/components/project-grid"
import { projectRows } from "@/lib/project-rows"
import { listMembers, listProjects, listTasks, unreportedCounts } from "@/lib/queries"
import { CREATE_PROJECT_HREF, tasksHref } from "@/lib/routes"
import { todayISO } from "@/lib/schedule"
import { requireMember } from "@/lib/session"
import { greeting, longDate } from "@/lib/time"

export const metadata: Metadata = { title: "Home" }

// Where you land, about projects only: how they're doing, the first steps while a team is new, then each project as a
// card to step into.
export default async function Home() {
  const me = await requireMember()
  const today = todayISO()
  const [projects, tasks, members, unreported] = await Promise.all([
    listProjects(me.orgId),
    listTasks(me.orgId),
    listMembers(me.orgId),
    unreportedCounts(me.orgId),
  ])
  const summaries = projectRows(projects, tasks, unreported, me.user.id, today)
  const late = summaries.filter((p) => p.overdue > 0).length
  const summary = !summaries.length
    ? "Start a project for each client or piece of work."
    : late
      ? `${late} of ${summaries.length} ${summaries.length === 1 ? "project has" : "projects have"} overdue work.`
      : "No project has overdue work."
  const canInvite = me.role !== "member"
  const steps = [
    { title: "Create a project", hint: "One for each client or piece of work.", href: CREATE_PROJECT_HREF, done: projects.length > 0 },
    {
      title: "Add a task",
      hint: "Tasks live inside a project.",
      href: projects[0] ? tasksHref(projects[0].id) : CREATE_PROJECT_HREF,
      done: tasks.length > 0,
    },
    ...(canInvite
      ? [{ title: "Invite a teammate", hint: "Share your team's join code.", href: "/team", done: members.length > 1 }]
      : []),
  ]

  return (
    <div className="flex flex-col gap-8">
      <Reveal>
        <HomeHero
          title={`${greeting()}, ${me.user.name.split(" ")[0]}`}
          summary={`${me.orgName}, ${longDate()}. ${summary}`}
          canInvite={canInvite}
        />
      </Reveal>
      <Reveal index={1} className="empty:hidden">
        <GetStartedSteps steps={steps} />
      </Reveal>
      <Reveal index={2}>
        <Suspense>
          <ProjectGrid projects={summaries} />
        </Suspense>
      </Reveal>
    </div>
  )
}
