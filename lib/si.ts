// SI prefix parsing/formatting for engineering values (k, M, G, m, u/µ, n, p).

interface Prefix {
  symbol: string
  factor: number
}

const PREFIXES: Prefix[] = [
  { symbol: "G", factor: 1e9 },
  { symbol: "M", factor: 1e6 },
  { symbol: "k", factor: 1e3 },
  { symbol: "m", factor: 1e-3 },
  { symbol: "u", factor: 1e-6 },
  { symbol: "n", factor: 1e-9 },
  { symbol: "p", factor: 1e-12 },
]

// Format ladder from largest to smallest; "" is the plain (no-prefix) step.
const LADDER: Array<[string, number]> = [
  ["G", 1e9],
  ["M", 1e6],
  ["k", 1e3],
  ["", 1],
  ["m", 1e-3],
  ["u", 1e-6],
  ["n", 1e-9],
  ["p", 1e-12],
]

function trimTrailingZeros(s: string): string {
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s
}

/**
 * Parses engineering notation into a plain number: "4.7k" -> 4700,
 * "100n" -> 1e-7, "1k5" (R-notation) -> 1500, "0.1" -> 0.1.
 * Returns null when the input is not a valid value.
 */
export function parseSI(input: string): number | null {
  const s = input.trim().replace(",", ".").replace(/µ/g, "u").replace(/K/g, "k")
  if (s === "") return null
  // R-notation: digits + prefix + digits, e.g. "1k5" = 1.5k, "4M7" = 4.7M
  const r = s.match(/^(\d+)([GMkmunp])(\d+)$/)
  if (r) {
    const prefix = PREFIXES.find((p) => p.symbol === r[2])
    if (!prefix) return null
    return (Number(r[1]) + Number(r[3]) / 10 ** r[3].length) * prefix.factor
  }
  const m = s.match(/^(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s*([GMkmunp]?)$/)
  if (!m) return null
  const value = Number(m[1])
  if (!Number.isFinite(value)) return null
  const prefix = PREFIXES.find((p) => p.symbol === m[2])
  return prefix ? value * prefix.factor : value
}

/**
 * Formats a number with an SI prefix and up to 3 significant digits:
 * 1591.55 -> "1.59k", 1e-7 -> "100n", 220 -> "220". Optional unit is appended.
 */
export function formatSI(value: number, unit = ""): string {
  if (!Number.isFinite(value)) return String(value)
  const abs = Math.abs(value)
  if (value === 0) return "0" + unit
  let symbol = ""
  let factor = 1
  for (const [s, f] of LADDER) {
    if (abs >= f) {
      symbol = s
      factor = f
      break
    }
  }
  const scaled = trimTrailingZeros((value / factor).toPrecision(3))
  return scaled + symbol + unit
}

const RU_PREFIX: Record<string, string> = {
  G: "Г",
  M: "М",
  k: "к",
  "": "",
  m: "м",
  u: "мк",
  n: "н",
  p: "п",
}

/**
 * Formats a value with a Russian SI prefix and a space before the unit:
 * 0.02 -> "20 мА", 4700 -> "4.7 кОм", 1591.55 -> "1.59 кГц".
 */
export function formatSIUnit(value: number, unit = ""): string {
  if (!Number.isFinite(value)) return String(value)
  if (value === 0) return unit ? `0 ${unit}` : "0"
  const match = formatSI(value).match(/^(-?[\d.]+)([GMkmunp]?)$/)
  if (!match) return formatSI(value)
  return `${match[1]} ${RU_PREFIX[match[2]]}${unit}`.trim()
}
