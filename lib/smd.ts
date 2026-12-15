// SMD passive marking decoder: EIA-96, 3/4-digit codes, R/K/M notation,
// rotated glyphs and 3/4-digit capacitor codes. Pure functions — no UI.
// Contract: docs/smd-marking/CONTRACT.md. SOT-23 / fuses are intentionally
// not decoded: those markings are manufacturer-specific.

import { nearestE24 } from "./calc"
import { parseSI } from "./si"

export type SmdKind = "resistance" | "capacitance"
export type SmdScheme = "eia96" | "digit3" | "digit4" | "rkm" | "rotated"

export type SmdCandidate = {
  kind: SmdKind
  scheme: SmdScheme
  title: string
  /** Ohms for resistance, farads for capacitance. */
  value: number
  tolerance: string | null
  series: "E24" | "E96" | null
  nearestE24: number | null
  nearestE96: number | null
  confidence: "high" | "low"
  note?: string
}

export type SmdDecodeResult =
  | { ok: true; input: string; candidates: SmdCandidate[]; warnings: string[] }
  | { ok: false; error: string }

export type SmdEncodeResult =
  | {
      ok: true
      ohms: number
      eia96: string | null
      digit3: string | null
      digit4: string | null
      series: "E24" | "E96" | null
      nearestE24: number
      nearestE96: number
      warnings: string[]
    }
  | { ok: false; error: string }

/** E96 significant values (100…976), indexed 0…95 for EIA-96 codes 01…96. */
export const E96 = [
  100, 102, 105, 107, 110, 113, 115, 118, 121, 124,
  127, 130, 133, 137, 140, 143, 147, 150, 154, 158,
  162, 165, 169, 174, 178, 182, 187, 191, 196, 200,
  205, 210, 215, 221, 226, 232, 237, 243, 249, 255,
  261, 267, 274, 280, 287, 294, 301, 309, 316, 324,
  332, 340, 348, 357, 365, 374, 383, 392, 402, 412,
  422, 432, 442, 453, 464, 475, 487, 499, 511, 523,
  536, 549, 562, 576, 590, 604, 619, 634, 649, 665,
  681, 698, 715, 732, 750, 768, 787, 806, 825, 845,
  866, 887, 909, 931, 953, 976,
] as const

const EIA96_MULTIPLIERS: Record<string, number> = {
  Z: 0.001,
  Y: 0.01,
  X: 0.1,
  A: 1,
  B: 10,
  C: 100,
  D: 1000,
  E: 10_000,
  F: 100_000,
}

const EIA96_LETTERS: Record<number, string> = {
  [-3]: "Z",
  [-2]: "Y",
  [-1]: "X",
  0: "A",
  1: "B",
  2: "C",
  3: "D",
  4: "E",
  5: "F",
}

// Glyphs that can appear when a marking is read rotated by 180°.
const ROTATED_GLYPHS: Record<string, string> = {
  I: "1",
  E: "3",
  O: "0",
  S: "5",
  L: "7",
  B: "8",
  G: "6",
  "6": "9",
  "9": "6",
}

const RKM_FACTORS: Record<string, number> = { R: 1, K: 1e3, M: 1e6 }

const UNRECOGNIZED =
  "Маркировка не распознана. Поддерживаются EIA-96 (01C), 3/4-значные коды (331, 1201) " +
  "и R/K-нотация (4R7, 4K7). Коды SOT-23, диодов и предохранителей (например, A00J, 104H) " +
  "по алгоритму не декодируются — нужен datasheet."

function sameValue(a: number, b: number): boolean {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false
  return Math.abs(a - b) <= Math.max(1e-12, Math.abs(b) * 1e-9)
}

function normalize(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "")
}

/** Closest E96 nominal (log scale, neighbouring decades included). */
export function nearestE96(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return value
  const decade = 10 ** Math.floor(Math.log10(value))
  const candidates: number[] = []
  for (const d of [decade / 10, decade, decade * 10]) {
    for (const nominal of E96) candidates.push((nominal * d) / 100)
  }
  let best = candidates[0]
  for (const candidate of candidates) {
    if (
      Math.abs(Math.log10(candidate / value)) <
      Math.abs(Math.log10(best / value))
    ) {
      best = candidate
    }
  }
  return Number(best.toPrecision(12))
}

