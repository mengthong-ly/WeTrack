import assert from "node:assert/strict"
import { test } from "node:test"

import { assignable, assigneesAfterMove } from "./project-people.ts"

const team = [{ id: "a" }, { id: "b" }, { id: "c" }]
const ids = (list: { id: string }[]) => list.map((m) => m.id)

test("a picker offers the project's people only", () => {
  assert.deepEqual(ids(assignable(team, ["a", "b"])), ["a", "b"])
  assert.deepEqual(assignable(team, []), [])
})

test("someone who left the project stays on the list while they're on the task", () => {
  assert.deepEqual(ids(assignable(team, ["a"], ["c"])), ["a", "c"])
})

test("no project picked yet offers everyone", () => {
  assert.deepEqual(ids(assignable(team, undefined)), ["a", "b", "c"])
})

test("moving a task drops whoever isn't in the new project and keeps the order (first is the lead)", () => {
  assert.deepEqual(assigneesAfterMove(["c", "a", "b"], ["b", "c"]), ["c", "b"])
  assert.deepEqual(assigneesAfterMove(["a"], []), [])
})
