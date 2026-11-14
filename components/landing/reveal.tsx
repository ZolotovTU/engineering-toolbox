"use client"

import type { ReactNode } from "react"
import { motion } from "motion/react"

import { cn } from "@/lib/utils"

/**
 * Reveals a landing block once when it enters the viewport.
 *
 * Progressive enhancement:
 * - without JavaScript the layout's `<noscript>` rule shows the content;
 * - with `prefers-reduced-motion: reduce` the `globals.css` media query keeps
 *   `.reveal` fully visible, so no fade or shift happens (the Motion hook for
 *   reduced motion is not reliable on the very first render);
 * - otherwise the block fades in and rises by 16 px once.
 */
export function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      className={cn("reveal", className)}
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.3 }}
      transition={{ duration: 0.45, ease: "easeOut", delay }}
    >
      {children}
    </motion.div>
  )
}
