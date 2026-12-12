"use client"

import { useMemo } from "react"
import { Input } from "@/components/ui/input"
import { ToolPanel } from "@/components/tool-panel"
import { OpampSchematic } from "@/components/opamp-schemas"
import { useStoredState } from "@/hooks/use-persisted"
import {
  calculateOpamp,
  type OpampCircuitId,
  type OpampInput,
  type OpampOutcome,
} from "@/lib/opamp"

type FormState = {
  circuit: OpampCircuitId
  rIn: string
  rF: string
  rFInt: string
  c: string
  v1: string
  v2: string
  vRef: string
  vOH: string
  vOL: string
  gbw: string
  aOpen: string
  tolerance: string
}

const CIRCUITS: Array<{ id: OpampCircuitId; label: string }> = [
  { id: "inverting", label: "Инвертирующий" },
  { id: "non-inverting", label: "Неинвертирующий" },
  { id: "buffer", label: "Повторитель" },
  { id: "difference", label: "Дифференциальный" },
  { id: "integrator", label: "Интегратор" },
  { id: "schmitt", label: "Компаратор с гистерезисом" },
]

const DEFAULT_FORM: FormState = {
  circuit: "inverting",
  rIn: "10000",
  rF: "100000",
  rFInt: "",
  c: "0.0000001",
  v1: "1",
  v2: "1.5",
  vRef: "0",
  vOH: "5",
  vOL: "-5",
  gbw: "",
  aOpen: "",
  tolerance: "",
}

/**
 * Digits, one decimal separator, a leading minus and an optional exponent
 * (`1e-7`), so scientific input survives typing.
 */
function sanitizeSigned(raw: string): string {
  let text = raw
    .replace(/[−–]/g, "-")
    .replace(/,/g, ".")
    .replace(/[^0-9.eE+-]/g, "")
  const negative = text.startsWith("-")
  text = text.replace(/^[+-]/, "")
  const [mantissaRaw, ...expRaw] = text.split(/[eE]/)
  const digits = mantissaRaw.replace(/[^0-9.]/g, "")
  const dot = digits.indexOf(".")
  const mantissa =
    dot === -1
      ? digits
      : digits.slice(0, dot + 1) + digits.slice(dot + 1).replace(/\./g, "")
  let out = (negative ? "-" : "") + mantissa
  if (expRaw.length > 0) {
    out += "e" + expRaw.join("").replace(/[^0-9-]/g, "")
  }
  return out
}

function parseOptional(value: string): number | undefined {
  const trimmed = value.trim()
  if (trimmed === "" || trimmed === "-" || trimmed === ".") return undefined
  return Number(trimmed)
}

/** Four significant digits without trailing zeros, e.g. −10, 0.0909. */
function fmt(value: number, digits = 4): string {
  if (!Number.isFinite(value)) return "—"
  const text = value.toPrecision(digits)
  if (text.includes("e")) return value.toExponential(2)
  // Strip trailing zeros only after a decimal point: 1000 must stay 1000.
  return text.includes(".") ? text.replace(/\.?0+$/, "") : text
}

function formatHz(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 1e6) return `${fmt(value / 1e6)} МГц`
  if (abs >= 1e3) return `${fmt(value / 1e3)} кГц`
  return `${fmt(value)} Гц`
}

function Field({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="font-mono text-[0.65rem] text-muted-foreground"
      >
        {label}
      </label>
      <Input
        id={id}
        className="h-8 font-mono text-xs"
        value={value}
        onChange={(event) => onChange(sanitizeSigned(event.target.value))}
        spellCheck={false}
        inputMode="decimal"
      />
    </div>
  )
}

function Row({ label, value, primary }: { label: string; value: string; primary?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/30 py-1 font-mono text-xs last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className={primary ? "text-primary" : "text-foreground"}>{value}</span>
    </div>
  )
}

// Only the fields visible for the selected circuit are sent to the core, so a
// stale value from another circuit cannot produce a hidden validation error.
const FIELDS_BY_CIRCUIT: Record<OpampCircuitId, Array<keyof OpampInput>> = {
  inverting: ["rIn", "rF"],
  "non-inverting": ["rIn", "rF"],
  buffer: [],
  difference: ["rIn", "rF", "v1", "v2", "tolerance"],
  integrator: ["rIn", "c", "rF"],
  schmitt: ["rIn", "rF", "vRef", "vOH", "vOL"],
}