function seriesFor(value: number): "E24" | "E96" | null {
  if (sameValue(value, nearestE96(value))) return "E96"
  if (sameValue(value, nearestE24(value))) return "E24"
  return null
}

function makeResistorCandidate(
  scheme: SmdScheme,
  title: string,
  value: number,
  options: {
    tolerance?: string | null
    confidence?: "high" | "low"
    note?: string
  } = {}
): SmdCandidate {
  return {
    kind: "resistance",
    scheme,
    title,
    value,
    tolerance: options.tolerance ?? null,
    series: seriesFor(value),
    nearestE24: nearestE24(value),
    nearestE96: nearestE96(value),
    confidence: options.confidence ?? "high",
    ...(options.note ? { note: options.note } : {}),
  }
}

function directEia96(raw: string): SmdCandidate | null {
  const match = /^(\d{2})([ZYXABCDEF])$/.exec(raw)
  if (!match) return null
  const index = Number(match[1])
  if (!Number.isInteger(index) || index < 1 || index > 96) return null
  const multiplier = EIA96_MULTIPLIERS[match[2]]
  const value = E96[index - 1] * multiplier
  return makeResistorCandidate("eia96", "EIA-96", value, {
    tolerance: "±1 %",
  })
}

function directRkm(raw: string): SmdCandidate | null {
  const match = /^(\d*)([RKM])(\d*)$/.exec(raw)
  if (!match) return null
  const [, before, letter, after] = match
  const digits = before.length + after.length
  if (digits === 0 || digits > 3) return null

  let numeric: number
  if (before === "") {
    // R47 = 0.47 Ω; K/M cannot start a marking.
    if (letter !== "R") return null
    numeric = Number(`0.${after}`)
  } else if (after === "") {
    numeric = Number(before)
  } else {
    numeric = Number(`${before}.${after}`)
  }
  if (!Number.isFinite(numeric) || numeric <= 0) return null
  if (before !== "" && Number(before) === 0 && after === "") return null

  const value = numeric * RKM_FACTORS[letter]
  if (!Number.isFinite(value) || value <= 0) return null
  const shortLeadingR = before === "" && after.length === 1
  return makeResistorCandidate("rkm", "R/K/M-нотация", value, {
    confidence: shortLeadingR ? "low" : "high",
    note: shortLeadingR
      ? "Короткий код вида R4 может совпадать с маркировкой SOT-23 (например, SI3404) — проверьте корпус и datasheet."
      : undefined,
  })
}

function digitCandidate(
  raw: string,
  length: 3 | 4,
  rotated = false
): SmdCandidate | null {
  if (raw.length !== length || !/^\d+$/.test(raw)) return null
  const significantLength = length - 1
  const significant = Number(raw.slice(0, significantLength))
  const multiplier = Number(raw[significantLength])
  const min = length === 3 ? 10 : 100
  if (significant < min || !Number.isInteger(multiplier)) return null

  const value = significant * 10 ** multiplier
  if (!Number.isFinite(value) || value <= 0) return null
  const baseTitle = length === 3 ? "3-значный код" : "4-значный код"
  const title = rotated ? `${baseTitle} (вверх ногами)` : baseTitle
  return makeResistorCandidate(rotated ? "rotated" : `digit${length}`, title, value, {
    tolerance: length === 3 ? "обычно ±5 %" : "±1 %",
    confidence: rotated ? "low" : "high",
    note: rotated
      ? "Маркировка прочитана как повёрнутая на 180°. Проверьте ориентацию детали."
      : undefined,
  })
}

/** Decode a visible marking by rotating it 180° (reverse + glyph→digit map). */
function rotatedDigits(raw: string): string | null {
  let result = ""
  for (let i = raw.length - 1; i >= 0; i -= 1) {
    const char = raw[i]
    const mapped = ROTATED_GLYPHS[char] ?? char
    if (!/[0-9]/.test(mapped)) return null
    result += mapped
  }
  return result
}

