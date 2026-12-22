import assert from "node:assert/strict"
import { test } from "node:test"

import { isUpload, plainText, splitImages } from "./markdown.ts"

test("plainText strips the Markdown RichText writes", () => {
  assert.equal(plainText("### Goal\n\nShip **the** _new_ ~~old~~ `api`"), "Goal Ship the new old api")
  assert.equal(plainText("- one\n- two\n1. three\n> quoted"), "one two three quoted")
  assert.equal(plainText("See [docs](https://x.dev) now"), "See docs now")
  assert.equal(plainText("```ts\nconst a = 1\n```"), "const a = 1")
  assert.equal(plainText("snake_case and 2 * 3"), "snake_case and 2 * 3")
  assert.equal(plainText("- [ ] buy milk\n- [x] call Dara"), "buy milk call Dara")
  assert.equal(plainText("Before ![](/api/attachments/abc) after\n\n---\n\nend"), "Before after end")
  assert.equal(plainText("# Goal\n\n&nbsp;\n\n## Steps"), "Goal Steps")
  assert.equal(plainText("costs \\$5 \\*not bold\\*"), "costs \\$5 *not bold*")
})

test("a feedback note's images come out of its text, in order", () => {
  assert.deepEqual(splitImages("Logo is off\n\n![](/api/attachments/a)\n\nAnd the footer ![shot](/api/attachments/b)"), {
    text: "Logo is off\n\nAnd the footer",
    srcs: ["/api/attachments/a", "/api/attachments/b"],
  })
  assert.deepEqual(splitImages("![](/api/attachments/a)"), { text: "", srcs: ["/api/attachments/a"] })
  assert.deepEqual(splitImages("See [the doc](https://x.com)"), { text: "See [the doc](https://x.com)", srcs: [] })
})

test("only our own uploads count as images to show", () => {
  assert.ok(isUpload("/api/attachments/3f2a-b_1"))
  for (const src of ["https://evil.test/x.png", "//evil.test/x.png", "/api/attachments/../logout", "/api/attachments/a?x=1", "data:image/png;base64,aa", "", null, undefined])
    assert.equal(isUpload(src), false, String(src))
})

test("splitImages leaves an image from another site in the text", () => {
  assert.deepEqual(splitImages("Look ![](https://evil.test/x.png)\n\n![](/api/attachments/a)"), {
    text: "Look ![](https://evil.test/x.png)",
    srcs: ["/api/attachments/a"],
  })
})
