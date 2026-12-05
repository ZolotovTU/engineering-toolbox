// Electronics calculators: Ohm's law, voltage divider, LED resistor, RC filter
// and 4/5-band resistor colour code. Pure functions — no UI, no side effects.

export type OhmKey = "u" | "i" | "r" | "p"

export type OhmInput = Partial<Record<OhmKey, number | null>>

export interface OhmResult {
  u: number
  i: number
  r: number
  p: number
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string }

const positive = (v: number) => Number.isFinite(v) && v > 0

/**
 * Ohm's law: accepts exactly two of U, I, R, P and derives the other two.
 * U = I·R, P = U·I.
 */
export function solveOhm(input: OhmInput): Result<OhmResult> {
  const given = (
    Object.entries(input) as Array<[OhmKey, number | null | undefined]>
  ).filter(
    (entry): entry is [OhmKey, number] =>
      typeof entry[1] === "number" && Number.isFinite(entry[1])
  )

  if (given.length !== 2) {
    return { ok: false, error: "Заполните ровно два поля из четырёх" }
  }
  if (given.some(([, v]) => v < 0)) {
    return { ok: false, error: "Значения не могут быть отрицательными" }
  }

  const map = new Map<OhmKey, number>(given)
  let u = map.get("u")
  let i = map.get("i")
  let r = map.get("r")
  let p = map.get("p")

  if (u !== undefined && i !== undefined) {
    if (i === 0 && u === 0) {
      return {
        ok: false,
        error: "Ток и напряжение не могут быть нулевыми одновременно",
      }
    }
    if (i === 0) {
      return {
        ok: false,
        error: "При нулевом токе сопротивление не определить",
      }
    }
    r = u / i
    p = u * i
  } else if (u !== undefined && r !== undefined) {
    if (r <= 0)
      return { ok: false, error: "Сопротивление должно быть больше нуля" }
    i = u / r
    p = u * i
  } else if (i !== undefined && r !== undefined) {
    u = i * r
    p = i * i * r
  } else if (i !== undefined && p !== undefined) {
    if (i <= 0) return { ok: false, error: "Ток должен быть больше нуля" }
    u = p / i
    r = p / (i * i)
  } else if (u !== undefined && p !== undefined) {
    if (u <= 0)
      return { ok: false, error: "Напряжение должно быть больше нуля" }
    i = p / u
    r = (u * u) / p
  } else if (p !== undefined && r !== undefined) {
    if (r <= 0)
      return { ok: false, error: "Сопротивление должно быть больше нуля" }
    i = Math.sqrt(p / r)
    u = Math.sqrt(p * r)
  } else {
    return { ok: false, error: "Нужны две разные величины" }
  }

  const result: OhmResult = { u: u!, i: i!, r: r!, p: p! }
  for (const v of [result.u, result.i, result.r, result.p]) {
    if (!Number.isFinite(v) || v < 0) {
      return {
        ok: false,
        error: "Комбинация значений не даёт физически корректного результата",
      }
    }
  }
  return { ok: true, value: result }
}

export interface DividerForward {
  vout: number
  current: number
  p1: number
  p2: number
}

/** Forward divider: Vout = Vin·R2/(R1+R2). */
export function dividerForward(
  vin: number,
  r1: number,
  r2: number
): Result<DividerForward> {
  if (!positive(vin)) return { ok: false, error: "Vin должен быть больше нуля" }
  if (!positive(r1) || !positive(r2)) {
    return { ok: false, error: "R1 и R2 должны быть больше нуля" }
  }
  const total = r1 + r2
  const current = vin / total
  return {
    ok: true,
    value: {
      vout: vin * (r2 / total),
      current,
      p1: current * current * r1,
      p2: current * current * r2,
    },
  }
}

/** Reverse divider: R2 for the target Vout given Vin and R1. */
export function dividerReverse(
  vin: number,
  r1: number,
  vout: number
): Result<{ r2: number }> {
  if (!positive(vin)) return { ok: false, error: "Vin должен быть больше нуля" }
  if (!positive(r1)) return { ok: false, error: "R1 должен быть больше нуля" }
  if (!(vout > 0) || vout >= vin) {
    return { ok: false, error: "Vout должен быть больше 0 и меньше Vin" }
  }
  return { ok: true, value: { r2: (r1 * vout) / (vin - vout) } }
}

export interface LedResult {
  resistor: number
  nearest: number
  power: number
}

/** Series resistor for an LED: R = (Vin − Vf)/If. */
export function ledResistor(
  vin: number,
  vf: number,
  ifMa: number
): Result<LedResult> {
  if (!positive(vin)) return { ok: false, error: "Vin должен быть больше нуля" }
  if (!positive(vf) || vf >= vin) {
    return { ok: false, error: "Vf должен быть больше 0 и меньше Vin" }
  }
  if (!positive(ifMa)) return { ok: false, error: "If должен быть больше нуля" }
  const current = ifMa / 1000
  const resistor = (vin - vf) / current
  return {
    ok: true,
    value: {
      resistor,
      nearest: nearestE24(resistor),
      power: (vin - vf) * current,
    },
  }
}

export interface RcResult {
  fc: number
  period: number
}