export function decodeResistorMarking(input: string): SmdDecodeResult {
  const raw = normalize(input)
  if (raw === "") {
    return { ok: false, error: "Введите маркировку, например 01C, 331, 4R7 или 1201." }
  }
  if (raw.length > 8) {
    return { ok: false, error: "Маркировка слишком длинная: максимум 8 символов." }
  }
  if (!/^[0-9A-Z]+$/.test(raw)) {
    return { ok: false, error: "Допустимы только цифры и латинские буквы." }
  }

  const candidates: SmdCandidate[] = []
  const warnings: string[] = []

  const eia = directEia96(raw)
  if (eia) {
    candidates.push(eia)
    if (raw === "01B") {
      warnings.push(
        "Код 01B также встречается как маркировка SOT-23 (например, LP2301BLT1G) — проверьте корпус и datasheet."
      )
    }
  }

  const rkm = directRkm(raw)
  if (rkm) {
    candidates.push(rkm)
    if (/^R\d$/.test(raw)) {
      warnings.push(
        "Короткая запись R4 может совпадать с маркировкой SOT-23 (например, SI3404) — проверьте корпус и datasheet."
      )
    }
  }

  const d3 = digitCandidate(raw, 3)
  if (d3) candidates.push(d3)

  const d4 = digitCandidate(raw, 4)
  if (d4) candidates.push(d4)

  const hasGlyphs = /[IEOSLBG]/.test(raw)
  const shouldTryRotated = hasGlyphs || d4 !== null

  if (shouldTryRotated) {
    const digits = rotatedDigits(raw)
    if (digits && digits !== raw) {
      const rotated: SmdCandidate[] = []
      for (const length of [3, 4] as const) {
        const candidate = digitCandidate(digits, length, true)
        if (candidate) rotated.push(candidate)
      }
      if (rotated.length > 0) {
        if (candidates.length === 0) {
          warnings.push(
            "Маркировка распознана только как повёрнутая на 180° — проверьте ориентацию детали."
          )
        } else if (/^\d{4}$/.test(raw)) {
          warnings.push(
            "Четырёхзначный код может читаться неоднозначно при повороте на 180°."
          )
        } else {
          warnings.push(
            "Маркировка также читается как повёрнутая на 180° — проверьте ориентацию детали."
          )
        }
        candidates.push(...rotated)
      }
    }
  }

  if (candidates.length === 0) {
    if (/^\d{2}$/.test(raw)) {
      return {
        ok: false,
        error:
          "Недостаточно данных: EIA-96 требует букву-множитель (например, 30Y), а 3-значный код — три цифры.",
      }
    }
    return { ok: false, error: UNRECOGNIZED }
  }

  return { ok: true, input: raw, candidates, warnings }
}

export function decodeCapacitorMarking(input: string): SmdDecodeResult {
  const raw = normalize(input)
  if (raw === "") {
    return { ok: false, error: "Введите код конденсатора, например 104 или 1001." }
  }
  if (!/^[0-9]+$/.test(raw)) {
    return {
      ok: false,
      error:
        "Код конденсатора должен состоять из цифр. Буквенные суффиксы зависят от производителя — проверьте datasheet.",
    }
  }
  if (raw.length === 2) {
    return {
      ok: false,
      error:
        "Недостаточно данных: 3-значный код конденсатора содержит три цифры (например, 104).",
    }
  }
  if (raw.length !== 3 && raw.length !== 4) {
    return {
      ok: false,
      error: "Код конденсатора должен содержать 3 или 4 цифры (например, 104 или 1001).",
    }
  }

  const warnings: string[] = []
  const significantLength = raw.length - 1
  const significant = Number(raw.slice(0, significantLength))
  const multiplier = Number(raw[significantLength])
  const min = raw.length === 3 ? 10 : 100
  if (significant < min || !Number.isInteger(multiplier)) {
    return { ok: false, error: UNRECOGNIZED }
  }

  const pf = significant * 10 ** multiplier
  const farads = pf * 1e-12
  if (!Number.isFinite(farads) || farads <= 0) {
    return { ok: false, error: UNRECOGNIZED }
  }

  const fourDigit = raw.length === 4
  if (fourDigit) {
    warnings.push(
      "4-значный код конденсатора может быть датой или кодом партии, а не номиналом — проверьте datasheet."
    )
  }
  const candidate: SmdCandidate = {
    kind: "capacitance",
    scheme: fourDigit ? "digit4" : "digit3",
    title: fourDigit ? "4-значный код" : "3-значный код",
    value: farads,
    tolerance: null,
    series: null,
    nearestE24: null,
    nearestE96: null,
    confidence: fourDigit ? "low" : "high",
    ...(fourDigit
      ? {
          note: "Похожий на номинал 4-значный код часто оказывается датой/партией — сверьтесь с datasheet.",
        }
      : {}),
  }
  return { ok: true, input: raw, candidates: [candidate], warnings }
}

