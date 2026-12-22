import type { Metadata } from "next"
import { Suspense } from "react"

import { Reveal } from "@/components/motion-bits"
import { ProjectAside } from "@/components/project-aside"
import { TaskBrowser } from "@/components/task-browser"
import { PAGE_SIZE, pageOffset, toSearchParams } from "@/lib/paging"
import { listLabels, listMembers, pageTasks, projectMemberIds } from "@/lib/queries"
import { todayISO } from "@/lib/schedule"
import { requireMember } from "@/lib/session"
import { toBrowserTask } from "@/lib/task-view"
import { paramsKey, readParams } from "@/lib/task-views"

export const metadata: Metadata = { title: "Tasks" }

// A project's first page: its tasks, rendered for the filters in the URL (search, person, status, view, ?page=, the calendar's
// month). After that TaskBrowser changes the URL without a navigation and fetches /api/tasks for the new rows.
export default async function TasksPage({ params, searchParams }: PageProps<"/projects/[projectId]/tasks">) {
  const me = await requireMember()
  const today = todayISO()
  const { projectId } = await params
  const p = { ...readParams(toSearchParams(await searchParams), me.user.id), projectId }
  const [page, members, inProject, labels] = await Promise.all([
    pageTasks(me.orgId, p, today, pageOffset(p.page), PAGE_SIZE),
    listMembers(me.orgId),
    projectMemberIds(projectId),
    listLabels(me.orgId, projectId),
  ])

  return (
    <Reveal className="flex flex-col gap-6">
      <Suspense>
        <TaskBrowser
          initial={{ key: paramsKey(p), rows: page.rows.map((t) => toBrowserTask(t, today)), counts: page.counts, total: page.total }}
          projectId={projectId}
          members={members.map(({ id, name, image }) => ({ id, name, image }))}
          inProject={inProject}
          labels={labels}
          meId={me.user.id}
          today={today}
        />
      </Suspense>
      {/* From xl it's in the right panel instead, whose column `data-rest-panel` holds until it streams in. */}
      <div data-rest-panel className="xl:hidden">
        <ProjectAside projectId={projectId} className="rounded-xl bg-card p-3 shadow-sm" />
      </div>
    </Reveal>
  )
}
