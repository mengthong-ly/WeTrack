import { updateTask } from "@/app/actions"
import { asAgent, fromResult } from "@/lib/agent"
import { agentTask } from "@/lib/agent-ops"
import { requireMember } from "@/lib/session"

// One task in full: description, sub-tasks and the latest notes.
export async function GET(req: Request, ctx: RouteContext<"/api/agent/tasks/[id]">) {
  return asAgent(req, async () => {
    const r = await agentTask(await requireMember(), (await ctx.params).id)
    return "error" in r ? fromResult(r) : fromResult({}, r)
  })
}

// Changes some of a task's fields (status, progress, deadline, …), with the same checks as the task page.
export async function PATCH(req: Request, ctx: RouteContext<"/api/agent/tasks/[id]">) {
  return asAgent(req, async () => {
    const body = await req.json().catch(() => undefined)
    if (body === undefined) return fromResult({ error: "Invalid JSON." })
    return fromResult(await updateTask((await ctx.params).id, body))
  })
}