/**
 * Parses a resistance value: "10000", "4.7k", "4k7", "4R7", "R47", "1M5".
 * Returns null for invalid, zero or negative input.
 */
function normalizeDecimalCommas(input: string): string | null {
  if (!input.includes(",")) return input
  // "1,000.5": commas are thousands separators before a dot decimal.
  if (input.includes(".")) {
    return /^\d{1,3}(,\d{3})+(\.\d+)?[A-Za-zµ]*$/.test(input)
      ? input.replace(/,/g, "")
      : null
  }
  // "10,000" / "1,000,000": grouped thousands.
  if (/^\d{1,3}(,\d{3})+[A-Za-zµ]*$/.test(input)) {
    return input.replace(/,/g, "")
  }
  // "4,7k": a single comma that is not followed by exactly three digits is a decimal comma.
  if (/^\d+,\d+[A-Za-zµ]*$/.test(input) && !/,\d{3}[A-Za-zµ]*$/.test(input)) {
    return input.replace(",", ".")
  }
  return null
}

export function parseResistanceInput(text: string): number | null {
  const trimmed = text.trim()
  if (trimmed === "") return null
  const normalized = normalizeDecimalCommas(trimmed)
  if (normalized === null) return null
  const raw = normalized
  if (raw.length > 24) return null
  const upper = raw.toUpperCase()
  let prepared = raw
  const rNotation = /^(\d*)R(\d*)$/.exec(upper)
  if (rNotation) {
    const [, before, after] = rNotation
    if (before.length + after.length === 0 || before.length + after.length > 3) {
      return null
    }
    if (before === "") prepared = `0.${after}`
    else if (after === "") prepared = before
    else prepared = `${before}.${after}`
  }
  const value = parseSI(prepared)
  if (value === null || !Number.isFinite(value) || value <= 0) return null
  return value
}

function encodeEia96(value: number): string | null {
  for (let exponent = -3; exponent <= 5; exponent += 1) {
    const letter = EIA96_LETTERS[exponent]
    if (!letter) continue
    const mantissa = value / 10 ** exponent
    const index = E96.findIndex((nominal) => sameValue(mantissa, nominal))
    if (index >= 0) return String(index + 1).padStart(2, "0") + letter
  }
  return null
}

function encodeDigits(value: number, length: 3 | 4): string | null {
  const sigLength = length - 1
  const min = length === 3 ? 10 : 100
  const max = length === 3 ? 99 : 999
  for (let exponent = 0; exponent <= 9; exponent += 1) {
    const scale = 10 ** exponent
    const significant = value / scale
    if (significant < min || significant > max) continue
    const rounded = Math.round(significant)
    if (!sameValue(value, rounded * scale)) continue
    const text = String(rounded)
    if (text.length !== sigLength) continue
    return `${text}${exponent}`
  }
  return null
}

export function encodeResistorValue(ohms: number): SmdEncodeResult {
  if (!Number.isFinite(ohms) || ohms <= 0) {
    return {
      ok: false,
      error: "Сопротивление должно быть конечным числом больше нуля.",
    }
  }
  const eia96 = encodeEia96(ohms)
  const digit3 = encodeDigits(ohms, 3)
  const digit4 = encodeDigits(ohms, 4)
  const nearestE24Value = nearestE24(ohms)
  const nearestE96Value = nearestE96(ohms)
  const series = sameValue(ohms, nearestE96Value)
    ? "E96"
    : sameValue(ohms, nearestE24Value)
      ? "E24"
      : null
  const warnings: string[] = []
  if (eia96 === null && digit3 === null && digit4 === null) {
    warnings.push(
      "Точного кода для этого значения нет в EIA-96/3/4-значной записи — проверьте ближайшие номиналы."
    )
  }
  return {
    ok: true,
    ohms,
    eia96,
    digit3,
    digit4,
    series,
    nearestE24: nearestE24Value,
    nearestE96: nearestE96Value,
    warnings,
  }
}
