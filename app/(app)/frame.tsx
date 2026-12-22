import { Suspense } from "react"

import { AppHeader, ProjectSwitcher, SwitcherSkeleton } from "@/components/app-sidebar"
import { Inbox } from "@/components/inbox"
import { ContentScroll } from "@/components/content-scroll"
import { MeetingBanner } from "@/components/meeting-banner"
import { TaskPanel } from "@/components/task-panel"
import { HeaderToolsSkeleton, PanelSkeleton } from "@/components/page-skeleton"
import { ProjectAside } from "@/components/project-aside"
import { SidebarInset } from "@/components/ui/sidebar"
import { UserMenu } from "@/components/user-menu"
import { hasCalendar } from "@/lib/google"
import { bannerMeetings, getProject, inbox, listMembers, listProjects, toProjectLite, upcomingMeetings } from "@/lib/queries"
import { requireMember } from "@/lib/session"
import { attachmentSrc } from "@/lib/utils"

const googleEnabled = !!process.env.GOOGLE_CLIENT_ID

// The coss.com frame, shared by both modes: `sidebar` beside an inset white panel whose header holds the
// sidebar toggle, the project switcher, search and the bell. `projectId` is the project in task mode, none in
// project selection mode. The pieces that need the signed-in user stream in on their own.
export function Frame({ sidebar, projectId, children }: { sidebar: React.ReactNode; projectId?: Promise<string>; children: React.ReactNode }) {
  return (
    <>
      {sidebar}
      {/* min-w-0: a wide row on a page (the Tasks filters) mustn't stretch the panel past the screen. */}
      <SidebarInset className="min-w-0 overflow-clip bg-background/50">
        <AppHeader
          switcher={
            projectId && (
              <Suspense fallback={<SwitcherSkeleton />}>
                <Switcher projectId={projectId} />
              </Suspense>
            )
          }
          tools={
            <Suspense fallback={<HeaderToolsSkeleton />}>
              <InboxMenu />
            </Suspense>
          }
        />
        {/* The one part that scrolls; the sidebar, header and right panel stay put. */}
        <div data-slot="content" className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-16">
            <div className="relative z-10">
              <Suspense>
                <Banner />
              </Suspense>
            </div>
            {children}
          </div>
          <Suspense>
            <ContentScroll />
          </Suspense>
        </div>
      </SidebarInset>
      {/* Beside the page card, not inside it: a column of its own when the URL asks for one. */}
      <Suspense fallback={<PanelSkeleton />}>
        <Panel projectId={projectId} />
      </Suspense>
    </>
  )
}

// The account row at the sidebar's foot.
export function Account() {
  return (
    <Suspense fallback={<HeaderToolsSkeleton />}>
      <AccountMenu />
    </Suspense>
  )
}

export function OrgName() {
  return (
    <Suspense>
      <TeamName />
    </Suspense>
  )
}

async function TeamName() {
  return (await requireMember()).orgName
}

async function Switcher({ projectId }: { projectId: Promise<string> }) {
  const me = await requireMember()
  const [list, current] = await Promise.all([listProjects(me.orgId), projectId])
  // An archived project still opens from its link; keep it in the switcher while you're in it.
  const archived = !list.some((p) => p.id === current) ? await getProject(me.orgId, current) : undefined
  const projects = archived ? [...list, archived] : list
  return (
    <ProjectSwitcher
      team={me.orgName}
      current={current}
      projects={projects.map(({ id, name, color, icon, logoId }) => ({ id, name, color, icon, logo: logoId && attachmentSrc(logoId) }))}
    />
  )
}

// With no task open, a project's Tasks page shows its team and links there.
// The lists are new arrays on every server render, which is how the panel knows to refetch.
async function Panel({ projectId }: { projectId?: Promise<string> }) {
  const me = await requireMember()
  const [projects, members, current] = await Promise.all([listProjects(me.orgId), listMembers(me.orgId), projectId])
  return (
    <TaskPanel
      projects={projects.map(toProjectLite)}
      members={members.map(({ id, name, image }) => ({ id, name, image }))}
      meId={me.user.id}
      aside={current && <ProjectAside projectId={current} />}
    />
  )
}

async function InboxMenu() {
  const me = await requireMember()
  return <Inbox initial={await inbox(me.user.id)} side="bottom" />
}

async function AccountMenu() {
  const me = await requireMember()
  const calendarConnected = await hasCalendar(me.user.id)
  return <UserMenu user={me.user} orgName={me.orgName} googleEnabled={googleEnabled} calendarConnected={calendarConnected} />
}

async function Banner() {
  const me = await requireMember()
  const soon = await upcomingMeetings(me.orgId, { email: me.user.email, userId: me.user.id, days: 1 })
  return <MeetingBanner meetings={bannerMeetings(soon, { userId: me.user.id, email: me.user.email, role: me.role })} />
}
