// Unit catalogs for the calculators: the user types a number and picks a unit
// from the list, instead of appending an SI suffix to the value.

import { parseSI } from "./si"

export interface Unit {
  id: string
  label: string
  factor: number
}

export const RESISTANCE_UNITS: Unit[] = [
  { id: "ohm", label: "Ом", factor: 1 },
  { id: "kohm", label: "кОм", factor: 1e3 },
  { id: "mohm", label: "МОм", factor: 1e6 },
]

export const CAPACITANCE_UNITS: Unit[] = [
  { id: "pf", label: "пФ", factor: 1e-12 },
  { id: "nf", label: "нФ", factor: 1e-9 },
  { id: "uf", label: "мкФ", factor: 1e-6 },
  { id: "mf", label: "мФ", factor: 1e-3 },
  { id: "f", label: "Ф", factor: 1 },
]

export const FREQUENCY_UNITS: Unit[] = [
  { id: "hz", label: "Гц", factor: 1 },
  { id: "khz", label: "кГц", factor: 1e3 },
  { id: "mhz", label: "МГц", factor: 1e6 },
]

export const VOLTAGE_UNITS: Unit[] = [
  { id: "v", label: "В", factor: 1 },
  { id: "mv", label: "мВ", factor: 1e-3 },
  { id: "kv", label: "кВ", factor: 1e3 },
]

export const CURRENT_UNITS: Unit[] = [
  { id: "a", label: "А", factor: 1 },
  { id: "ma", label: "мА", factor: 1e-3 },
  { id: "ua", label: "мкА", factor: 1e-6 },
]

export const POWER_UNITS: Unit[] = [
  { id: "w", label: "Вт", factor: 1 },
  { id: "mw", label: "мВт", factor: 1e-3 },
  { id: "uw", label: "мкВт", factor: 1e-6 },
]

export function unitFactor(units: Unit[], id: string | undefined): number {
  return units.find((unit) => unit.id === id)?.factor ?? 1
}

/**
 * Reads a number typed for a selected unit. Legacy values with an SI suffix
 * ("4.7k", "100n") are still accepted so stored state keeps working; in that
 * case the selected unit is ignored.
 */
export function readValue(
  raw: string,
  factor: number
): { value: number | null; invalid: boolean } {
  const trimmed = raw.trim()
  if (trimmed === "") return { value: null, invalid: false }
  if (/[a-zа-яёµ]/i.test(trimmed)) {
    const legacy = parseSI(trimmed)
    return { value: legacy, invalid: legacy === null }
  }
  const numeric = Number(trimmed.replace(",", "."))
  if (!Number.isFinite(numeric)) return { value: null, invalid: true }
  return { value: numeric * factor, invalid: false }
}

/** Keeps digits and a single decimal separator; letters cannot be typed. */
export function sanitizeDecimal(raw: string): string {
  const cleaned = raw.replace(/[^\d.,]/g, "").replace(/,/g, ".")
  const [head, ...rest] = cleaned.split(".")
  return rest.length > 0 ? `${head}.${rest.join("")}` : head
}

/** Digits only, for integer fields such as Modbus slave/address/value. */
export function sanitizeInteger(raw: string): string {
  return raw.replace(/\D/g, "")
}
