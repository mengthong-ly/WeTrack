import assert from "node:assert/strict"
import { test } from "node:test"

import { blankTask, draftParam, readDraft, stepId, taskIdFromHref } from "./panel.ts"

test("only a task page link opens the panel", () => {
  assert.equal(taskIdFromHref("/projects/p1/tasks/t1"), "t1")
  assert.equal(taskIdFromHref("/projects/p1/tasks/newer"), "newer")
  assert.equal(taskIdFromHref("/projects/p1/tasks/new"), null)
  assert.equal(taskIdFromHref("/projects/p1/tasks/new?priority=urgent"), null)
  assert.equal(taskIdFromHref("/projects/p1/tasks"), null)
  assert.equal(taskIdFromHref("/projects/p1/feedback/f1"), null)
})

test("J and K stop at the ends and start at the top", () => {
  const ids = ["a", "b", "c"]
  assert.equal(stepId(ids, "a", 1), "b")
  assert.equal(stepId(ids, "c", 1), "c")
  assert.equal(stepId(ids, "a", -1), "a")
  assert.equal(stepId(ids, null, -1), "a")
  assert.equal(stepId(ids, "gone", 1), "a")
  assert.equal(stepId([], "a", 1), null)
})

test("a draft preset survives the URL, even an empty one", () => {
  assert.notEqual(draftParam({}), "")
  const preset = { projectId: "p1", priority: "urgent" as const, status: "blocked" as const, assigneeId: "u1", labelId: "l1" }
  assert.deepEqual(readDraft(draftParam(preset)), preset)
  assert.equal(readDraft(draftParam({})).projectId, undefined)
})

test("a blank task goes to me unless the preset says otherwise", () => {
  assert.deepEqual(blankTask({}, "me").assigneeIds, ["me"])
  assert.equal(blankTask({ assigneeId: "u2", status: "blocked" }, "me").assigneeId, "u2")
  assert.equal(blankTask({ status: "blocked" }, "me").status, "blocked")
})

test("a blank task goes to nobody when that person isn't in the project", () => {
  const projects = [{ id: "p1", name: "One", color: "", memberIds: ["u2"], labels: [] }]
  assert.deepEqual(blankTask({ projectId: "p1" }, "me", projects).assigneeIds, [])
  assert.equal(blankTask({ projectId: "p1" }, "me", projects).assigneeId, null)
  assert.deepEqual(blankTask({ projectId: "p1" }, "u2", projects).assigneeIds, ["u2"])
})

test("a blank task starts with the preset's label only when the project has it", () => {
  const projects = [{ id: "p1", name: "One", color: "", memberIds: [], labels: [{ id: "l1", name: "Bug", color: "" }] }]
  assert.equal(blankTask({ projectId: "p1", labelId: "l1" }, "me", projects).labelId, "l1")
  assert.equal(blankTask({ projectId: "p1", labelId: "gone" }, "me", projects).labelId, null)
})
