import {
  ArrowLeftIcon,
  CameraIcon,
  ChevronRightIcon,
  CodeIcon,
  FlagIcon,
  FolderIcon,
  GemIcon,
  GlobeIcon,
  MegaphoneIcon,
  PackageIcon,
  PenToolIcon,
  RocketIcon,
  ShoppingCartIcon,
  SmartphoneIcon,
  StoreIcon,
  WebhookIcon,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import type { TaskPriority, TaskStatus } from "@/lib/db/enums"
import { initials, PRIORITY, PROJECT_HEALTH, STATUS } from "@/lib/labels"
import { type ProjectIconName, projectIconName } from "@/lib/project-icon"
import type { ProjectHealth } from "@/lib/schedule"
import { cn } from "@/lib/utils"

const TICK = "M4.75 8.25l2.25 2.25 4.25-4.75"

// How far along something is: a ring with a pie filling inside it, instead of a bar and a percentage. The number stays
// for screen readers. Done is a solid disc with a tick. Sized by `className` (`size-4` in rows).
export function ProgressCircle({ value, label = "Progress", className }: { value: number; label?: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      role="img"
      aria-label={`${label}: ${value}%`}
      className={cn("size-4 shrink-0 text-primary-600 dark:text-primary-400", className)}
    >
      {value >= 100 ? <Done /> : <Pie value={value} />}
    </svg>
  )
}

function Done() {
  return (
    <>
      <circle cx="8" cy="8" r="8" fill="currentColor" />
      <path d={TICK} className="stroke-card" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  )
}

// The pie is a circle whose stroke is as wide as its radius, so one dash length draws the wedge and can ease to a new value.
function Pie({ value }: { value: number }) {
  return (
    <>
      <circle cx="8" cy="8" r="7.1" stroke="currentColor" strokeWidth="1.8" />
      <circle
        cx="8"
        cy="8"
        r="2"
        stroke="currentColor"
        strokeWidth="4"
        pathLength={100}
        strokeDasharray={`${value} 100`}
        transform="rotate(-90 8 8)"
        className="transition-[stroke-dasharray] duration-200 ease-out-expo motion-reduce:transition-none"
      />
    </>
  )
}

// A status as the same circle: empty, half, three quarters, done, or a bar across when blocked. Always beside its label,
// so it's hidden from screen readers. The colour comes from STATUS.
export function StatusIcon({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden className={cn("size-4 shrink-0", STATUS[status].className, className)}>
      {status === "completed" ? (
        <Done />
      ) : status === "blocked" ? (
        <>
          <circle cx="8" cy="8" r="7.1" stroke="currentColor" strokeWidth="1.8" />
          <path d="M5 8h6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <Pie value={{ not_started: 0, in_progress: 50, review: 75 }[status]} />
      )}
    </svg>
  )
}

export function PriorityChip({ priority, className }: { priority: TaskPriority; className?: string }) {
  const p = PRIORITY[priority]
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full bg-card px-2.5 py-1 text-xs font-medium",
        p.className,
        className
      )}
    >
      <FlagIcon className="size-3.5 fill-current" />
      {p.label}
    </span>
  )
}

export function StatusText({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-sm", STATUS[status].className, className)}>
      <StatusIcon status={status} className="size-3.5" />
      {STATUS[status].label}
    </span>
  )
}

export function UserAvatar({
  user,
  className,
}: {
  user: { name: string; image?: string | null } | null | undefined
  className?: string
}) {
  if (!user) return null
  return (
    <Avatar className={cn("size-7 ring-2 ring-card", className)}>
      {user.image && <AvatarImage src={user.image} alt={user.name} />}
      <AvatarFallback className="text-[10px] font-medium">{initials(user.name)}</AvatarFallback>
    </Avatar>
  )
}

export function ProjectDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", className)} style={{ background: color }} />
}

// A label's dot. Its colour can be anything, so a hairline keeps white on white (or black on black) visible.
export function LabelDot({ color, className }: { color: string; className?: string }) {
  return <ProjectDot color={color} className={cn("ring-1 ring-foreground/15", className)} />
}

// A task's label as text: its dot, then its name.
export function LabelTag({ label, className }: { label: { name: string; color: string }; className?: string }) {
  return (
    <span className={cn("flex min-w-0 items-center gap-2", className)}>
      <LabelDot color={label.color} />
      <span className="truncate">{label.name}</span>
    </span>
  )
}

