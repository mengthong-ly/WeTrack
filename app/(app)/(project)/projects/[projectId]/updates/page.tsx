import type { Metadata } from "next"
import { SendIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { ClientUpdateComposer, UpdateHistory } from "@/components/client-update-composer"
import { DataFrame, PageHead } from "@/components/data-table"
import { Reveal } from "@/components/motion-bits"
import { loadClientUpdates } from "@/lib/queries"
import { todayISO } from "@/lib/schedule"
import { requireMember } from "@/lib/session"

export const metadata: Metadata = { title: "Client updates" }

export default async function ClientUpdatesPage({
  params,
}: PageProps<"/projects/[projectId]/updates">) {
  const me = await requireMember()
  const { projectId } = await params
  const data = await loadClientUpdates(me.orgId, projectId)
  if (!data) notFound()
  const { project, items, history } = data

  return (
    <Reveal className="flex flex-col gap-6">
      <PageHead
        tone="info"
        icon={<SendIcon />}
        title="Client updates"
        description={history.rows[0] ? `Last update sent ${history.rows[0].when}.` : "Tell the client what changed. No updates sent yet."}
      />
      <DataFrame id="unreported" title="Not yet reported" total={items.length}>
        <ClientUpdateComposer
          key={items.map((i) => `${i.taskId}:${i.ids.length}`).join()}
          projectId={project.id}
          projectName={project.name}
          items={items}
          today={todayISO()}
        />
      </DataFrame>
      <DataFrame id="history" title="History" total={history.total}>
        <UpdateHistory projectId={project.id} latest={history.rows} total={history.total} />
      </DataFrame>
    </Reveal>
  )
}
