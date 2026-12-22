import { redirect } from "next/navigation"

import { projectHref } from "@/lib/routes"

// A project opens on its tasks. Bookmarks and old links to the project itself land there.
export async function GET(_req: Request, { params }: RouteContext<"/projects/[projectId]">) {
  redirect(projectHref((await params).projectId))
}
