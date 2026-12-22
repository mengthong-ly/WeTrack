import assert from "node:assert/strict"
import { test } from "node:test"

import { dropIndex, moveBetween } from "./task-order.ts"

test("moveBetween: a task lands right after the one above it", () => {
  assert.deepEqual(moveBetween(["a", "b", "c", "d"], "a", { after: "c", before: "d" }), ["b", "c", "a", "d"])
  assert.deepEqual(moveBetween(["a", "b", "c", "d"], "d", { after: "a", before: "b" }), ["a", "d", "b", "c"])
})

test("moveBetween: with nothing above it, before the one below (the top of a page, not of the group)", () => {
  assert.deepEqual(moveBetween(["a", "b", "c", "d"], "d", { after: null, before: "c" }), ["a", "b", "d", "c"])
})

test("moveBetween: tasks a filter hides keep their places", () => {
  // Only a, c and e are on screen; e is dropped between a and c.
  assert.deepEqual(moveBetween(["a", "b", "c", "d", "e"], "e", { after: "a", before: "c" }), ["a", "e", "b", "c", "d"])
})

test("moveBetween: null when neither neighbour is in the group any more", () => {
  assert.equal(moveBetween(["a", "b"], "a", { after: "gone", before: null }), null)
  assert.deepEqual(moveBetween(["a", "b"], "a", { after: "gone", before: "b" }), ["a", "b"])
})

test("dropIndex: a row takes another's place once it is over its middle", () => {
  const rows = [0, 50, 100, 150].map((top) => ({ top, bottom: top + 50 }))
  assert.equal(dropIndex(rows, 0, 20), 0)
  assert.equal(dropIndex(rows, 0, 30), 1)
  assert.equal(dropIndex(rows, 0, 130), 3)
  assert.equal(dropIndex(rows, 3, -80), 1)
})

test("dropIndex: a tall row (open sub-tasks) counts by its own middle", () => {
  const rows = [{ top: 0, bottom: 50 }, { top: 50, bottom: 250 }, { top: 250, bottom: 300 }]
  assert.equal(dropIndex(rows, 0, 90), 0)
  assert.equal(dropIndex(rows, 0, 110), 1)
})