/** RC low-pass cutoff: fc = 1/(2πRC); R in ohms, C in farads. */
export function rcCutoff(r: number, c: number): Result<RcResult> {
  if (!positive(r) || !positive(c)) {
    return { ok: false, error: "R и C должны быть больше нуля" }
  }
  const fc = 1 / (2 * Math.PI * r * c)
  return { ok: true, value: { fc, period: 1 / fc } }
}

/** C for a target cutoff: C = 1/(2π·fc·R). */
export function rcCapacitance(r: number, fc: number): Result<{ c: number }> {
  if (!positive(r) || !positive(fc)) {
    return { ok: false, error: "R и fc должны быть больше нуля" }
  }
  return { ok: true, value: { c: 1 / (2 * Math.PI * fc * r) } }
}

/** R for a target cutoff: R = 1/(2π·fc·C). */
export function rcResistance(c: number, fc: number): Result<{ r: number }> {
  if (!positive(c) || !positive(fc)) {
    return { ok: false, error: "C и fc должны быть больше нуля" }
  }
  return { ok: true, value: { r: 1 / (2 * Math.PI * fc * c) } }
}

export const E24 = [
  1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9,
  4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1,
]

/** Closest E24 nominal value (log scale, neighbouring decades included). */
export function nearestE24(value: number): number {
  if (!positive(value)) return value
  const decade = 10 ** Math.floor(Math.log10(value))
  const candidates: number[] = []
  for (const d of [decade / 10, decade, decade * 10]) {
    for (const nominal of E24) candidates.push(nominal * d)
  }
  let best = candidates[0]
  for (const c of candidates) {
    if (Math.abs(Math.log10(c / value)) < Math.abs(Math.log10(best / value))) {
      best = c
    }
  }
  // Strip floating point noise (e.g. 4.700000000000001).
  return Number(best.toPrecision(12))
}

export type BandColor =
  | "black"
  | "brown"
  | "red"
  | "orange"
  | "yellow"
  | "green"
  | "blue"
  | "violet"
  | "gray"
  | "white"
  | "gold"
  | "silver"

interface BandSpec {
  /** Digit value for digit bands; multiplier for the multiplier band. */
  digit?: number
  multiplier?: number
  /** Tolerance in percent. */
  tolerance?: number
  /** CSS colour for the swatch (semantic tokens do not cover physical colours). */
  hex: string
}

export const BAND_COLORS: Record<BandColor, BandSpec> = {
  black: { digit: 0, multiplier: 1, hex: "#111111" },
  brown: { digit: 1, multiplier: 10, tolerance: 1, hex: "#7b4a12" },
  red: { digit: 2, multiplier: 100, tolerance: 2, hex: "#c0392b" },
  orange: { digit: 3, multiplier: 1e3, hex: "#e67e22" },
  yellow: { digit: 4, multiplier: 1e4, hex: "#f1c40f" },
  green: { digit: 5, multiplier: 1e5, tolerance: 0.5, hex: "#27ae60" },
  blue: { digit: 6, multiplier: 1e6, tolerance: 0.25, hex: "#2d6cdf" },
  violet: { digit: 7, multiplier: 1e7, tolerance: 0.1, hex: "#8e44ad" },
  gray: { digit: 8, multiplier: 1e8, tolerance: 0.05, hex: "#7f8c8d" },
  white: { digit: 9, multiplier: 1e9, hex: "#f5f5f5" },
  gold: { multiplier: 0.1, tolerance: 5, hex: "#c9a227" },
  silver: { multiplier: 0.01, tolerance: 10, hex: "#bfbfbf" },
}

export const DIGIT_COLORS: BandColor[] = [
  "black",
  "brown",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "violet",
  "gray",
  "white",
]

export const MULTIPLIER_COLORS: BandColor[] = [
  "black",
  "brown",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "violet",
  "gray",
  "white",
  "gold",
  "silver",
]

export const TOLERANCE_COLORS: BandColor[] = [
  "brown",
  "red",
  "green",
  "blue",
  "violet",
  "gray",
  "gold",
  "silver",
]

export interface ResistorCode {
  ohms: number
  tolerance: number | null
  digits: string
}

/** Decodes 4-band (d1 d2 mult tol) or 5-band (d1 d2 d3 mult tol) colour code. */
export function decodeResistorBands(bands: BandColor[]): Result<ResistorCode> {
  if (bands.length !== 4 && bands.length !== 5) {
    return { ok: false, error: "Выберите 4 или 5 полос" }
  }
  const digitCount = bands.length - 2
  let digits = ""
  for (let i = 0; i < digitCount; i++) {
    const spec = BAND_COLORS[bands[i]]
    if (!spec || spec.digit === undefined) {
      return { ok: false, error: `Полоса ${i + 1} должна быть цифровой` }
    }
    digits += String(spec.digit)
  }
  const multSpec = BAND_COLORS[bands[digitCount]]
  if (!multSpec || multSpec.multiplier === undefined) {
    return { ok: false, error: "Недопустимая полоса множителя" }
  }
  const tolSpec = BAND_COLORS[bands[bands.length - 1]]
  if (!tolSpec || tolSpec.tolerance === undefined) {
    return { ok: false, error: "Недопустимая полоса допуска" }
  }
  const ohms = Number(digits) * multSpec.multiplier
  if (!Number.isFinite(ohms) || ohms <= 0) {
    return { ok: false, error: "Такая комбинация не даёт номинала" }
  }
  return { ok: true, value: { ohms, tolerance: tolSpec.tolerance, digits } }
}
