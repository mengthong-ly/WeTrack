// Ordering tasks by hand inside a status group (the task table's drag handle).

// `ids` with `id` moved between its new neighbours. They are the ones on screen, so a filter or a page may hide others
// between them: right after `after`, or right before `before` when there's nothing above. Null when both have left.
export function moveBetween(ids: string[], id: string, { after, before }: { after: string | null; before: string | null }) {
  const rest = ids.filter((x) => x !== id)
  const above = after ? rest.indexOf(after) : -1
  const at = above >= 0 ? above + 1 : before ? rest.indexOf(before) : -1
  return at < 0 ? null : rest.toSpliced(at, 0, id)
}

// Where the row at `from` lands after being dragged by `dy`: past every row whose middle its leading edge has crossed.
export function dropIndex(rows: { top: number; bottom: number }[], from: number, dy: number) {
  const middle = (r: { top: number; bottom: number }) => (r.top + r.bottom) / 2
  const passed = rows.filter((r, i) => (dy > 0 ? i > from && rows[from].bottom + dy > middle(r) : i < from && rows[from].top + dy < middle(r)))
  return from + Math.sign(dy) * passed.length
}
