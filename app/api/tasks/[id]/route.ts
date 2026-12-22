import { taskFeedback } from "@/lib/queries"
import { requireMember } from "@/lib/session"
import { loadTaskDetail } from "@/lib/task-detail"

// Everything the task panel shows, for `?task=<id>`. 404 when the task isn't in this workspace.
export async function GET(_req: Request, ctx: RouteContext<"/api/tasks/[id]">) {
  const me = await requireMember()
  const { id } = await ctx.params
  const [detail, feedback] = await Promise.all([loadTaskDetail(me, id), taskFeedback(me, id)])
  return Response.json(detail ? { ...detail, feedback } : { error: "Task not found." }, {
    status: detail ? 200 : 404,
    headers: { "Cache-Control": "private, no-store" },
  })
}
