import assert from "node:assert/strict"
import { test } from "node:test"

import { byAttention } from "./project-order.ts"

test("more overdue work comes first", () => {
  const p = (overdue: number) => ({ overdue, yours: 0, nextDueOn: null })
  assert.deepEqual([p(0), p(3), p(1)].sort(byAttention).map((x) => x.overdue), [3, 1, 0])
})
