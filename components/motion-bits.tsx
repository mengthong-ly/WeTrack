"use client"

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { useEffect } from "react"

import { cn } from "@/lib/utils"

export const spring = { type: "spring", stiffness: 380, damping: 32 } as const

export function CountUp({ value, suffix = "" }: { value: number; suffix?: string }) {
  const reduce = useReducedMotion()
  const mv = useMotionValue(reduce ? value : 0)
  const text = useTransform(mv, (v) => `${Math.round(v)}${suffix}`)
  useEffect(() => {
    const controls = animate(mv, value, { duration: reduce ? 0 : 0.9, ease: [0.16, 1, 0.3, 1] })
    return () => controls.stop()
  }, [mv, value, reduce])
  return <motion.span className="tabular">{text}</motion.span>
}

// Fade-and-rise for page sections, staggered by index. CSS, not Motion: Motion would leave the server's HTML invisible
// until the page's JavaScript has loaded and run, which on a phone is seconds. The first section only rises, so what you
// came for is readable at first paint; the ones after it fade too.
export function Reveal({
  children,
  index = 0,
  className,
}: {
  children: React.ReactNode
  index?: number
  className?: string
}) {
  return (
    <div
      className={cn("animate-in slide-in-from-bottom-3 fill-mode-backwards duration-500 ease-out-expo motion-reduce:slide-in-from-bottom-0", index > 0 && "fade-in-0", className)}
      style={index ? { animationDelay: `${index * 60}ms` } : undefined}
    >
      {children}
    </div>
  )
}
