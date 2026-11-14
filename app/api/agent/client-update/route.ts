import { asAgent, fromResult } from "@/lib/agent"
import { agentClientUpdate } from "@/lib/agent-ops"
import { requireMember } from "@/lib/session"

// What a project's client has not been told yet, with a draft message (?project= is required).
export async function GET(req: Request) {
  return asAgent(req, async () => {
    const project = new URL(req.url).searchParams.get("project")
    if (!project) return fromResult({ error: "Pass ?project=<project id>." })
    const r = await agentClientUpdate(await requireMember(), project)
    return "error" in r ? fromResult(r) : fromResult({}, r)
  })
}
