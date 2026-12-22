"use client"

import { useTheme } from "next-themes"
import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

import { whenIdle } from "@/lib/utils"

const GradientASCII = dynamic(() => import("@/components/GradientASCII"), { ssr: false })

// The ASCII glow behind every page. A new path is a new `key`, which mounts it again and plays its intro from the
// start; a filter, a search or an open task only changes the query, so those leave it running. Decoration only: it sits
// under everything, takes no clicks, and stands still with reduced motion. Starting WebGL is slow, so on the first load it
// waits until the page is idle.
export function AppBackground() {
  const { resolvedTheme } = useTheme()
  const pathname = usePathname()
  const [idle, setIdle] = useState(false)
  useEffect(() => whenIdle(() => setIdle(true)), [])
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 opacity-70">
      {/* dpr 1: it covers the whole screen on every frame, and a dimmed background doesn't need retina pixels. */}
      {idle && <GradientASCII key={pathname} lightMode={resolvedTheme === "light"} clickEffect="none" dpr={1} style={undefined} />}
    </div>
  )
}
