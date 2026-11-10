import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

type ToolPanelProps = {
  /** Two-digit section number shown before the title ("01", "02"). */
  index: string
  title: string
  children: ReactNode
  className?: string
}

/**
 * Shared section frame for every tool tab: numbered mono label, title and
 * content inside the same card used by the landing page.
 */
export function ToolPanel({
  index,
  title,
  children,
  className,
}: ToolPanelProps) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-xl border bg-card p-4",
        className
      )}
    >
      <div className="flex items-baseline gap-2">
        <span className="font-mono text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
          {index}
        </span>
        <h2 className="font-mono text-[0.7rem] font-medium tracking-wide">
          {title}
        </h2>
      </div>
      {children}
    </section>
  )
}
