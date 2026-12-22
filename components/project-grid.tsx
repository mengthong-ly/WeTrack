"use client"

import { BlocksIcon, SearchXIcon } from "lucide-react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"

import { ProgressCircle, ProjectIcon } from "@/components/bits"
import { Button } from "@/components/coss/button"
import { Card } from "@/components/coss/card"
import { DataEmpty, FilterTabs, SearchField, setSearchParams, TabCount, Toolbar, ToolbarEnd } from "@/components/data-table"
import { NewProject } from "@/components/new-project"
import { ProjectMenu } from "@/components/project-menu"
import { ClientUpdatesLink, type ProjectRow } from "@/components/project-table"
import { HEALTH, PROJECT_HEALTH } from "@/lib/labels"
import { byAttention } from "@/lib/project-order"
import { projectHref } from "@/lib/routes"
import { cn } from "@/lib/utils"

export type ProjectSummary = ProjectRow & { description: string | null }

type Filter = "all" | "yours" | "overdue"
const FILTERS: Record<Filter, (p: ProjectSummary) => boolean> = {
  all: () => true,
  yours: (p) => p.yours > 0,
  overdue: (p) => p.overdue > 0,
}

// Every project as a card that steps into it, the ones needing attention first. Search (?q=) and the filter
// (?show=yours|overdue) live in the URL; every project is already here, so filtering never waits.
export function ProjectGrid({ projects }: { projects: ProjectSummary[] }) {
  const search = useSearchParams()
  const q = search.get("q")?.trim() ?? ""
  const filter = (search.get("show") as Filter) in FILTERS ? (search.get("show") as Filter) : "all"
  const shown = projects.filter((p) => FILTERS[filter](p) && p.name.toLowerCase().includes(q.toLowerCase())).sort(byAttention)

  return (
    <section aria-labelledby="projects-heading" className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="projects-heading" className="flex items-baseline gap-2 text-lg">
          Your projects
          <span className="tabular text-sm text-muted-foreground">{projects.length}</span>
        </h2>
        <Link href="/projects" className="text-sm text-muted-foreground hover:text-foreground">
          All projects
        </Link>
      </div>
      <Toolbar>
        <FilterTabs
          label="Show"
          value={filter}
          onChange={(f) => setSearchParams({ show: f === "all" ? null : f })}
          items={[
            { value: "all", label: "All" },
            { value: "yours", label: <>With your work <TabCount n={projects.filter(FILTERS.yours).length} /></> },
            { value: "overdue", label: <>Overdue <TabCount n={projects.filter(FILTERS.overdue).length} /></> },
          ]}
        />
        <ToolbarEnd>
          <SearchField value={q} onChange={(v) => setSearchParams({ q: v || null }, { replace: true })} placeholder="Search projects" />
        </ToolbarEnd>
      </Toolbar>
      {shown.length ? (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </ul>
      ) : (
        <Card className="overflow-clip rounded-tile before:rounded-tile">
          {q || filter !== "all" ? (
            <DataEmpty
              icon={<SearchXIcon />}
              title="No projects match"
              description="Nothing here fits this search and filter."
              action={
                <Button variant="outline" onClick={() => setSearchParams({ q: null, show: null })}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <DataEmpty icon={<BlocksIcon />} title="No projects yet" description="Start one for each client or piece of work; tasks live inside it." action={<NewProject variant="outline" />} />
          )}
        </Card>
      )}
    </section>
  )
}

function ProjectCard({ project: p }: { project: ProjectSummary }) {
  const h = p.health && PROJECT_HEALTH[p.health]
  return (
    <Card render={<li />} className="gap-4 rounded-tile p-5 transition-shadow before:rounded-tile hover:shadow-md">
      <div className="flex items-start justify-between gap-2">
        <ProjectIcon id={p.id} icon={p.icon} className="size-5 text-muted-foreground" />
        <div className="relative z-10 -me-1.5 -mt-1.5 flex items-center">
          <ClientUpdatesLink project={p} />
          <ProjectMenu project={p} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1">
        {/* The name's link covers the card; the actions sit above it (z-10). */}
        <Link
          href={projectHref(p.id)}
          className="truncate font-heading text-lg outline-none after:absolute after:inset-0 after:rounded-tile focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
        >
          {p.name}
        </Link>
        <p className="truncate text-sm text-muted-foreground">{p.description || (p.yours ? `${p.yours} yours` : "No description")}</p>
      </div>
      <p className="flex items-baseline gap-2">
        <span className="tabular font-heading text-3xl font-light">{p.open}</span>
        <span className="text-sm text-muted-foreground">open {p.open === 1 ? "task" : "tasks"}</span>
        {p.overdue > 0 && <span className={cn("tabular ms-auto text-sm", HEALTH.overdue.className)}>{p.overdue} overdue</span>}
      </p>
      <div className="flex items-center justify-between gap-3 border-t pt-4 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          <span className={cn("size-2 rounded-full", h?.dot ?? "bg-muted-foreground/40")} />
          {h?.label ?? "No tasks"}
        </span>
        <span className="flex items-center gap-2">
          {p.nextDue && <span className="tabular">Due {p.nextDue}</span>}
          <ProgressCircle value={p.progress} />
        </span>
      </div>
    </Card>
  )
}
