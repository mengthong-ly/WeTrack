"use client"

import { usePathname, useSelectedLayoutSegments } from "next/navigation"
import { useInsertionEffect, useLayoutEffect, useRef } from "react"

// Where each path was scrolled to, and the path Back / Forward is going to.
const tops = new Map<string, number>()
let back: string | null = null
// Not popstate: Next has already rendered the page by then. Next also replaces the entry right after a Back, so only a
// push clears it. Browsers without the Navigation API open at the top. TypeScript doesn't know the API yet.
type Navigation = { addEventListener(type: "currententrychange", fn: (e: Event & { navigationType: string | null }) => void): void }
if (typeof window !== "undefined")
  (window as { navigation?: Navigation }).navigation?.addEventListener("currententrychange", (e) => {
    if (e.navigationType === "traverse") back = window.location.pathname
    else if (e.navigationType === "push") back = null
  })

// Only the frame's contents scroll, and browsers and Next look after the document's scroll alone. This does it for the
// contents: a new page starts at its top, Back and Forward return to where you were. Sits last inside the element that
// scrolls, so it has the final say after Next's own scrolling.
// ponytail: one place per path, forgotten on a reload; key by history entry in sessionStorage if that's ever missed.
export function ContentScroll() {
  const pathname = usePathname()
  const ref = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const box = ref.current?.parentElement
    if (!box) return
    if (back === pathname) box.scrollTop = tops.get(pathname) ?? 0
    else if (!window.location.hash) box.scrollTop = 0
    back = null
    const save = () => tops.set(pathname, box.scrollTop)
    box.addEventListener("scroll", save, { passive: true })
    return () => box.removeEventListener("scroll", save)
  }, [pathname])

  // Saving something must not move the page. The first server action after the query changes through the History API
  // (?task=, a filter) looks like a new page to Next, which scrolls to its top, and an action can't say scroll: false.
  // So note the place just before Next's layout effect and put it back just after. The hook is only here to render
  // this whenever the router does.
  useSelectedLayoutSegments()
  const before = useRef({ pathname, top: 0 })
  const stays = useRef(false)
  useInsertionEffect(() => {
    stays.current = before.current.pathname === pathname
    before.current = { pathname, top: ref.current?.parentElement?.scrollTop ?? 0 }
  })
  useLayoutEffect(() => {
    const box = ref.current?.parentElement
    if (box && stays.current && !window.location.hash && box.scrollTop !== before.current.top) box.scrollTo({ top: before.current.top, behavior: "instant" })
  })
  return <span ref={ref} hidden />
}
