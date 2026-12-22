import assert from "node:assert/strict"
import { test } from "node:test"

import { parseHex } from "./task-labels.ts"

test("a colour code can be typed with or without #, short or long, in any case", () => {
  assert.equal(parseHex("#3B82F6"), "#3b82f6")
  assert.equal(parseHex(" 3b82f6 "), "#3b82f6")
  assert.equal(parseHex("#F0a"), "#ff00aa")
})

test("anything that isn't a colour code is refused", () => {
  for (const bad of ["", "#", "red", "#12", "#12345", "#1234567", "#ggg", "#fff;background:url(x)"]) assert.equal(parseHex(bad), null)
})
