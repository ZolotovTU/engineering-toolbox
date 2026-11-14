"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { ToolPanel } from "@/components/tool-panel"
import { usePersistedInput } from "@/hooks/use-persisted"
import { bytesToHex, parseDirtyHex } from "@/lib/hex"
import { decodeProtobuf, flattenFields } from "@/lib/protobuf"
import { cn } from "@/lib/utils"

const SAMPLES = [
  { label: "V1 · varint", hex: "08 96 01" },
  { label: "V2 · вложенное", hex: "1A 03 08 96 01" },
  {
    label: "V3 · все типы",
    hex: "08 AC 02 12 05 68 65 6C 6C 6F 25 00 00 C0 3F 30 03 39 00 00 00 00 00 00 F8 3F",
  },
  {
    label: "V4 · uint64",
    hex: "28 FF FF FF FF FF FF FF FF FF 01",
  },
  { label: "группа", hex: "0B 08 96 01 0C" },
  { label: "обрыв", hex: "08 80" },
  { label: "wire type 6", hex: "0E 00" },
]

const WIRE_NAMES: Record<number, string> = {
  0: "varint",
  1: "I64",
  2: "LEN",
  3: "SGROUP",
  4: "EGROUP",
  5: "I32",
}

const DEFAULT_INPUT =
  "08 AC 02 12 05 68 65 6C 6C 6F 25 00 00 C0 3F 30 03 39 00 00 00 00 00 00 F8 3F"

/** Protobuf wire-format decoder: tree of fields without a .proto schema. */
export function ProtobufTab() {
  const [input, setInput] = usePersistedInput("protobuf", DEFAULT_INPUT)
  const [copied, setCopied] = useState(false)

  const parsed = useMemo(() => parseDirtyHex(input), [input])
  const decoded = useMemo(() => decodeProtobuf(parsed.bytes), [parsed])
  const rows = useMemo(() => flattenFields(decoded.fields), [decoded])
  const normalized = useMemo(() => bytesToHex(parsed.bytes), [parsed])

  async function copy() {
    if (!normalized) return
    try {
      await navigator.clipboard.writeText(normalized)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      // Clipboard API may be unavailable outside secure contexts.
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <ToolPanel index="01" title="Wire decoder">
        <div className="flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <Button
              key={s.label}
              size="xs"
              variant="outline"
              onClick={() => setInput(s.hex)}
            >
              {s.label}
            </Button>
          ))}
        </div>
        <Textarea
          rows={3}
          spellCheck={false}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="08 96 01 · 0x08, 0x96 1A 03"
        />
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
          <Badge variant={decoded.error ? "destructive" : "default"}>
            {decoded.error ? "разбор с ошибкой" : "разобрано"}
          </Badge>
          <Badge variant="secondary">{parsed.bytes.length} байт</Badge>
          <Badge variant="secondary">{decoded.fields.length} полей</Badge>
          {parsed.ignored.length > 0 && (
            <span className="text-muted-foreground">
              пропущено: {parsed.ignored.join(", ")}
            </span>
          )}
        </div>
        {decoded.error && (
          <p role="alert" className="text-xs text-destructive">
            {decoded.error}
          </p>
        )}
        {normalized && (
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <span className="text-muted-foreground">нормализовано:</span>
            <span className="text-foreground">{normalized}</span>
            <Button size="xs" variant="ghost" onClick={copy}>
              {copied ? "✓ скопировано" : "копировать"}
            </Button>
          </div>
        )}
      </ToolPanel>

      <ToolPanel index="02" title="Дерево полей">
        {rows.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Нет разобранных полей: проверьте hex-дамп.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse font-mono text-xs">
              <thead>
                <tr className="text-left font-mono text-[0.6rem] tracking-[0.12em] text-muted-foreground uppercase">
                  <th className="border-b border-border/60 py-1 pr-3 font-normal">
                    Смещ.
                  </th>
                  <th className="border-b border-border/60 py-1 pr-3 font-normal">
                    Поле
                  </th>
                  <th className="border-b border-border/60 py-1 pr-3 font-normal">
                    Байты
                  </th>
                  <th className="border-b border-border/60 py-1 font-normal">
                    Значения
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((f) => (
                  <tr key={`${f.path}-${f.offset}`} className="align-top">
                    <td className="border-b border-border/30 py-1 pr-3 text-muted-foreground">
                      {f.offset}
                    </td>
                    <td
                      className={cn(
                        "border-b border-border/30 py-1 pr-3 whitespace-nowrap",
                        f.depth === 1 && "pl-3",
                        f.depth > 1 && "pl-6"
                      )}
                    >
                      {f.depth > 0 && (
                        <span aria-hidden className="text-muted-foreground">
                          ↳{" "}
                        </span>
                      )}
                      <span className="text-foreground">{f.path}</span>{" "}
                      <span className="text-muted-foreground">
                        {WIRE_NAMES[f.wireType] ?? f.wireType}
                      </span>
                    </td>
                    <td className="max-w-40 border-b border-border/30 py-1 pr-3 break-all text-muted-foreground">
                      {f.raw}
                    </td>
                    <td className="border-b border-border/30 py-1">
                      <div className="flex flex-col gap-0.5">
                        {f.values.map((v) => (
                          <span key={v.label} className="text-[0.7rem]">
                            <span className="text-muted-foreground">
                              {v.label}:
                            </span>{" "}
                            <span className="text-foreground">{v.value}</span>
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
