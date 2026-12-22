"use client"

// The right panel: its own column to the right of the page card on tablets and up, the workspace's drawer on
// phones. What it shows is in
// the URL (?task=<id> or ?new=<preset>), changed through the History API so the page behind doesn't re-render.

import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { useEffect, useRef, useSyncExternalStore } from "react"

import type { NewTaskPreset } from "@/components/command-menu"
import { setSearchParams } from "@/components/data-table"
import { DrawerTitle } from "@/components/ui/drawer"
import { useSidebar } from "@/components/ui/sidebar"
import { Layer, LayerBody } from "@/components/workspace-drawer"
import { draftParam, stepId, taskIdFromHref } from "@/lib/panel"
import { cn, isTyping } from "@/lib/utils"

const WIDE = "(min-width: 48rem)" // md: where the sidebar is a column too
// Tablets and small laptops: the full sidebar and the panel don't both fit.
const TIGHT = "(min-width: 48rem) and (max-width: 79.99rem)"
const ROOMY = "(min-width: 80rem)" // xl: the sidebar, a page and the panel all fit
const watch = (query: string) => (cb: () => void) => {
  const q = matchMedia(query)
  q.addEventListener("change", cb)
  return () => q.removeEventListener("change", cb)
}
const watchWide = watch(WIDE)
const watchRoomy = watch(ROOMY)
/** True when the panel is a column rather than a drawer. */
export const useWide = () => useSyncExternalStore(watchWide, () => matchMedia(WIDE).matches, () => true)
/** True when the panel has room to stay beside the page with no task open. */
export const useRoomy = () => useSyncExternalStore(watchRoomy, () => matchMedia(ROOMY).matches, () => true)

// Whether the last input was the keyboard: the panel doesn't animate for keys (they're used all day).
let keyboard = false
if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => (keyboard = true), true)
  window.addEventListener("pointerdown", () => (keyboard = false), true)
}
export const usedKeyboard = () => keyboard

// Opening pushes, so one Back closes the panel; choosing something else while it's open replaces.
const isOpen = () => {
  const q = new URLSearchParams(window.location.search)
  return q.has("task") || q.has("new")
}
export const openTask = (id: string) => setSearchParams({ task: id, new: null }, { replace: isOpen() })
export const openDraft = (preset: NewTaskPreset) => setSearchParams({ new: draftParam(preset), task: null }, { replace: isOpen() })

// The list's task links that are on screen (pages Next keeps hidden have no box).
const rows = () =>
  [...document.querySelectorAll<HTMLAnchorElement>("[data-task-list] a[href]")].flatMap((el) => {
    const id = taskIdFromHref(el.getAttribute("href") ?? "")
    return id && el.getClientRects().length ? [{ id, el }] : []
  })
const focusRow = (id: string) => {
  const row = rows().find((r) => r.id === id)?.el
  row?.focus({ preventScroll: true })
  row?.scrollIntoView({ block: "nearest" })
}

const listIds = () => rows().map((r) => r.id).join()
const watchList = (changed: () => void) => {
  const observer = new MutationObserver(changed)
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}
/** The tasks above and below this one in the list on screen. Neither when it isn't in the list (a sub-task). */
export function useNeighbours(taskId: string | null) {
  const ids = useSyncExternalStore(watchList, listIds, () => "").split(",")
  const at = taskId ? ids.indexOf(taskId) : -1
  return { previous: at > 0 ? ids[at - 1] : null, next: at >= 0 ? (ids[at + 1] ?? null) : null }
}

export function closePanel() {
  const id = new URLSearchParams(window.location.search).get("task")
  setSearchParams({ task: null, new: null }, { replace: true })
  // After the drawer has handed focus back.
  if (id) setTimeout(() => focusRow(id), 0)
}

