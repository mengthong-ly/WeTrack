// The line icons a project can have. "folder" is what a new project starts with.
export const PROJECT_ICONS = [
  "folder", "cart", "phone", "webhook", "design", "rocket", "package",
  "globe", "megaphone", "code", "camera", "store", "gem",
] as const
export type ProjectIconName = (typeof PROJECT_ICONS)[number]

// The icon someone picked, or for a project from before there was a choice, one from its id.
export function projectIconName({ id, icon }: { id: string; icon?: string | null }): ProjectIconName {
  const picked = PROJECT_ICONS.find((n) => n === icon)
  return picked ?? PROJECT_ICONS[1 + ([...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % (PROJECT_ICONS.length - 1))]
}
