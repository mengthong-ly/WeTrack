import assert from "node:assert/strict"
import { test } from "node:test"

import { buildFeed } from "./feed.ts"

const at = (day: number) => new Date(Date.UTC(2026, 11, day))

test("posts and updates read as one feed, newest first", () => {
  const feed = buildFeed(
    [{ id: "p1", createdAt: at(1) }, { id: "p3", createdAt: at(3) }],
    [{ id: "a2", createdAt: at(2) }, { id: "a4", createdAt: at(4) }]
  )
  assert.deepEqual(
    feed.map((f) => `${f.type}:${f.item.id}`),
    ["update:a4", "post:p3", "update:a2", "post:p1"]
  )
})

test("an empty project has an empty feed", () => {
  assert.deepEqual(buildFeed([], []), [])
})