function buildInput(form: FormState): OpampInput {
  const input: OpampInput = { circuit: form.circuit }
  const rawByKey: Partial<Record<keyof OpampInput, string>> = {
    rIn: form.rIn,
    rF: form.circuit === "integrator" ? (form.rFInt ?? "") : form.rF,
    c: form.c,
    v1: form.v1,
    v2: form.v2,
    vRef: form.vRef,
    vOH: form.vOH,
    vOL: form.vOL,
    gbw: form.gbw,
    aOpen: form.aOpen,
    tolerance: form.tolerance,
  }
  const extras: Array<keyof OpampInput> = []
  if (form.circuit !== "integrator" && form.circuit !== "schmitt") {
    extras.push("gbw")
  }
  if (form.circuit !== "integrator" && form.circuit !== "schmitt") {
    extras.push("aOpen")
  }
  const fields = [...FIELDS_BY_CIRCUIT[form.circuit], ...extras]
  for (const key of fields) {
    const raw = rawByKey[key]
    if (raw === undefined) continue
    const value = parseOptional(raw)
    if (value !== undefined) {
      ;(input as Record<string, unknown>)[key] = value
    }
  }
  return input
}

export function OpampTab() {
  const [form, setForm] = useStoredState<FormState>("opamp:form", DEFAULT_FORM)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const outcome: OpampOutcome = useMemo(
    () => calculateOpamp(buildInput(form)),
    [form]
  )

  // GBW only matters where noise gain exists; A only where beta exists.
  const showsBandwidth =
    form.circuit !== "integrator" && form.circuit !== "schmitt"
  const showsLoopGain =
    form.circuit !== "integrator" && form.circuit !== "schmitt"

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        {CIRCUITS.map((circuit) => {
          const active = form.circuit === circuit.id
          return (
            <button
              key={circuit.id}
              type="button"
              aria-pressed={active}
              onClick={() => set("circuit", circuit.id)}
              className={
                "rounded-md border px-2.5 py-1 font-mono text-[0.65rem] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none " +
                (active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground hover:text-foreground")
              }
            >
              {circuit.label}
            </button>
          )
        })}
      </div>

      <ToolPanel index="01" title="Схема">
        <div className="flex justify-center">
          <OpampSchematic circuitId={form.circuit} />
        </div>
      </ToolPanel>

      <ToolPanel index="02" title="Расчёт обратной связи">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-3">
            {form.circuit === "inverting" && (
              <>
                <Field id="opamp-rin" label="Rin, Ом" value={form.rIn} onChange={(v) => set("rIn", v)} />
                <Field id="opamp-rf" label="Rf, Ом" value={form.rF} onChange={(v) => set("rF", v)} />
              </>
            )}
            {form.circuit === "non-inverting" && (
              <>
                <Field id="opamp-rg" label="Rg, Ом" value={form.rIn} onChange={(v) => set("rIn", v)} />
                <Field id="opamp-rf" label="Rf, Ом" value={form.rF} onChange={(v) => set("rF", v)} />
              </>
            )}
            {form.circuit === "difference" && (
              <>
                <Field id="opamp-rin" label="Rin, Ом" value={form.rIn} onChange={(v) => set("rIn", v)} />
                <Field id="opamp-rf" label="Rf, Ом" value={form.rF} onChange={(v) => set("rF", v)} />
                <Field id="opamp-v1" label="V1, В" value={form.v1} onChange={(v) => set("v1", v)} />
                <Field id="opamp-v2" label="V2, В" value={form.v2} onChange={(v) => set("v2", v)} />
                <Field
                  id="opamp-tolerance"
                  label="Допуск резисторов (0…1)"
                  value={form.tolerance}
                  onChange={(v) => set("tolerance", v)}
                />
              </>
            )}
            {form.circuit === "integrator" && (
              <>
                <Field id="opamp-rin" label="Rin, Ом" value={form.rIn} onChange={(v) => set("rIn", v)} />
                <Field id="opamp-c" label="C, Ф" value={form.c} onChange={(v) => set("c", v)} />
                <Field
                  id="opamp-rf-int"
                  label="Rf (опционально), Ом"
                  value={form.rFInt ?? ""}
                  onChange={(v) => set("rFInt", v)}
                />
              </>
            )}
            {form.circuit === "schmitt" && (
              <>
                <Field id="opamp-r1" label="R1, Ом" value={form.rIn} onChange={(v) => set("rIn", v)} />
                <Field id="opamp-r2" label="R2, Ом" value={form.rF} onChange={(v) => set("rF", v)} />
                <Field id="opamp-vref" label="Vref, В" value={form.vRef} onChange={(v) => set("vRef", v)} />
                <Field id="opamp-voh" label="Voh, В" value={form.vOH} onChange={(v) => set("vOH", v)} />
                <Field id="opamp-vol" label="Vol, В" value={form.vOL} onChange={(v) => set("vOL", v)} />
              </>
            )}

            {(showsBandwidth || showsLoopGain) && (
              <div className="grid grid-cols-2 gap-3">
                {showsBandwidth && (
                  <Field id="opamp-gbw" label="GBW, Гц" value={form.gbw} onChange={(v) => set("gbw", v)} />
                )}
                {showsLoopGain && (
                  <Field id="opamp-aopen" label="A, раз" value={form.aOpen} onChange={(v) => set("aOpen", v)} />
                )}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1">
            {outcome.ok ? (
              <>
                {outcome.result.gain !== undefined && (
                  <Row label="K" value={fmt(outcome.result.gain)} primary />
                )}
                {outcome.result.gainDb !== undefined && (
                  <Row label="K, дБ" value={`${fmt(outcome.result.gainDb, 3)} дБ`} />
                )}
                {outcome.result.beta !== undefined && (
                  <Row label="β" value={fmt(outcome.result.beta)} />
                )}
                {outcome.result.noiseGain !== undefined && (
                  <Row label="Noise gain" value={fmt(outcome.result.noiseGain)} />
                )}
                {outcome.result.bandwidth !== undefined && (
                  <Row label="Полоса" value={formatHz(outcome.result.bandwidth)} />
                )}
                {outcome.result.loopGain !== undefined && (
                  <Row label="Петлевое усиление T" value={fmt(outcome.result.loopGain)} />
                )}
                {outcome.result.realGain !== undefined && (
                  <Row label="Реальное K" value={fmt(outcome.result.realGain)} />
                )}
                {outcome.result.vout !== undefined && (
                  <Row label="Vout" value={`${fmt(outcome.result.vout)} В`} primary />
                )}
                {outcome.result.cornerFrequency !== undefined && (
                  <Row label="fc" value={formatHz(outcome.result.cornerFrequency)} primary />
                )}
                {outcome.result.dcGain !== undefined && (
                  <Row label="K на DC" value={fmt(outcome.result.dcGain)} />
                )}
                {outcome.result.thresholds && (
                  <>
                    <Row label="Vth" value={fmt(outcome.result.thresholds.vth)} primary />
                    <Row label="Vtl" value={fmt(outcome.result.thresholds.vtl)} primary />
                    <Row
                      label="Гистерезис"
                      value={fmt(outcome.result.thresholds.hysteresis)}
                    />
                  </>
                )}
                {outcome.result.cmrrDb !== undefined && (
                  <Row label="CMRR (оценка)" value={`${fmt(outcome.result.cmrrDb, 3)} дБ`} />
                )}
              </>
            ) : (
              <div
                role="alert"
                className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 font-mono text-xs text-destructive"
              >
                {outcome.error}
              </div>
            )}
          </div>
        </div>
      </ToolPanel>

      <ToolPanel index="03" title="Подсказки">
        <div className="flex flex-col gap-2 font-sans text-xs text-muted-foreground">
          <p>
            β — коэффициент обратной связи. Меньше β — выше noise gain, уже
            полоса: BW ≈ GBW / noise gain. Для линейных схем T = A·β и
            K = Kидеал·T/(1+T).
          </p>
          <p>
            Формулы — инженерная оценка для идеального ОУ, не замена
            симуляции.
          </p>
          {outcome.ok &&
            outcome.result.warnings.map((warning) => (
              <p key={warning} className="text-destructive">
                {warning}
              </p>
            ))}
        </div>
      </ToolPanel>
    </div>
  )
}
