"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ToolPanel } from "@/components/tool-panel"
import { usePersistedInput } from "@/hooks/use-persisted"
import { computeAll, runSelfTest, type SelfTestEntry } from "@/lib/crc"
import { bytesToHex, parseDirtyHex } from "@/lib/hex"

type Mode = "hex" | "text"

const DEFAULT_HEX = "01 03 00 00 00 02"

/** CRC/checksum calculator: 9 algorithms at once, LE/BE output, self-test. */
export function CrcTab() {
  const [mode, setMode] = useState<Mode>("hex")
  const [input, setInput] = usePersistedInput("crc", DEFAULT_HEX)
  const [copied, setCopied] = useState<string | null>(null)
  const [selfTest, setSelfTest] = useState<SelfTestEntry[] | null>(null)

  const parsed = useMemo(
    () => (mode === "hex" ? parseDirtyHex(input) : null),
    [mode, input]
  )
  const bytes = useMemo(
    () => (mode === "hex" ? parsed!.bytes : new TextEncoder().encode(input)),
    [mode, parsed, input]
  )
  const results = useMemo(() => computeAll(bytes), [bytes])
  const selfTestOk = selfTest?.every((t) => t.ok) ?? false

  async function copy(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 1200)
    } catch {
      // Clipboard API may be unavailable outside secure contexts.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ToolPanel index="01" title="Входные данные">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono text-[0.65rem] tracking-[0.16em] text-muted-foreground uppercase">
            Режим
          </span>
          <Button
            size="xs"
            variant={mode === "hex" ? "default" : "outline"}
            onClick={() => setMode("hex")}
          >
            hex
          </Button>
          <Button
            size="xs"
            variant={mode === "text" ? "default" : "outline"}
            onClick={() => setMode("text")}
          >
            ASCII
          </Button>
        </div>
        <Textarea
          rows={3}
          spellCheck={false}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <div className="font-mono text-xs text-muted-foreground">
          {bytes.length} байт:{" "}
          <span className="text-foreground">{bytesToHex(bytes) || "—"}</span>
          {parsed && parsed.ignored.length > 0 && (
            <div>Проигнорировано: {parsed.ignored.join(", ")}</div>
          )}
        </div>
      </ToolPanel>

      <ToolPanel index="02" title="Контрольные суммы">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse font-mono text-xs">
            <thead>
              <tr className="text-left font-mono text-[0.6rem] tracking-[0.12em] text-muted-foreground uppercase">
                <th className="border-b border-border/60 py-1 pr-2 font-normal">
                  Алгоритм
                </th>
                <th className="border-b border-border/60 py-1 pr-2 font-normal">
                  BE
                </th>
                <th className="border-b border-border/60 py-1 pr-2 font-normal">
                  LE
                </th>
                <th className="border-b border-border/60 py-1 font-normal" />
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id}>
                  <td className="border-b border-border/30 py-1 pr-2">
                    {r.name}
                  </td>
                  <td className="border-b border-border/30 py-1 pr-2 text-foreground">
                    {r.be}
                  </td>
                  <td className="border-b border-border/30 py-1 pr-2 text-muted-foreground">
                    {r.width === 8 ? "—" : r.le}
                  </td>
                  <td className="border-b border-border/30 py-1">
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => copy(r.id, r.be)}
                    >
                      {copied === r.id ? "✓ скопировано" : "копировать"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setSelfTest(runSelfTest())}
          >
            Проверить себя
          </Button>
          {selfTest && (
            <>
              <Badge variant={selfTestOk ? "default" : "destructive"}>
                self-test: {selfTestOk ? "OK" : "FAIL"}
              </Badge>
              {selfTest.map((t) => (
                <Badge key={t.id} variant={t.ok ? "secondary" : "destructive"}>
                  {t.name}: {t.ok ? "OK" : "FAIL"}
                </Badge>
              ))}
            </>
          )}
        </div>
      </ToolPanel>
    </div>
  )
}
