import { ArrowUpRightIcon, BrushIcon, GlobeIcon, PlusIcon, Settings2Icon } from "lucide-react"
import Link from "next/link"

import { UserAvatar } from "@/components/bits"
import { Badge } from "@/components/coss/badge"
import { Meter, MeterIndicator, MeterTrack } from "@/components/coss/meter"
import { SideSection } from "@/components/editor-tools"
import { listProjectLinks, projectTeam } from "@/lib/queries"
import { linkHost } from "@/lib/link"
import { editProjectHref } from "@/lib/routes"
import { requireMember } from "@/lib/session"
import { cn } from "@/lib/utils"

const ROLE = { owner: "Owner", admin: "Admin", member: "Member" } as const
const row =
  "flex min-h-11 items-center gap-3 rounded-row px-2.5 py-1.5 text-sm outline-none transition-[background-color,scale] hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-99"

// The project beside its task list, while no task is open: who is in it, with how many of its tasks each one has, and
// its links. The right panel shows it from `xl`; below that it follows the list on the page.
export async function ProjectAside({ projectId, className }: { projectId: string; className?: string }) {
  const me = await requireMember()
  const [team, links] = await Promise.all([projectTeam(me.orgId, projectId), listProjectLinks(me.orgId, projectId)])
  const max = meterMax(team)

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <SideSection label="Team">
        {team.length ? (
          <ul>
            {team.map((p) => (
              <li key={p.id} className="flex min-h-13 items-center gap-3 px-2.5 py-2">
                <UserAvatar user={p} className="size-8 ring-0" />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-sm">{p.name}</span>
                    {p.role !== "member" && (
                      <Badge variant="outline" className="shrink-0 text-muted-foreground">
                        {ROLE[p.role as keyof typeof ROLE] ?? p.role}
                      </Badge>
                    )}
                    <span className="tabular ms-auto shrink-0 text-xs text-muted-foreground">
                      {p.tasks} {p.tasks === 1 ? "task" : "tasks"}
                    </span>
                  </span>
                  {/* Who carries the project, at a glance: each bar against the same scale. */}
                  <Meter value={p.tasks} max={max} aria-label={`${p.name}'s share of the project's tasks`}>
                    <MeterTrack className="h-1 rounded-full">
                      <MeterIndicator className="rounded-full bg-primary" />
                    </MeterTrack>
                  </Meter>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-2.5 py-3 text-sm text-muted-foreground">Nobody is in this project yet. Use Invite to add people.</p>
        )}
      </SideSection>

      <SideSection label="Links">
        {links.map((l) => {
          const Icon = l.kind === "design" ? BrushIcon : GlobeIcon
          return (
            <a key={l.id} href={l.url} target="_blank" rel="noopener noreferrer" className={row}>
              <Icon className="size-4 shrink-0 text-muted-foreground" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate">{l.title}</span>
                <span className="truncate text-xs text-muted-foreground">{linkHost(l.url)}</span>
              </span>
              <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground" />
              <span className="sr-only">(opens in a new tab)</span>
            </a>
          )
        })}
        <Link href={editProjectHref(projectId)} className={cn(row, "text-muted-foreground hover:text-foreground")}>
          {links.length ? <Settings2Icon className="size-4 shrink-0" /> : <PlusIcon className="size-4 shrink-0" />}
          {links.length ? "Edit links" : "Add a link"}
        </Link>
      </SideSection>
    </div>
  )
}

// The scale every person's load bar is drawn against.
// Everyone's tasks added up, so a bar is that person's share. A task with two assignees counts for both, so shares
// can add to more than 100%. Never 0, so an empty project still draws empty bars.
function meterMax(team: { tasks: number }[]): number {
  return Math.max(1, team.reduce((sum, p) => sum + p.tasks, 0))
}
