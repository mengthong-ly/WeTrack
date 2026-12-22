"use client"

import { UserPlusIcon } from "lucide-react"
import { useOptimistic, useTransition } from "react"
import { toast } from "sonner"

import { setProjectMember } from "@/app/actions"
import { AvatarStack, UserAvatar } from "@/components/bits"
import { Button } from "@/components/coss/button"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuGroup, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import type { MemberLite } from "@/lib/options"

// Who is in the project, and the menu that invites them: the whole team in one steady list, a tick on everyone who's
// in. It decides who tasks can go to; everyone on the team still sees the project.
export function ProjectPeople({ projectId, team, inProject }: { projectId: string; team: MemberLite[]; inProject: string[] }) {
  const [, start] = useTransition()
  const [ids, set] = useOptimistic(inProject, (all, [id, invited]: [string, boolean]) => (invited ? [...all, id] : all.filter((x) => x !== id)))
  const people = team.filter((m) => ids.includes(m.id))

  const change = (id: string, invited: boolean) =>
    start(async () => {
      set([id, invited])
      const res = await setProjectMember(projectId, id, invited)
      if (res.error) toast.error(res.error)
    })

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="outline" />}
        aria-label={`${people.length} ${people.length === 1 ? "person" : "people"} in this project. Invite people`}
      >
        {people.length > 0 ? <AvatarStack users={people} max={4} className="-ml-1" /> : <UserPlusIcon />}
        Invite
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="max-w-64 font-normal">Tick who works on this project. Tasks here can only go to them.</DropdownMenuLabel>
          {team.map((m) => (
            <DropdownMenuCheckboxItem key={m.id} checked={ids.includes(m.id)} onCheckedChange={(on) => change(m.id, on)}>
              <UserAvatar user={m} className="size-5 ring-0" />
              {m.name}
            </DropdownMenuCheckboxItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
