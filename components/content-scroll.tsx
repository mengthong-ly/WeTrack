"use client"

import { usePathname } from "next/navigation"
import { useLayoutEffect, useRef } from "react"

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
  return <span ref={ref} hidden />
}
