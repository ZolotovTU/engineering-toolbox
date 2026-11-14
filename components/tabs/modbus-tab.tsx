"use client"

import { useMemo, useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ToolPanel } from "@/components/tool-panel"
import { ModbusFrameSchema } from "@/components/modbus-frame-schema"
import { sanitizeInteger } from "@/lib/units"
import { usePersistedInput } from "@/hooks/use-persisted"
import { bytesToHex, parseDirtyHex } from "@/lib/hex"
import {
  encodeRequest,
  parseModbusRtu,
  type ModbusFunction,
  type ModbusKind,
} from "@/lib/modbus"

const SAMPLES = [
  { label: "чтение (OK)", hex: "01 03 00 00 00 02 C4 0B" },
  { label: "ответ (OK)", hex: "01 03 04 00 E6 00 14 1B CB" },
  { label: "битый CRC", hex: "01 03 00 00 00 02 C4 0C" },
  { label: "исключение", hex: "01 83 02 C0 F1" },
]

const FN_OPTIONS: { value: ModbusFunction; label: string }[] = [
  { value: 1, label: "0x01 — чтение катушек" },
  { value: 2, label: "0x02 — чтение дискретных входов" },
  { value: 3, label: "0x03 — чтение holding-регистров" },
  { value: 4, label: "0x04 — чтение input-регистров" },
  { value: 5, label: "0x05 — запись катушки" },
  { value: 6, label: "0x06 — запись регистра" },
]

const KIND_LABELS: Record<ModbusKind, string> = {
  request: "запрос",
  response: "ответ",
  echo: "запрос/ответ (эхо)",
  exception: "исключение",
  unknown: "неизвестно",
}

/** Modbus RTU inspector: frame parser with CRC check + request encoder. */
export function ModbusTab() {
  const [input, setInput] = usePersistedInput("modbus", SAMPLES[0].hex)
  const [copied, setCopied] = useState<string | null>(null)

  // Encoder form state (kept as strings; parsed on use to allow "0x00" input).
  const [slaveRaw, setSlaveRaw] = useState("1")
  const [fn, setFn] = useState<ModbusFunction>(3)
  const [addrRaw, setAddrRaw] = useState("0")
  const [valueRaw, setValueRaw] = useState("2")

  const parsed = useMemo(() => parseDirtyHex(input), [input])
  const decoded = useMemo(() => parseModbusRtu(parsed.bytes), [parsed])

  const encoded = useMemo(
    () =>
      encodeRequest({
        slave: Number(slaveRaw),
        fn,
        addr: Number(addrRaw),
        value: Number(valueRaw),
      }),
    [slaveRaw, fn, addrRaw, valueRaw]
  )
  const encodedHex = useMemo(
    () => (encoded.bytes.length ? bytesToHex(encoded.bytes) : ""),
    [encoded]
  )

  const valueLabel =
    fn <= 4 ? "количество" : fn === 5 ? "значение (0/1)" : "значение (0–65535)"

  async function copy(id: string, text: string) {
    if (!text) return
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
      <ToolPanel index="01" title="Разбор кадра">
        <div className="flex flex-wrap gap-1.5">
          {SAMPLES.map((s) => (
            <Button
              key={s.hex}
              size="xs"
              variant="outline"
              onClick={() => setInput(s.hex)}
            >
              {s.label}
            </Button>
          ))}
        </div>
        <Textarea
          rows={2}
          spellCheck={false}
          value={input}
          onChange={(e) => setInput(e.target.value)}
        />
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <Badge variant={decoded.crcOk ? "default" : "destructive"}>
            CRC: {decoded.crcOk ? "OK" : "BAD"}
          </Badge>
          <Badge variant="secondary">{KIND_LABELS[decoded.kind]}</Badge>
          <span className="text-foreground">{decoded.summary}</span>
        </div>
        <ModbusFrameSchema
          className="max-w-lg"
          kind={decoded.kind === "response" ? "response" : "request"}
          bytes={
            parsed.bytes.length
              ? bytesToHex(parsed.bytes).split(" ")
              : undefined
          }
        />
        {decoded.error && (
          <p role="alert" className="text-xs text-destructive">
            {decoded.error}
          </p>
        )}
        {parsed.bytes.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse font-mono text-xs">
              <thead>
                <tr className="text-left font-mono text-[0.6rem] tracking-[0.12em] text-muted-foreground uppercase">
                  <th className="border-b border-border/60 py-1 pr-3 font-normal">
                    Смещ.
                  </th>
                  <th className="border-b border-border/60 py-1 pr-3 font-normal">
                    Байты
                  </th>
                  <th className="border-b border-border/60 py-1 font-normal">
                    Поле
                  </th>
                </tr>
              </thead>
              <tbody>
                {decoded.fields.map((f, i) => (
                  <tr key={i}>
                    <td className="border-b border-border/30 py-1 pr-3 text-muted-foreground">
                      {f.offset}
                    </td>
                    <td className="border-b border-border/30 py-1 pr-3 text-foreground">
                      {f.bytes}
                    </td>
                    <td className="border-b border-border/30 py-1">{f.name}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ToolPanel>

      <ToolPanel index="02" title="Кодировщик запроса">
        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              slave (1–247)
            </span>
            <Input
              className="h-8"
              value={slaveRaw}
              onChange={(e) => setSlaveRaw(sanitizeInteger(e.target.value))}
              spellCheck={false}
              inputMode="numeric"
            />
          </label>
          <div className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              функция
            </span>
            <Select
              items={FN_OPTIONS.map((o) => ({
                value: String(o.value),
                label: o.label,
              }))}
              value={String(fn)}
              onValueChange={(next) => {
                if (next) setFn(Number(next) as ModbusFunction)
              }}
            >
              <SelectTrigger
                className="h-8 w-full font-mono text-sm"
                aria-label="Функция Modbus"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FN_OPTIONS.map((o) => (
                  <SelectItem
                    key={o.value}
                    value={String(o.value)}
                    className="font-mono text-xs"
                  >
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              адрес (0–65535)
            </span>
            <Input
              className="h-8"
              value={addrRaw}
              onChange={(e) => setAddrRaw(sanitizeInteger(e.target.value))}
              spellCheck={false}
              inputMode="numeric"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[0.65rem] text-muted-foreground">
              {valueLabel}
            </span>
            <Input
              className="h-8"
              value={valueRaw}
              onChange={(e) => setValueRaw(sanitizeInteger(e.target.value))}
              spellCheck={false}
              inputMode="numeric"
            />
          </label>
        </div>
        {encoded.error ? (
          <p role="alert" className="text-xs text-destructive">
            {encoded.error}
          </p>
        ) : (
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="text-foreground">{encodedHex}</span>
            <Button
              size="xs"
              variant="ghost"
              onClick={() => copy("encoder", encodedHex)}
            >
              {copied === "encoder" ? "✓ скопировано" : "копировать"}
            </Button>
          </div>
        )}
      </ToolPanel>
    </div>
  )
}
