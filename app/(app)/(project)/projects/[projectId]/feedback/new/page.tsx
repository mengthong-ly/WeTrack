import type { Metadata } from "next"

import { GiveFeedback } from "@/components/feedback"
import { Reveal } from "@/components/motion-bits"
import { feedbackTasks, listMembers } from "@/lib/queries"
import { requireMember } from "@/lib/session"

export const metadata: Metadata = { title: "Give feedback" }

export default async function GiveFeedbackPage({ params, searchParams }: PageProps<"/projects/[projectId]/feedback/new">) {
  const me = await requireMember()
  const [{ projectId }, { task }] = await Promise.all([params, searchParams])
  const linked = typeof task === "string" ? task : undefined
  // Optional: feedback can name one of this project's tasks, or just go to a person.
  const [options, members] = await Promise.all([feedbackTasks(me.orgId, projectId, linked), listMembers(me.orgId)])

  return (
    <Reveal className="w-full">
      <GiveFeedback key={linked} tasks={options} people={members} taskId={options.some((t) => t.id === linked) ? linked : undefined} />
    </Reveal>
  )
}