// Enter opens (a row is a link); Esc closes and returns to the row; J / K move down and up the list, taking the
// open panel with them.
export function usePanelKeys(taskId: string | null, open: boolean) {
  const wide = useWide()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return
      // A menu, picker or other dialog is showing: the key is its own. (The editor keeps its block menu in the page,
      // hidden, so only ones with a box count.)
      const popups = '[role="listbox"], [role="menu"], [role="alertdialog"], [role="dialog"]:not(:has([data-slot="detail-panel"]))'
      if ([...document.querySelectorAll(popups)].some((el) => el.getClientRects().length)) return
      const key = e.key?.toLowerCase()
      // The drawer closes itself on Esc.
      if (key === "escape" && open && wide) return closePanel()
      if (key !== "j" && key !== "k") return
      const list = rows()
      const focused = list.find((r) => r.el === document.activeElement)?.id ?? null
      const next = stepId(list.map((r) => r.id), taskId ?? focused, key === "j" ? 1 : -1)
      if (!next) return
      e.preventDefault()
      if (open) openTask(next)
      if (!open || wide) focusRow(next)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [taskId, open, wide])
}

// Gives the panel its room: the sidebar folds to its icon rail while the panel is open, and comes back after.
function useFoldSidebar(open: boolean) {
  const sidebar = useSidebar()
  const latest = useRef(sidebar)
  useEffect(() => {
    latest.current = sidebar
  })
  useEffect(() => {
    if (!open || !latest.current.open || !matchMedia(TIGHT).matches) return
    latest.current.setOpen(false)
    return () => latest.current.setOpen(true)
  }, [open])
}

// The column opens from nothing and the page card gives way; its content follows from the right. Closing is
// quicker. Keys are instant, and reduced motion only fades.
const WIDTH = [0.32, 0.72, 0, 1] as const // drawer curve
const EASE_OUT = [0.23, 1, 0.32, 1] as const
type How = { instant: boolean; reduce: boolean }
const column = {
  from: ({ instant, reduce }: How) => (instant ? { width: "auto" } : { width: reduce ? "auto" : 0 }),
  in: ({ instant, reduce }: How) => ({ width: "auto", transition: { duration: instant || reduce ? 0 : 0.28, ease: WIDTH } }),
  out: ({ instant, reduce }: How) => ({
    width: reduce ? "auto" : 0,
    transition: { duration: instant || reduce ? 0 : 0.2, ease: WIDTH },
  }),
}
const card = {
  from: ({ instant, reduce }: How) => (instant ? { opacity: 1, x: 0 } : { opacity: 0, x: reduce ? 0 : 16 }),
  in: ({ instant }: How) => ({ opacity: 1, x: 0, transition: { duration: instant ? 0 : 0.28, ease: EASE_OUT } }),
  out: ({ instant }: How) => ({ opacity: 0, transition: { duration: instant ? 0 : 0.14 } }),
}

// `resting`: what's in it belongs to the page (no task is open), so it comes and goes with the page, without motion.
export function DetailPanel({
  open,
  resting = false,
  label,
  onClose,
  children,
}: {
  open: boolean
  resting?: boolean
  label: string
  onClose: () => void
  children: React.ReactNode
}) {
  const wide = useWide()
  const reduce = !!useReducedMotion()
  useFoldSidebar(open && wide)

  if (!wide)
    return (
      <Layer open={open} onOpenChange={(o) => !o && onClose()} className="data-[swipe-axis=y]:h-(--drawer-content-max-height)">
        <div data-slot="detail-panel" className="flex min-h-0 flex-1 flex-col">
          <DrawerTitle className="sr-only">{label}</DrawerTitle>
          <LayerBody className="px-4 pt-4">{children}</LayerBody>
        </div>
      </Layer>
    )

  const how: How = { instant: resting || usedKeyboard(), reduce }
  return (
    <AnimatePresence initial={false} custom={how}>
      {open && (
        // overflow-clip, not hidden: hidden would stop the panel sticking.
        <motion.div key="panel" custom={how} variants={column} initial="from" animate="in" exit="out" className={cn("flex shrink-0 overflow-clip", resting && "max-xl:hidden")}>
          <motion.aside
            data-slot="detail-panel"
            aria-label={label}
            custom={how}
            variants={card}
            className="sticky top-2 my-2 mr-2 h-[calc(100svh-1rem)] w-80 shrink-0 overflow-y-auto overscroll-contain rounded-xl bg-card p-3 shadow-sm lg:w-88"
          >
            {children}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
