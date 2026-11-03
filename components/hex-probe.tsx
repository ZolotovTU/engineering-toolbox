"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { bytesToHex, parseDirtyHex } from "@/lib/hex"

const DEFAULT_SAMPLE = "01 03 0x10,AB c4 0b"

/**
 * Live demo of the shared "dirty" hex parser: shows parsed bytes and
 * ignored tokens while typing. State is kept per-tab (parent uses keepMounted).
 */
export function HexProbe({ sample }: { sample?: string }) {
  const [input, setInput] = useState(sample ?? DEFAULT_SAMPLE)
  const parsed = useMemo(() => parseDirtyHex(input), [input])
  return (
    <div className="flex flex-col gap-2">
      <Textarea
        className="font-mono text-sm"
        rows={3}
        spellCheck={false}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="hex, например: 01 03 0x10,AB c4 0b"
      />
      <div className="font-mono text-xs text-muted-foreground">
        <div>
          {parsed.bytes.length} байт:{" "}
          <span className="text-foreground">{bytesToHex(parsed.bytes) || "—"}</span>
        </div>
        {parsed.ignored.length > 0 && (
          <div>Проигнорировано: {parsed.ignored.join(", ")}</div>
        )}
      </div>
    </div>
  )
}