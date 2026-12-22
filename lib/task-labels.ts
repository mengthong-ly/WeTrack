// A project's own labels ("Bug", "Homepage" …): a name and any colour, to group its tasks. A task has one or none.
// Not lib/labels.ts, which holds the app's fixed words and colours for status, priority and health.
export type LabelLite = { id: string; name: string; color: string }

// What someone types as a colour code, as #rrggbb. Null when it isn't one, so nothing else ever reaches a style.
export function parseHex(input: string): string | null {
  const hex = input.trim().replace(/^#/, "").toLowerCase()
  if (/^[0-9a-f]{6}$/.test(hex)) return `#${hex}`
  if (/^[0-9a-f]{3}$/.test(hex)) return `#${[...hex].map((c) => c + c).join("")}`
  return null
}
