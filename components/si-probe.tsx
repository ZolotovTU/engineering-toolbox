"use client"

import { useMemo, useState } from "react"
import { Input } from "@/components/ui/input"
import { formatSI, parseSI } from "@/lib/si"

/** Live demo of SI parsing ("1k5" -> 1500) and formatting (1591.55 -> "1.59k"). */
export function SiProbe() {
  const [parseInput, setParseInput] = useState("1k5")
  const [formatInput, setFormatInput] = useState("1591.55")
  const parsed = useMemo(() => parseSI(parseInput), [parseInput])
  const formatted = useMemo(() => {
    const v = Number(formatInput.replace(",", "."))
    return Number.isFinite(v) && formatInput.trim() !== "" ? formatSI(v) : "—"
  }, [formatInput])
  return (
    <div className="flex flex-col gap-2 font-mono text-xs">
      <div className="flex items-center gap-2">
        <span className="w-28 shrink-0 text-muted-foreground">parseSI:</span>
        <Input
          className="h-7 w-32 font-mono text-xs"
          value={parseInput}
          onChange={(e) => setParseInput(e.target.value)}
          spellCheck={false}
        />
        <span>= {parsed === null ? "не число" : parsed}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="w-28 shrink-0 text-muted-foreground">formatSI:</span>
        <Input
          className="h-7 w-32 font-mono text-xs"
          value={formatInput}
          onChange={(e) => setFormatInput(e.target.value)}
          spellCheck={false}
        />
        <span>= {formatted}</span>
      </div>
    </div>
  )
}