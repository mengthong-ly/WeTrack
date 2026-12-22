import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { Reveal } from "@/components/motion-bits"
import { ProjectFeed } from "@/components/project-feed"
import { getProject, listPosts } from "@/lib/queries"
import { requireMember } from "@/lib/session"

export const metadata: Metadata = { title: "Highlights" }

// A project's Highlights: what people post, newest first, in the frame Tasks uses. Posts only, no tasks or activity.
export default async function HighlightsPage({ params }: PageProps<"/projects/[projectId]/highlights">) {
  const me = await requireMember()
  const { projectId } = await params
  const [project, posts] = await Promise.all([getProject(me.orgId, projectId), listPosts(me.orgId, projectId)])
  if (!project) notFound()

  return (
    <Reveal>
      <ProjectFeed
        projectId={projectId}
        posts={posts}
        me={{ id: me.user.id, name: me.user.name, image: me.user.image }}
        canModerate={me.role !== "member"}
        now={new Date()}
      />
    </Reveal>
  )
}
