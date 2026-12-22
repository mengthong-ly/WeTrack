import { ArrowUpRightIcon, BrushIcon, GlobeIcon, PlusIcon, Settings2Icon } from "lucide-react"
import Link from "next/link"

import { UserAvatar } from "@/components/bits"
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

  return (
    <div className={cn("flex flex-col gap-4", className)}>
      <SideSection label="Team">
        {team.length ? (
          <ul>
            {team.map((p) => (
              <li key={p.id} className="flex min-h-13 items-center gap-3 px-2.5 py-1.5">
                <UserAvatar user={p} className="size-8 ring-0" />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-sm">{p.name}</span>
                  <span className="text-xs text-muted-foreground">{ROLE[p.role as keyof typeof ROLE] ?? p.role}</span>
                </span>
                <span className="tabular shrink-0 text-sm text-muted-foreground">
                  {p.tasks} {p.tasks === 1 ? "task" : "tasks"}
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
