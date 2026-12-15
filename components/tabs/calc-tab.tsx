"use client"

import { useId, useMemo } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { ToolPanel } from "@/components/tool-panel"
import { SmdMarking } from "@/components/tabs/smd-tab"
import {
  DividerSchema,
  LedSchema,
  OhmSchema,
  RcSchema,
  ResistorBandsSchema,
} from "@/components/calc-schemas"
import { useStoredState } from "@/hooks/use-persisted"
import {
  BAND_COLORS,
  DIGIT_COLORS,
  MULTIPLIER_COLORS,
  TOLERANCE_COLORS,
  decodeResistorBands,
  dividerForward,
  dividerReverse,
  ledResistor,
  nearestE24,
  rcCapacitance,
  rcCutoff,
  rcResistance,
  solveOhm,
  type BandColor,
  type OhmKey,
  type Result,
} from "@/lib/calc"
import { formatSIUnit } from "@/lib/si"
import {
  CAPACITANCE_UNITS,
  CURRENT_UNITS,
  FREQUENCY_UNITS,
  POWER_UNITS,
  RESISTANCE_UNITS,
  VOLTAGE_UNITS,
  readValue,
  sanitizeDecimal,
  unitFactor,
  type Unit,
} from "@/lib/units"

type Parsed = { value: number | null; invalid: boolean }

