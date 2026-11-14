import "server-only"

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js"
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js"
import { z } from "zod"

import { addComment, createTask, updateTask } from "@/app/actions"
import { agentClientUpdate, agentReport, agentTask, agentTasks } from "@/lib/agent-ops"
import { TASK_STATUSES } from "@/lib/db/enums"
import { requireMember } from "@/lib/session"
import { taskFields, taskPatch } from "@/lib/task-schema"

// The REST twin's body: { error } as an isError result, else the success JSON (lib/agent.ts fromResult).
function reply(
  r: { error?: string },
  ok: Record<string, unknown> = {}
): CallToolResult {
  const body = r.error ? { error: r.error } : ok
  return {
    content: [{ type: "text", text: JSON.stringify(body) }],
    structuredContent: body,
    ...(r.error && { isError: true }),
  }
}

// A throw (a failed query, a lost connection) is REST's generic 500: the details go to the server log, never the caller.
// Logs the tool name and the error only, not the arguments or headers.
async function guard(
  tool: string,
  fn: () => Promise<CallToolResult>
): Promise<CallToolResult> {
  try {
    return await fn()
  } catch (e) {
    console.error(`MCP tool ${tool} failed`, e)
    return reply({ error: "Something went wrong." })
  }
}

const id = z.string().min(1).describe("Task id")
const filter = (d: string) => z.string().optional().describe(d)

// Sent to the client when it connects, so any MCP client writes for the right reader even without the wetrack-writer skill.
const INSTRUCTIONS = `WeTrack tracks a team's projects and tasks. Name tasks by title, never by id. Before changing several tasks, say what you will change.
Whatever you write into WeTrack (task descriptions, notes, client updates) is read by people who are not technical: clients, bosses, teammates in other roles. Write plain words, lead with the outcome and the next step, say what changed and by when, and explain any term you cannot avoid. Read the task first with wetrack_get_task so a note adds something new. The wetrack-writer skill has the full method.`

// The agent API (app/api/agent/*) as MCP tools. Run inside asAgent(), so every action acts as the key's owner.
export function mcpServer() {
  const server = new McpServer({ name: "wetrack", version: "1.1.0" }, { instructions: INSTRUCTIONS })

  server.registerTool(
    "wetrack_report",
    {
      description:
        "The workspace at a glance: totals, project health, people's load, what needs attention, done this week, recent activity. Pass project to scope it to one project.",
      inputSchema: { project: filter("Project id") },
      annotations: { readOnlyHint: true },
    },
    async ({ project }) =>
      guard("wetrack_report", async () => {
        const r = await agentReport(await requireMember(), project || undefined)
        return "error" in r ? reply(r) : reply({}, r)
      })
  )

  server.registerTool(
    "wetrack_list_tasks",
    {
      description: `Tasks in live projects, newest change first. Filters: q (title contains), status (${TASK_STATUSES.join(" | ")}), project (id), assignee (a user id, or "me").`,
      inputSchema: {
        q: filter("Title contains"),
        status: filter(TASK_STATUSES.join(" | ")),
        project: filter("Project id"),
        assignee: filter('User id, or "me"'),
      },
      annotations: { readOnlyHint: true },
    },
    async (f) =>
      guard("wetrack_list_tasks", async () => {
        const get = (v?: string) => v || undefined
        const filters = {
          q: get(f.q),
          status: get(f.status),
          project: get(f.project),
          assignee: get(f.assignee),
        }
        return reply({}, await agentTasks(await requireMember(), filters))
      })
  )

  server.registerTool(
    "wetrack_get_task",
    {
      description:
        "One task in full: its description (Markdown), sub-tasks and the latest 10 notes (newest first, with the total). Use it before writing or editing a description or note, so the text adds something new.",
      inputSchema: { id },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) =>
      guard("wetrack_get_task", async () => {
        const r = await agentTask(await requireMember(), id)
        return "error" in r ? reply(r) : reply({}, r)
      })
  )

  server.registerTool(
    "wetrack_client_update_draft",
    {
      description:
        "What a project's client has not been told yet (tasks done, in review, blocked, moved), a default message built from it, and the last message sent. Read-only: rewrite the draft in plain words for the client; sending it is done in the app (Client updates).",
      inputSchema: { project: z.string().min(1).describe("Project id") },
      annotations: { readOnlyHint: true },
    },
    async ({ project }) =>
      guard("wetrack_client_update_draft", async () => {
        const r = await agentClientUpdate(await requireMember(), project)
        return "error" in r ? reply(r) : reply({}, r)
      })
  )

  server.registerTool(
    "wetrack_create_task",
    {
      description:
        "Create a task, with the same fields and checks as the New task form. Returns { id }.",
      inputSchema: taskFields,
      annotations: { destructiveHint: false },
    },
    async (fields) =>
      guard("wetrack_create_task", async () => {
        const r = await createTask(fields)
        return reply(r, { id: r.id })
      })
  )

  server.registerTool(
    "wetrack_update_task",
    {
      description:
        "Change some of a task's fields (status, progress, deadline, assignees, ...). Send only the fields to change, by their exact names: a patch with no known field is rejected with \"Nothing to change.\"",
      inputSchema: taskPatch.extend({ id }),
      annotations: { idempotentHint: true },
    },
    async ({ id, ...patch }) =>
      guard("wetrack_update_task", async () =>
        reply(await updateTask(id, patch))
      )
  )

  server.registerTool(
    "wetrack_add_note",
    {
      description:
        "Post a progress note on a task. It is a comment, so it notifies like one.",
      inputSchema: {
        id,
        body: z
          .string()
          .describe("The note, 1-5000 characters, in plain words a non-technical teammate can follow. Markdown works."),
      },
      annotations: { destructiveHint: false },
    },
    async ({ id, body }) =>
      guard("wetrack_add_note", async () => reply(await addComment(id, body)))
  )

  return server
}
