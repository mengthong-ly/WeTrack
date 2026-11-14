import assert from "node:assert/strict"
import test from "node:test"

import { compactTask, matchTasks, TASK_LIST_LIMIT, taskDetail, type TaskLike } from "./agent-tasks.ts"
import type { TaskRow } from "./queries.ts"

// Compile-time only (checked by `pnpm typecheck`): a real TaskRow must be usable as a TaskLike.
export const rowIsTaskLike = (r: TaskRow): TaskLike => r

const t = (id: string, title: string, projectId: string, status: string, userIds: string[]): TaskLike => ({
  id,
  title,
  project: { id: projectId, name: `Project ${projectId}` },
  status,
  priority: "normal",
  progress: 10,
  deadline: "2026-12-01",
  assignees: userIds.map((userId) => ({ userId, user: { id: userId, name: `User ${userId}` } })),
  parentId: null,
  updatedAt: new Date("2026-11-10T08:30:00.000Z"),
})

const rows = [
  t("t1", "Fix login bug", "p1", "in_progress", ["u1"]),
  t("t2", "Write docs", "p1", "done", ["u2"]),
  t("t3", "Login page design", "p2", "in_progress", ["u1", "u2"]),
]
const ids = (f: Parameters<typeof matchTasks>[1]) => matchTasks(rows, f).map((r) => r.id)

test("each filter alone", () => {
  assert.deepEqual(ids({ q: "LOGIN" }), ["t1", "t3"])
  assert.deepEqual(ids({ status: "done" }), ["t2"])
  assert.deepEqual(ids({ project: "p2" }), ["t3"])
  assert.deepEqual(ids({ assignee: "u2" }), ["t2", "t3"])
})

test("filters AND together; empty or absent are ignored", () => {
  assert.deepEqual(ids({ q: "login", status: "in_progress", assignee: "u2" }), ["t3"])
  assert.deepEqual(ids({ project: "p1", status: "in_progress" }), ["t1"])
  assert.deepEqual(ids({}), ["t1", "t2", "t3"])
  assert.deepEqual(ids({ q: "", status: "", project: undefined, assignee: "" }), ["t1", "t2", "t3"])
})

test("q is a literal substring, not a pattern", () => {
  assert.deepEqual(ids({ q: "%" }), [])
  assert.deepEqual(ids({ q: "." }), [])
})

test("compactTask keeps only the agent keys and renders updatedAt as ISO", () => {
  const c = compactTask(rows[2])
  assert.deepEqual(Object.keys(c), [
    "id", "title", "project", "status", "priority", "progress", "deadline", "assignees", "parentId", "updatedAt",
  ])
  assert.deepEqual(c.project, { id: "p2", name: "Project p2" })
  assert.deepEqual(c.assignees, ["User u1", "User u2"])
  assert.equal(c.updatedAt, "2026-11-10T08:30:00.000Z")
})

test("list limit", () => assert.equal(TASK_LIST_LIMIT, 50))

test("taskDetail adds the description, sub-tasks and the latest notes to the compact task", () => {
  const d = taskDetail(
    {
      ...rows[0],
      type: "bug_fix",
      description: "Users land on **/home** after login.",
      startDate: "2026-11-01",
      parent: { id: "t0", title: "Login revamp" },
      subtasks: [{ id: "s1", title: "Repro", status: "completed", deadline: null }],
    },
    {
      total: 12,
      rows: [
        { body: "API is merged.", createdAt: "2026-11-10T09:00:00.000Z", author: { name: "Dara" } },
        { body: "Left by a removed user.", createdAt: "2026-11-09T09:00:00.000Z", author: null },
      ],
    },
  )
  assert.equal(d.title, "Fix login bug")
  assert.equal(d.type, "bug_fix")
  assert.equal(d.description, "Users land on **/home** after login.")
  assert.deepEqual(d.parent, { id: "t0", title: "Login revamp" })
  assert.deepEqual(d.subtasks, [{ id: "s1", title: "Repro", status: "completed", deadline: null }])
  assert.deepEqual(d.notes, {
    total: 12,
    items: [
      { author: "Dara", at: "2026-11-10T09:00:00.000Z", body: "API is merged." },
      { author: null, at: "2026-11-09T09:00:00.000Z", body: "Left by a removed user." },
    ],
  })
})