const PROJECT_ICON_GLYPHS: Record<ProjectIconName, LucideIcon> = {
  folder: FolderIcon, cart: ShoppingCartIcon, phone: SmartphoneIcon, webhook: WebhookIcon, design: PenToolIcon,
  rocket: RocketIcon, package: PackageIcon, globe: GlobeIcon, megaphone: MegaphoneIcon, code: CodeIcon,
  camera: CameraIcon, store: StoreIcon, gem: GemIcon,
}

// A project's line icon, the same wherever it's listed: the one picked on its form, else one from its id.
export function ProjectIcon({ id, icon, className }: { id: string; icon: string | null; className?: string }) {
  const Glyph = PROJECT_ICON_GLYPHS[projectIconName({ id, icon })]
  return <Glyph aria-hidden className={cn("size-4 shrink-0", className)} />
}

export function HealthBadge({ health, className }: { health: ProjectHealth; className?: string }) {
  const h = PROJECT_HEALTH[health]
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-1.5 text-xs font-medium", h.className, className)}>
      <span className={cn("size-1.5 rounded-full", h.dot)} />
      {h.label}
    </span>
  )
}

// Round glass icon button for page headers (Back, actions).
export function RoundButton(props: React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className="grid size-11 place-items-center rounded-full bg-card/70 ring-1 ring-foreground/5 outline-none backdrop-blur transition-[background-color,scale,box-shadow] hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"
    />
  )
}

// Focus pages: Back and where you are, in one glass pill ("← Tasks › Parent › This task"). Below sm only
// Back and the nearest link show, so the header fits at 375px.
export function Crumbs({ onBack, trail, current }: { onBack: () => void; trail: { href: string; label: string }[]; current: string }) {
  return (
    <nav aria-label="Breadcrumb" className="flex h-11 min-w-0 items-center gap-1 rounded-full bg-card/70 pr-4 pl-1 text-sm ring-1 ring-foreground/5 backdrop-blur">
      <button
        type="button"
        aria-label="Back"
        onClick={onBack}
        className="grid size-9 shrink-0 place-items-center rounded-full outline-none transition-[background-color,scale] hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-95"
      >
        <ArrowLeftIcon className="size-5" />
      </button>
      {trail.map((t, i) => (
        <span key={t.href} className={cn("flex min-w-0 items-center gap-1", i < trail.length - 1 && "max-sm:hidden")}>
          {i > 0 && <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground/60 max-sm:hidden" />}
          <Link
            href={t.href}
            className="max-w-40 truncate rounded-full px-1 text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t.label}
          </Link>
        </span>
      ))}
      <span className="hidden min-w-0 items-center gap-1 sm:flex">
        <ChevronRightIcon aria-hidden className="size-4 shrink-0 text-muted-foreground/60" />
        <span aria-current="page" className="max-w-64 truncate">{current}</span>
      </span>
    </nav>
  )
}


/** The foot of a paged list: a quiet pill for the next page, with how many are left. `bg-muted` inside a white
 *  sheet, the glass pill on the canvas. */
export function LoadMore({
  left,
  pending,
  onClick,
  label = "Show more",
  className,
}: {
  left: number
  pending: boolean
  onClick: () => void
  label?: string
  className?: string
}) {
  if (left <= 0) return null
  return (
    <div className="flex justify-center">
      <Button
        variant="ghost"
        onClick={onClick}
        disabled={pending}
        aria-busy={pending}
        className={cn(
          "h-10 gap-2 rounded-full bg-card/70 px-5 font-normal text-muted-foreground ring-1 ring-foreground/5 backdrop-blur transition-[background-color,color,scale] hover:bg-card hover:text-foreground active:scale-95",
          className
        )}
      >
        {pending ? "Loading…" : label}
        {!pending && <span className="tabular text-xs opacity-70">{left} more</span>}
      </Button>
    </div>
  )
}

// Overlapping avatars for everyone a task goes to; the rest collapse into "+n".
export function AvatarStack({ users, max = 3, className }: { users: { name: string; image?: string | null }[]; max?: number; className?: string }) {
  const shown = users.slice(0, max)
  return (
    <span className={cn("flex items-center -space-x-1.5", className)}>
      {shown.map((u, i) => (
        <UserAvatar key={i} user={u} className="size-6 ring-2 ring-card" />
      ))}
      {users.length > max && (
        <span className="tabular z-10 grid size-6 place-items-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground ring-2 ring-card">
          +{users.length - max}
        </span>
      )}
    </span>
  )
}
