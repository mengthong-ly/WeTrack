import assert from "node:assert/strict"
import { test } from "node:test"

import { PROJECT_ICONS, projectIconName } from "./project-icon.ts"

test("shows the icon someone picked", () => {
  assert.equal(projectIconName({ id: "abc", icon: "rocket" }), "rocket")
})

test("falls back to a stable icon from the id, never the plain folder", () => {
  for (const icon of [null, undefined, "nonsense"]) {
    const name = projectIconName({ id: "abc", icon })
    assert.equal(name, projectIconName({ id: "abc", icon: null }))
    assert.ok(PROJECT_ICONS.includes(name))
    assert.notEqual(name, "folder")
  }
})
