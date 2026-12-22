"use client"

// Dragging a task up and down its status group in the table. A task is every row marked `data-block={id}` (its own and
// its open sub-tasks'), so they travel together. The rows are moved with transforms, outside React, and only the drop
// renders. Motion's Reorder doesn't fit: it wants a wrapper per group and animates every sort and page change too.

import { dropIndex } from "@/lib/task-order"

const EDGE = 64 // px from the top or bottom of the page where it starts to scroll
const SLIDE = "transform 200ms var(--ease-out-expo)"

export function dragRow(e: React.PointerEvent<HTMLElement>, ids: string[], id: string, drop: (to: number) => void) {
  const handle: HTMLElement = e.currentTarget
  const box = handle.closest<HTMLElement>("[data-slot=content]")
  const body = handle.closest("tbody")
  if (e.button !== 0 || !box || !body) return
  e.preventDefault() // no text selection
  handle.setPointerCapture(e.pointerId)

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
  const blocks = ids.map((x) => [...body.querySelectorAll<HTMLElement>(`[data-block="${CSS.escape(x)}"]`)])
  const rows = blocks.map((b) => ({ top: b[0].getBoundingClientRect().top, bottom: b[b.length - 1].getBoundingClientRect().bottom }))
  const from = ids.indexOf(id)
  const mine = blocks[from]
  const height = rows[from].bottom - rows[from].top
  const start = { y: e.clientY, scroll: box.scrollTop }
  let pointer = e.clientY
  let dy = 0
  let to = from
  let frame = 0

  // Only within its own group.
  const highest = rows[0].top - rows[from].top
  const lowest = rows[rows.length - 1].bottom - rows[from].bottom

  const place = () => {
    dy = Math.min(lowest, Math.max(highest, pointer - start.y + box.scrollTop - start.scroll))
    to = dropIndex(rows, from, dy)
    for (const row of mine) row.style.transform = `translateY(${dy}px)`
    blocks.forEach((block, i) => {
      if (i === from) return
      const by = i > from && i <= to ? -height : i < from && i >= to ? height : 0
      for (const row of block) row.style.transform = by ? `translateY(${by}px)` : ""
    })
  }
  const tick = () => {
    const { top, bottom } = box.getBoundingClientRect()
    const over = pointer < top + EDGE ? pointer - top - EDGE : pointer > bottom - EDGE ? pointer - bottom + EDGE : 0
    if (over < 0 ? dy > highest : over > 0 && dy < lowest) {
      box.scrollTop += Math.max(-12, Math.min(12, over / 4))
      place()
    }
    frame = requestAnimationFrame(tick)
  }

  const done = new AbortController()
  const end = (save: boolean) => {
    if (done.signal.aborted) return
    done.abort()
    cancelAnimationFrame(frame)
    const was = mine[0].getBoundingClientRect().top
    for (const row of blocks.flat()) {
      row.style.transform = row.style.transition = ""
      delete row.dataset.dragging
    }
    if (save && to !== from) drop(to)
    // From under the pointer into its place.
    const left = was - mine[0].getBoundingClientRect().top
    if (left && !reduce) for (const row of mine) row.animate([{ transform: `translateY(${left}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(0.16, 1, 0.3, 1)" })
  }

  blocks.forEach((block, i) => {
    for (const row of block) {
      if (i === from) row.dataset.dragging = ""
      else if (!reduce) row.style.transition = SLIDE
    }
  })
  const on = { signal: done.signal }
  handle.addEventListener("pointermove", (m) => { pointer = m.clientY; place() }, on)
  handle.addEventListener("pointerup", () => end(true), on)
  handle.addEventListener("lostpointercapture", () => end(false), on)
  handle.addEventListener("pointercancel", () => end(false), on)
  // Esc puts it back, and leaves the open panel alone.
  window.addEventListener("keydown", (k) => { if (k.key === "Escape") { k.stopImmediatePropagation(); end(false) } }, { ...on, capture: true })
  frame = requestAnimationFrame(tick)
}
