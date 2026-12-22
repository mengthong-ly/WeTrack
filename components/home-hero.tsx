import { ArchiveIcon, CheckIcon, UserPlusIcon, UsersIcon } from "lucide-react"
import Link from "next/link"

import { Button } from "@/components/coss/button"
import { Card } from "@/components/coss/card"

// The top of /projects: who you are, how the projects are doing, and the few places to go from here, beside the
// Phnom Penh skyline the sign-in page uses.
export function HomeHero({ title, summary, canInvite }: { title: string; summary: string; canInvite: boolean }) {
  return (
    <Card className="min-h-72 flex-row overflow-clip rounded-tile before:rounded-tile">
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-6 p-6 sm:p-10">
        <div className="flex flex-col gap-3">
          <h1 className="text-balance text-3xl font-light tracking-tight sm:text-5xl">{title}</h1>
          <p className="text-pretty text-muted-foreground sm:text-lg">{summary}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" render={<Link href="/team" />} className="rounded-full">
            {canInvite ? <UserPlusIcon /> : <UsersIcon />}
            {canInvite ? "Invite a teammate" : "Team"}
          </Button>
          <Button variant="ghost" render={<Link href="/archive" />} className="rounded-full">
            <ArchiveIcon />
            Archive
          </Button>
        </div>
      </div>
      <div
        aria-hidden
        className="w-2/5 shrink-0 bg-[url(/login/phnom-penh.webp)] bg-cover bg-center max-md:hidden dark:bg-[url(/login/phnom-penh-night.webp)]"
      />
    </Card>
  )
}

export type Step = { title: string; hint: string; href: string; done: boolean }

// A new team's first moves, in order. Gone once they're all done.
export function GetStartedSteps({ steps }: { steps: Step[] }) {
  const done = steps.filter((s) => s.done).length
  if (done === steps.length) return null
  return (
    <Card className="overflow-clip rounded-tile before:rounded-tile">
      <div className="flex items-baseline justify-between px-5 py-4">
        <h2 className="text-lg">Get started</h2>
        <p className="tabular text-sm text-muted-foreground">
          {done}/{steps.length}
          <span className="sr-only"> done</span>
        </p>
      </div>
      <ol>
        {steps.map((s, i) => (
          <li key={s.title} className="relative flex gap-3 border-t px-5 py-4 transition-colors has-[a:hover]:bg-muted">
            <span aria-hidden className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs text-muted-foreground">
              {s.done ? <CheckIcon className="size-3.5 text-success-foreground" /> : i + 1}
            </span>
            <span className="flex min-w-0 flex-col gap-0.5">
              {s.done ? (
                <span className="text-muted-foreground">
                  {s.title}
                  <span className="sr-only"> (done)</span>
                </span>
              ) : (
                <Link
                  href={s.href}
                  className="outline-none after:absolute after:inset-0 focus-visible:after:ring-3 focus-visible:after:ring-ring/50 focus-visible:after:ring-inset"
                >
                  {s.title}
                </Link>
              )}
              <span className="text-sm text-muted-foreground">{s.hint}</span>
            </span>
          </li>
        ))}
      </ol>
    </Card>
  )
}
