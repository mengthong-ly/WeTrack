"use client"

import { MessageSquareQuoteIcon, MoreHorizontalIcon, Trash2Icon, VideoIcon } from "lucide-react"
import Link from "next/link"

import { openNewMeeting } from "@/components/new-meeting-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { feedbackHref } from "@/lib/routes"

// Everything you do to a task now and then, behind one "…": the panel and the full page show the same list.
// `children` are the surface's own items, listed first.
export function TaskMenu({
  task,
  onDelete,
  className,
  children,
}: {
  task: { id: string; projectId: string; title: string }
  onDelete: () => void
  className: string
  children?: React.ReactNode
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="Task actions" className={className}>
        <MoreHorizontalIcon className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {children}
        <DropdownMenuItem render={<Link href={`${feedbackHref(task.projectId)}/new?task=${task.id}`} />}>
          <MessageSquareQuoteIcon />
          Give feedback
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => openNewMeeting({ title: task.title, taskId: task.id })}>
          <VideoIcon />
          Schedule meeting
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onClick={onDelete}>
          <Trash2Icon />
          Delete task
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