/** Number input with a unit picker; the value is converted to base units. */
function UnitField({
  label,
  units,
  unit,
  value,
  onChange,
  onUnitChange,
}: {
  label: string
  units: Unit[]
  unit: string
  value: string
  onChange: (value: string) => void
  onUnitChange: (unit: string) => void
}) {
  const items = units.map((u) => ({ value: u.id, label: u.label }))
  const inputId = useId()

  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={inputId}
        className="font-mono text-[0.65rem] text-muted-foreground"
      >
        {label}
      </label>
      <div className="flex gap-1">
        <Input
          id={inputId}
          className="h-8 min-w-0 flex-1"
          value={value}
          onChange={(e) => onChange(sanitizeDecimal(e.target.value))}
          spellCheck={false}
          inputMode="decimal"
        />
        <Select
          items={items}
          value={unit}
          onValueChange={(next) => {
            if (next) onUnitChange(next)
          }}
        >
          <SelectTrigger
            className="h-8 w-20 shrink-0 font-mono text-xs"
            aria-label={`${label}: единица измерения`}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {units.map((u) => (
              <SelectItem key={u.id} value={u.id} className="font-mono text-xs">
                {u.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}


function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/30 py-1 font-mono text-xs">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-foreground">{value}</span>
    </div>
  )
}

function Alert({ text }: { text: string }) {
  return (
    <p role="alert" className="text-xs text-destructive">
      {text}
    </p>
  )
}

/** Single-line result of a calculation: rows or an error message. */
function ResultBlock<T>({
  result,
  rows,
}: {
  result: Result<T>
  rows: (value: T) => Array<[string, string]>
}) {
  if (!result.ok) return <Alert text={result.error} />
  return (
    <div className="flex flex-col">
      {rows(result.value).map(([label, value]) => (
        <Row key={label} label={label} value={value} />
      ))}
    </div>
  )
}

const MODES = [
  { value: "fc", label: "fc из R, C" },
  { value: "c", label: "C из R, fc" },
  { value: "r", label: "R из C, fc" },
] as const

type RcMode = (typeof MODES)[number]["value"]

const DIGIT_LABELS: Record<BandColor, string> = {
  black: "чёрный",
  brown: "коричневый",
  red: "красный",
  orange: "оранжевый",
  yellow: "жёлтый",
  green: "зелёный",
  blue: "синий",
  violet: "фиолетовый",
  gray: "серый",
  white: "белый",
  gold: "золотой",
  silver: "серебряный",
}

function BandSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: BandColor
  options: BandColor[]
  onChange: (value: BandColor) => void
}) {
  const items = options.map((c) => ({ value: c, label: DIGIT_LABELS[c] }))

  return (
    <div className="flex flex-col gap-1">
      <span className="font-mono text-[0.65rem] text-muted-foreground">
        {label}
      </span>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => {
          if (next) onChange(next as BandColor)
        }}
      >
        <SelectTrigger
          className="h-8 w-full font-mono text-xs"
          aria-label={label}
        >
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block size-3 shrink-0 rounded-full border border-border"
              style={{ backgroundColor: BAND_COLORS[value].hex }}
            />
            <SelectValue />
          </span>
        </SelectTrigger>
        <SelectContent>
          {options.map((c) => (
            <SelectItem key={c} value={c} className="font-mono text-xs">
              <span className="flex items-center gap-2">
                <span
                  aria-hidden
                  className="inline-block size-3 shrink-0 rounded-full border border-border"
                  style={{ backgroundColor: BAND_COLORS[c].hex }}
                />
                {DIGIT_LABELS[c]}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

/** Five electronics calculators; all inputs accept SI notation. */
export function CalcTab() {
  // 01 — Ohm's law
  const [ohm, setOhm] = useStoredState("calc:ohm", {
    u: "5",
    i: "",
    r: "250",
    p: "",
    uUnit: "v",
    iUnit: "a",
    rUnit: "ohm",
    pUnit: "w",
  })
  const ohmParsed = useMemo(
    () => ({
      u: readValue(ohm.u, unitFactor(VOLTAGE_UNITS, ohm.uUnit ?? "v")),
      i: readValue(ohm.i, unitFactor(CURRENT_UNITS, ohm.iUnit ?? "a")),
      r: readValue(ohm.r, unitFactor(RESISTANCE_UNITS, ohm.rUnit ?? "ohm")),
      p: readValue(ohm.p, unitFactor(POWER_UNITS, ohm.pUnit ?? "w")),
    }),
    [ohm]
  )
  const ohmInvalid = Object.values(ohmParsed).some((p) => p.invalid)
  const ohmComputed = useMemo(() => {
    const given = (Object.entries(ohmParsed) as Array<[OhmKey, Parsed]>)
      .filter(([, parsed]) => parsed.value !== null)
      .map(([field]) => field)
    return (["u", "i", "r", "p"] as OhmKey[]).filter((k) => !given.includes(k))
  }, [ohmParsed])
  const ohmResult = useMemo(
    () =>
      solveOhm({
        u: ohmParsed.u.value,
        i: ohmParsed.i.value,
        r: ohmParsed.r.value,
        p: ohmParsed.p.value,
      }),
    [ohmParsed]
  )

  // 02 — voltage divider
  const [divMode, setDivMode] = useStoredState<"forward" | "reverse">(
    "calc:div-mode",
    "forward"
  )
  const [div, setDiv] = useStoredState("calc:div", {
    vin: "5",
    r1: "10",
    r2: "10",
    vout: "2.5",
    vinUnit: "v",
    r1Unit: "kohm",
    r2Unit: "kohm",
    voutUnit: "v",
  })
  const divResult = useMemo(() => {
    const vin = readValue(
      div.vin,
      unitFactor(VOLTAGE_UNITS, div.vinUnit ?? "v")
    )
    const r1 = readValue(
      div.r1,
      unitFactor(RESISTANCE_UNITS, div.r1Unit ?? "kohm")
    )
    if (vin.invalid || r1.invalid) return null
    if (divMode === "forward") {
      const r2 = readValue(
        div.r2,
        unitFactor(RESISTANCE_UNITS, div.r2Unit ?? "kohm")
      )
      if (
        r2.invalid ||
        vin.value === null ||
        r1.value === null ||
        r2.value === null
      ) {
        return null
      }
      return dividerForward(vin.value, r1.value, r2.value)
    }
    const vout = readValue(
      div.vout,
      unitFactor(VOLTAGE_UNITS, div.voutUnit ?? "v")
    )
    if (
      vout.invalid ||
      vin.value === null ||
      r1.value === null ||
      vout.value === null
    ) {
      return null
    }
    return dividerReverse(vin.value, r1.value, vout.value)
  }, [div, divMode])

  // 03 — LED resistor
  const [led, setLed] = useStoredState("calc:led", {
    vin: "5",
    vf: "2",
    ifMa: "20",
    vinUnit: "v",
    vfUnit: "v",
    ifUnit: "ma",
  })
  const ledResult = useMemo(() => {
    const vin = readValue(
      led.vin,
      unitFactor(VOLTAGE_UNITS, led.vinUnit ?? "v")
    )
    const vf = readValue(led.vf, unitFactor(VOLTAGE_UNITS, led.vfUnit ?? "v"))
    const current = readValue(
      led.ifMa,
      unitFactor(CURRENT_UNITS, led.ifUnit ?? "ma")
    )
    if (vin.invalid || vf.invalid || current.invalid) return null
    if (vin.value === null || vf.value === null || current.value === null) {
      return null
    }
    // ledResistor expects milliamps.
    return ledResistor(vin.value, vf.value, current.value * 1000)
  }, [led])

  // 04 — RC filter
  const [rcMode, setRcMode] = useStoredState<RcMode>("calc:rc-mode", "fc")
  const [rc, setRc] = useStoredState("calc:rc", {
    r: "1",
    c: "100",
    fc: "1.59",
    rUnit: "kohm",
    cUnit: "nf",
    fcUnit: "khz",
  })
  const rcResult = useMemo(() => {
    const r = readValue(rc.r, unitFactor(RESISTANCE_UNITS, rc.rUnit ?? "kohm"))
    const c = readValue(rc.c, unitFactor(CAPACITANCE_UNITS, rc.cUnit ?? "nf"))
    const fc = readValue(rc.fc, unitFactor(FREQUENCY_UNITS, rc.fcUnit ?? "khz"))
    if (r.invalid || c.invalid || fc.invalid) return null
    if (rcMode === "fc") {
      if (r.value === null || c.value === null) return null
      return rcCutoff(r.value, c.value)
    }
    if (rcMode === "c") {
      if (r.value === null || fc.value === null) return null
      return rcCapacitance(r.value, fc.value)
    }
    if (c.value === null || fc.value === null) return null
    return rcResistance(c.value, fc.value)
  }, [rc, rcMode])

  // 05 — resistor colour code
  const [bandCount, setBandCount] = useStoredState<4 | 5>("calc:band-count", 4)
  const [bands, setBands] = useStoredState<BandColor[]>("calc:bands", [
    "yellow",
    "violet",
    "red",
    "gold",
  ])
  const activeBands = useMemo(
    () =>
      bandCount === bands.length
        ? bands
        : bandCount === 4
          ? (["yellow", "violet", "red", "gold"] as BandColor[])
          : (["brown", "black", "black", "red", "brown"] as BandColor[]),
    [bandCount, bands]
  )
  const bandResult = useMemo(
    () => decodeResistorBands(activeBands),
    [activeBands]
  )

  function setBand(index: number, color: BandColor) {
    setBands((prev) => {
      const next = (prev.length === bandCount ? prev : activeBands).slice()
      next[index] = color
      return next
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <ToolPanel index="01" title="Закон Ома">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start">
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <UnitField
                label="U"
                units={VOLTAGE_UNITS}
                unit={ohm.uUnit ?? "v"}
                value={ohm.u}
                onChange={(u) => setOhm((s) => ({ ...s, u }))}
                onUnitChange={(uUnit) => setOhm((s) => ({ ...s, uUnit }))}
              />
              <UnitField
                label="I"
                units={CURRENT_UNITS}
                unit={ohm.iUnit ?? "a"}
                value={ohm.i}
                onChange={(i) => setOhm((s) => ({ ...s, i }))}
                onUnitChange={(iUnit) => setOhm((s) => ({ ...s, iUnit }))}
              />
              <UnitField
                label="R"
                units={RESISTANCE_UNITS}
                unit={ohm.rUnit ?? "ohm"}
                value={ohm.r}
                onChange={(r) => setOhm((s) => ({ ...s, r }))}
                onUnitChange={(rUnit) => setOhm((s) => ({ ...s, rUnit }))}
              />
              <UnitField
                label="P"
                units={POWER_UNITS}
                unit={ohm.pUnit ?? "w"}
                value={ohm.p}
                onChange={(p) => setOhm((s) => ({ ...s, p }))}
                onUnitChange={(pUnit) => setOhm((s) => ({ ...s, pUnit }))}
              />
            </div>
            <p className="font-mono text-[0.65rem] text-muted-foreground">
              Заполните ровно два поля. Единицы выбираются списком.
            </p>
            {ohmInvalid ? (
              <Alert text="Не удалось разобрать значение. Введите число, например 4,7." />
            ) : (
              <ResultBlock
                result={ohmResult}
                rows={(v) => [
                  ["U", formatSIUnit(v.u, "В")],
                  ["I", formatSIUnit(v.i, "А")],
                  ["R", formatSIUnit(v.r, "Ом")],
                  ["P", formatSIUnit(v.p, "Вт")],
                ]}
              />
            )}
          </div>
          <OhmSchema highlight={ohmComputed} />
        </div>
      </ToolPanel>

      <ToolPanel index="02" title="Делитель напряжения">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                size="xs"
                variant={divMode === "forward" ? "default" : "outline"}
                onClick={() => setDivMode("forward")}
              >
                Vout из R1, R2
              </Button>
              <Button
                size="xs"
                variant={divMode === "reverse" ? "default" : "outline"}
                onClick={() => setDivMode("reverse")}
              >
                R2 из Vout
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <UnitField
                label="Vin"
                units={VOLTAGE_UNITS}
                unit={div.vinUnit ?? "v"}
                value={div.vin}
                onChange={(vin) => setDiv((s) => ({ ...s, vin }))}
                onUnitChange={(vinUnit) => setDiv((s) => ({ ...s, vinUnit }))}
              />
              <UnitField
                label="R1"
                units={RESISTANCE_UNITS}
                unit={div.r1Unit ?? "kohm"}
                value={div.r1}
                onChange={(r1) => setDiv((s) => ({ ...s, r1 }))}
                onUnitChange={(r1Unit) => setDiv((s) => ({ ...s, r1Unit }))}
              />
              {divMode === "forward" ? (
                <UnitField
                  label="R2"
                  units={RESISTANCE_UNITS}
                  unit={div.r2Unit ?? "kohm"}
                  value={div.r2}
                  onChange={(r2) => setDiv((s) => ({ ...s, r2 }))}
                  onUnitChange={(r2Unit) => setDiv((s) => ({ ...s, r2Unit }))}
                />
              ) : (
                <UnitField
                  label="Vout"
                  units={VOLTAGE_UNITS}
                  unit={div.voutUnit ?? "v"}
                  value={div.vout}
                  onChange={(vout) => setDiv((s) => ({ ...s, vout }))}
                  onUnitChange={(voutUnit) =>
                    setDiv((s) => ({ ...s, voutUnit }))
                  }
                />
              )}
            </div>
            {divResult === null ? (
              <Alert text="Заполните нужные поля числами вида 4.7k, 100n." />
            ) : divResult.ok ? (
              divMode === "forward" ? (
                <div className="flex flex-col">
                  <Row
                    label="Vout"
                    value={formatSIUnit(
                      (divResult.value as { vout: number }).vout,
                      "В"
                    )}
                  />
                  <Row
                    label="ток"
                    value={formatSIUnit(
                      (divResult.value as { current: number }).current,
                      "А"
                    )}
                  />
                  <Row
                    label="P(R1)"
                    value={formatSIUnit(
                      (divResult.value as { p1: number }).p1,
                      "Вт"
                    )}
                  />
                  <Row
                    label="P(R2)"
                    value={formatSIUnit(
                      (divResult.value as { p2: number }).p2,
                      "Вт"
                    )}
                  />
                </div>
              ) : (
                <Row
                  label="R2"
                  value={formatSIUnit(
                    (divResult.value as { r2: number }).r2,
                    "Ом"
                  )}
                />
              )
            ) : (
              <Alert text={divResult.error} />
            )}
          </div>
          <DividerSchema highlight={divMode === "forward" ? "vout" : "r2"} />
        </div>
      </ToolPanel>

      <ToolPanel index="03" title="Резистор для светодиода">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start">
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <UnitField
                label="Vin"
                units={VOLTAGE_UNITS}
                unit={led.vinUnit ?? "v"}
                value={led.vin}
                onChange={(vin) => setLed((s) => ({ ...s, vin }))}
                onUnitChange={(vinUnit) => setLed((s) => ({ ...s, vinUnit }))}
              />
              <UnitField
                label="Vf"
                units={VOLTAGE_UNITS}
                unit={led.vfUnit ?? "v"}
                value={led.vf}
                onChange={(vf) => setLed((s) => ({ ...s, vf }))}
                onUnitChange={(vfUnit) => setLed((s) => ({ ...s, vfUnit }))}
              />
              <UnitField
                label="If"
                units={CURRENT_UNITS}
                unit={led.ifUnit ?? "ma"}
                value={led.ifMa}
                onChange={(ifMa) => setLed((s) => ({ ...s, ifMa }))}
                onUnitChange={(ifUnit) => setLed((s) => ({ ...s, ifUnit }))}
              />
            </div>
            {ledResult === null ? (
              <Alert text="Заполните нужные поля числами вида 4.7k, 100n." />
            ) : (
              <ResultBlock
                result={ledResult}
                rows={(v) => [
                  ["R расчётный", formatSIUnit(v.resistor, "Ом")],
                  ["E24", formatSIUnit(v.nearest, "Ом")],
                  ["P резистора", formatSIUnit(v.power, "Вт")],
                ]}
              />
            )}
          </div>
          <LedSchema />
        </div>
      </ToolPanel>

      <ToolPanel index="04" title="RC-фильтр">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px] sm:items-start">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {MODES.map((m) => (
                <Button
                  key={m.value}
                  size="xs"
                  variant={rcMode === m.value ? "default" : "outline"}
                  onClick={() => setRcMode(m.value)}
                >
                  {m.label}
                </Button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <UnitField
                label="R"
                units={RESISTANCE_UNITS}
                unit={rc.rUnit ?? "kohm"}
                value={rc.r}
                onChange={(r) => setRc((s) => ({ ...s, r }))}
                onUnitChange={(rUnit) => setRc((s) => ({ ...s, rUnit }))}
              />
              <UnitField
                label="C"
                units={CAPACITANCE_UNITS}
                unit={rc.cUnit ?? "nf"}
                value={rc.c}
                onChange={(c) => setRc((s) => ({ ...s, c }))}
                onUnitChange={(cUnit) => setRc((s) => ({ ...s, cUnit }))}
              />
              <UnitField
                label="fc"
                units={FREQUENCY_UNITS}
                unit={rc.fcUnit ?? "khz"}
                value={rc.fc}
                onChange={(fc) => setRc((s) => ({ ...s, fc }))}
                onUnitChange={(fcUnit) => setRc((s) => ({ ...s, fcUnit }))}
              />
            </div>
            {rcMode === "fc" && (
              <span className="font-mono text-[0.65rem] text-muted-foreground">
                Для fc заполните R и C.
              </span>
            )}
            {rcResult === null ? (
              <Alert text="Заполните нужные поля числами вида 1k, 100n, 1.59k." />
            ) : rcResult.ok && rcMode === "fc" ? (
              <div className="flex flex-col">
                <Row
                  label="fc"
                  value={formatSIUnit(
                    (rcResult.value as { fc: number }).fc,
                    "Гц"
                  )}
                />
                <Row
                  label="период"
                  value={formatSIUnit(
                    (rcResult.value as { period: number }).period,
                    "с"
                  )}
                />
              </div>
            ) : rcResult.ok && rcMode === "c" ? (
              <Row
                label="C"
                value={formatSIUnit((rcResult.value as { c: number }).c, "Ф")}
              />
            ) : rcResult.ok ? (
              <Row
                label="R"
                value={formatSIUnit((rcResult.value as { r: number }).r, "Ом")}
              />
            ) : (
              <Alert text={rcResult.error} />
            )}
            <p className="font-mono text-[0.65rem] text-muted-foreground">
              fc = 1 / (2πRC). Единицы выбираются списком.
            </p>
          </div>
          <RcSchema highlight={rcMode} />
        </div>
      </ToolPanel>

      <ToolPanel index="05" title="Цветовая маркировка резистора">
        <div className="flex items-center gap-1.5">
          <Button
            size="xs"
            variant={bandCount === 4 ? "default" : "outline"}
            onClick={() => setBandCount(4)}
          >
            4 полосы
          </Button>
          <Button
            size="xs"
            variant={bandCount === 5 ? "default" : "outline"}
            onClick={() => setBandCount(5)}
          >
            5 полос
          </Button>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {activeBands.map((color, index) => {
            const isTolerance = index === bandCount - 1
            const isMultiplier = index === bandCount - 2
            return (
              <BandSelect
                key={index}
                label={
                  isTolerance
                    ? "допуск"
                    : isMultiplier
                      ? "множитель"
                      : `цифра ${index + 1}`
                }
                value={color}
                options={
                  isTolerance
                    ? TOLERANCE_COLORS
                    : isMultiplier
                      ? MULTIPLIER_COLORS
                      : DIGIT_COLORS
                }
                onChange={(next) => setBand(index, next)}
              />
            )
          })}
        </div>
        <ResistorBandsSchema bands={activeBands} className="max-w-80" />
        {bandResult.ok ? (
          <div className="flex flex-col">
            <Row
              label="номинал"
              value={formatSIUnit(bandResult.value.ohms, "Ом")}
            />
            <Row
              label="допуск"
              value={
                bandResult.value.tolerance === null
                  ? "—"
                  : `±${bandResult.value.tolerance} %`
              }
            />
            <Row
              label="E24"
              value={formatSIUnit(nearestE24(bandResult.value.ohms), "Ом")}
            />
          </div>
        ) : (
          <Alert text={bandResult.error} />
        )}
      </ToolPanel>

      <ToolPanel index="06" title="SMD-маркировка">
        <SmdMarking />
      </ToolPanel>
    </div>
  )
}
