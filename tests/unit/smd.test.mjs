// SMD passive marking decoder — docs/smd-marking/CONTRACT.md.
// Vectors come from the contract; no value is invented here.

import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  decodeCapacitorMarking,
  decodeResistorMarking,
  encodeResistorValue,
  nearestE96,
  parseResistanceInput,
} from "../../lib/smd.ts"

function ok(result) {
  assert.equal(result.ok, true, `expected ok:true, got ${JSON.stringify(result)}`)
  assert.ok(Array.isArray(result.candidates), "candidates must be an array")
  assert.ok(result.candidates.length > 0, "expected at least one candidate")
  assert.ok(Array.isArray(result.warnings), "warnings must be an array")
  for (const candidate of result.candidates) {
    assert.ok(
      Number.isFinite(candidate.value),
      `non-finite value in ${JSON.stringify(candidate)}`
    )
    assert.ok(
      ["resistance", "capacitance"].includes(candidate.kind),
      `bad kind ${candidate.kind}`
    )
    assert.ok(
      ["high", "low"].includes(candidate.confidence),
      `bad confidence ${candidate.confidence}`
    )
  }
  return result
}

function fail(result, pattern) {
  assert.equal(result.ok, false, `expected ok:false, got ${JSON.stringify(result)}`)
  assert.equal(typeof result.error, "string")
  assert.ok(result.error.trim().length > 0, "error must not be empty")
  assert.match(result.error, /[\u0400-\u04FF]/, "error must be in Russian")
  assert.doesNotMatch(result.error, /NaN|Infinity/)
  if (pattern) assert.match(result.error, pattern)
  return result
}

function find(result, predicate) {
  return result.candidates.filter(predicate)
}

function one(result, predicate = () => true) {
  const matches = find(result, predicate)
  assert.equal(
    matches.length,
    1,
    `expected one candidate, got ${JSON.stringify(result.candidates)}`
  )
  return matches[0]
}

describe("resistor EIA-96", () => {
  it("01C = 10 kΩ ±1 %, E96", () => {
    const result = ok(decodeResistorMarking("01C"))
    const candidate = one(result)
    assert.equal(candidate.kind, "resistance")
    assert.equal(candidate.scheme, "eia96")
    assert.equal(candidate.value, 10_000)
    assert.equal(candidate.tolerance, "±1 %")
    assert.equal(candidate.series, "E96")
    assert.equal(candidate.confidence, "high")
    assert.equal(candidate.nearestE96, 10_000)
  })

  it("30Y = 2 Ω", () => {
    const candidate = one(ok(decodeResistorMarking("30Y")))
    assert.equal(candidate.scheme, "eia96")
    assert.equal(candidate.value, 2)
  })

  it("51C = 33.2 kΩ", () => {
    const candidate = one(ok(decodeResistorMarking("51C")))
    assert.equal(candidate.scheme, "eia96")
    assert.ok(Math.abs(candidate.value - 33_200) < 1e-6)
  })

  it("is case-insensitive and ignores spaces", () => {
    const candidate = one(ok(decodeResistorMarking("  01c  ")))
    assert.equal(candidate.value, 10_000)
  })

  it("rejects out-of-range numbers and unknown multiplier letters", () => {
    fail(decodeResistorMarking("00A"))
    fail(decodeResistorMarking("97A"))
  })

  it("warns when an EIA-96 code can collide with a SOT-23 marking (01B)", () => {
    const result = ok(decodeResistorMarking("01B"))
    const eia = one(result, (c) => c.scheme === "eia96")
    assert.equal(eia.value, 1000)
    assert.equal(eia.confidence, "high")
    assert.ok(result.warnings.some((w) => /SOT-23/.test(w)))
    const rotated = one(result, (c) => c.scheme === "rotated")
    assert.equal(rotated.value, 81)
    assert.equal(rotated.confidence, "low")
  })
})

describe("resistor 3/4-digit codes", () => {
  it("331 = 330 Ω (3-digit)", () => {
    const result = ok(decodeResistorMarking("331"))
    const candidate = one(result)
    assert.equal(candidate.scheme, "digit3")
    assert.equal(candidate.value, 330)
    assert.equal(candidate.tolerance, "обычно ±5 %")
    assert.equal(candidate.confidence, "high")
  })

  it("472 = 4.7 kΩ (3-digit)", () => {
    const candidate = one(ok(decodeResistorMarking("472")))
    assert.equal(candidate.scheme, "digit3")
    assert.equal(candidate.value, 4700)
  })

  it("104 as a resistor = 100 kΩ (3-digit)", () => {
    const candidate = one(ok(decodeResistorMarking("104")))
    assert.equal(candidate.scheme, "digit3")
    assert.equal(candidate.value, 100_000)
  })

  it("331 has no rotated candidate (only glyph-bearing inputs rotate)", () => {
    const result = ok(decodeResistorMarking("331"))
    assert.equal(find(result, (c) => c.scheme === "rotated").length, 0)
  })

  it("1201 = 1.20 kΩ plus a low-confidence rotated 1.02 kΩ candidate", () => {
    const result = ok(decodeResistorMarking("1201"))
    const direct = one(result, (c) => c.scheme === "digit4")
    assert.equal(direct.value, 1200)
    assert.equal(direct.tolerance, "±1 %")
    assert.equal(direct.confidence, "high")
    const rotated = one(result, (c) => c.scheme === "rotated")
    assert.equal(rotated.value, 1020)
    assert.equal(rotated.confidence, "low")
    assert.ok(rotated.note)
  })

  it("1021 = 1.02 kΩ plus a rotated 1.20 kΩ candidate", () => {
    const result = ok(decodeResistorMarking("1021"))
    const direct = one(result, (c) => c.scheme === "digit4")
    assert.equal(direct.value, 1020)
    const rotated = one(result, (c) => c.scheme === "rotated")
    assert.equal(rotated.value, 1200)
  })

  it("rejects leading zero 3/4-digit codes", () => {
    fail(decodeResistorMarking("000"))
    fail(decodeResistorMarking("010"))
    fail(decodeResistorMarking("0123"))
  })
})

describe("resistor R/K/M notation", () => {
  it("4R7 = 4.7 Ω", () => {
    const candidate = one(ok(decodeResistorMarking("4R7")))
    assert.equal(candidate.scheme, "rkm")
    assert.equal(candidate.value, 4.7)
  })

  it("4K7 = 4.7 kΩ", () => {
    const candidate = one(ok(decodeResistorMarking("4k7")))
    assert.equal(candidate.scheme, "rkm")
    assert.equal(candidate.value, 4700)
  })

  it("1M0 = 1 MΩ", () => {
    const candidate = one(ok(decodeResistorMarking("1M0")))
    assert.equal(candidate.scheme, "rkm")
    assert.equal(candidate.value, 1_000_000)
  })

  it("R47 = 0.47 Ω and 47R = 47 Ω", () => {
    const leading = one(ok(decodeResistorMarking("R47")))
    assert.equal(leading.value, 0.47)
    assert.equal(leading.confidence, "high")
    const trailing = one(ok(decodeResistorMarking("47R")))
    assert.equal(trailing.value, 47)
  })

  it("R4 is low confidence with a SOT-23 warning", () => {
    const result = ok(decodeResistorMarking("R4"))
    const candidate = one(result)
    assert.equal(candidate.scheme, "rkm")
    assert.equal(candidate.value, 0.4)
    assert.equal(candidate.confidence, "low")
    assert.match(candidate.note ?? "", /SOT-23/)
    assert.ok(result.warnings.some((w) => /SOT-23/.test(w)))
  })
})

describe("resistor rotated glyphs", () => {
  it("IEE read upside down = 331 = 330 Ω", () => {
    const result = ok(decodeResistorMarking("IEE"))
    const rotated = one(result)
    assert.equal(rotated.scheme, "rotated")
    assert.equal(rotated.value, 330)
    assert.equal(rotated.confidence, "low")
    assert.ok(rotated.note)
  })

  it("0EE read upside down = 330 = 33 Ω", () => {
    const rotated = one(ok(decodeResistorMarking("0EE")))
    assert.equal(rotated.scheme, "rotated")
    assert.equal(rotated.value, 33)
    assert.equal(rotated.confidence, "low")
  })

  it("13E keeps the EIA-96 meaning and adds the rotated 330 Ω candidate", () => {
    const result = ok(decodeResistorMarking("13E"))
    const direct = one(result, (c) => c.scheme === "eia96")
    assert.equal(direct.value, 1_330_000)
    const rotated = one(result, (c) => c.scheme === "rotated")
    assert.equal(rotated.value, 330)
    assert.equal(rotated.confidence, "low")
    assert.ok(result.warnings.some((w) => /повёрнут/i.test(w)))
  })

  it("maps rotated 6 and 9 glyphs", () => {
    const rotated = one(ok(decodeResistorMarking("I69")), (c) => c.scheme === "rotated")
    // I69 rotated 180° reads 691 = 69 × 10^1 Ω.
    assert.equal(rotated.value, 690)
  })
})

describe("resistor errors", () => {
  it("2-digit code is not EIA-96", () => {
    fail(decodeResistorMarking("30"), /Недостаточно|EIA-96/)
  })

  it("does not decode SOT-23 / fuse markings", () => {
    fail(decodeResistorMarking("104H"))
    fail(decodeResistorMarking("A00J"))
  })

  it("rejects empty, garbage and too long input", () => {
    fail(decodeResistorMarking(""), /Введите/)
    fail(decodeResistorMarking("XX"))
    fail(decodeResistorMarking("12345"))
    fail(decodeResistorMarking("01CC"))
  })

  it("rejects non-latin letters and inputs longer than 8 characters", () => {
    fail(decodeResistorMarking("01С"), /латинские/)
    fail(decodeResistorMarking("01-C"), /латинские/)
    fail(decodeResistorMarking("123456789"), /слишком/)
  })
})

describe("capacitor codes", () => {
  it("104 = 100 nF (3-digit)", () => {
    const result = ok(decodeCapacitorMarking("104"))
    const candidate = one(result)
    assert.equal(candidate.kind, "capacitance")
    assert.equal(candidate.scheme, "digit3")
    assert.ok(Math.abs(candidate.value - 1e-7) < 1e-18)
    assert.equal(candidate.confidence, "high")
  })

  it("1001 = 1 nF (4-digit, low confidence + warning)", () => {
    const result = ok(decodeCapacitorMarking("1001"))
    const candidate = one(result)
    assert.equal(candidate.scheme, "digit4")
    assert.ok(Math.abs(candidate.value - 1e-9) < 1e-18)
    assert.equal(candidate.confidence, "low")
    assert.ok(result.warnings.some((w) => /дат|парт/i.test(w)))
  })

  it("1135 is decoded only as a low-confidence 4-digit candidate with a date-code warning", () => {
    const result = ok(decodeCapacitorMarking("1135"))
    const candidate = one(result)
    assert.equal(candidate.confidence, "low")
    assert.ok(result.warnings.some((w) => /дат|парт/i.test(w)))
  })

  it("accepts boundary capacitor codes 100 and 999", () => {
    const low = one(ok(decodeCapacitorMarking("100")))
    assert.ok(Math.abs(low.value - 10e-12) < 1e-18)
    const high = one(ok(decodeCapacitorMarking("999")))
    assert.equal(high.confidence, "high")
  })

  it("rejects non-capacitor and malformed codes", () => {
    fail(decodeCapacitorMarking("30"))
    fail(decodeCapacitorMarking("104H"))
    fail(decodeCapacitorMarking("01C"))
    fail(decodeCapacitorMarking("000"))
    fail(decodeCapacitorMarking(""))
  })
})

describe("parseResistanceInput", () => {
  it("parses plain, prefixed and R/K notation", () => {
    assert.equal(parseResistanceInput("10000"), 10_000)
    assert.equal(parseResistanceInput("10k"), 10_000)
    assert.equal(parseResistanceInput("4.7k"), 4700)
    assert.equal(parseResistanceInput("4k7"), 4700)
    assert.equal(parseResistanceInput("4R7"), 4.7)
    assert.equal(parseResistanceInput("R47"), 0.47)
    assert.equal(parseResistanceInput("1M5"), 1_500_000)
    assert.equal(parseResistanceInput("2.2"), 2.2)
  })

  it("rejects invalid and non-positive values", () => {
    assert.equal(parseResistanceInput(""), null)
    assert.equal(parseResistanceInput("   "), null)
    assert.equal(parseResistanceInput("abc"), null)
    assert.equal(parseResistanceInput("0"), null)
    assert.equal(parseResistanceInput("-5"), null)
    assert.equal(parseResistanceInput("1,00,0"), null)
    assert.equal(parseResistanceInput("Infinity"), null)
    assert.equal(parseResistanceInput("1".repeat(30)), null)
  })

  it("handles grouped thousands and decimal commas without silent mangling", () => {
    assert.equal(parseResistanceInput("10,000"), 10_000)
    assert.equal(parseResistanceInput("1,000,000"), 1_000_000)
    assert.equal(parseResistanceInput("4,7k"), 4700)
    assert.equal(parseResistanceInput("1,000.5"), 1000.5)
    assert.equal(parseResistanceInput("1,500"), 1500)
    assert.equal(parseResistanceInput("4,700"), 4700)
    assert.equal(parseResistanceInput("1,5"), 1.5)
    assert.equal(parseResistanceInput("1,500k"), 1_500_000)
    assert.equal(parseResistanceInput("1e3"), 1000)
  })
})

describe("reverse lookup: encodeResistorValue", () => {
  it("10000 → EIA-96 01C, 3-digit 103, 4-digit 1002", () => {
    const result = encodeResistorValue(10_000)
    assert.equal(result.ok, true)
    assert.equal(result.eia96, "01C")
    assert.equal(result.digit3, "103")
    assert.equal(result.digit4, "1002")
    assert.equal(result.series, "E96")
  })

  it("4700 → no EIA-96 (not in E96), 3-digit 472, 4-digit 4701", () => {
    const result = encodeResistorValue(4700)
    assert.equal(result.ok, true)
    assert.equal(result.eia96, null)
    assert.equal(result.digit3, "472")
    assert.equal(result.digit4, "4701")
    assert.equal(result.series, "E24")
    assert.equal(result.nearestE96, 4750)
  })

  it("1200 → 3-digit 122, 4-digit 1201, E24", () => {
    const result = encodeResistorValue(1200)
    assert.equal(result.eia96, null)
    assert.equal(result.digit3, "122")
    assert.equal(result.digit4, "1201")
    assert.equal(result.series, "E24")
  })

  it("150 → EIA-96 18A, 3-digit 151, 4-digit 1500", () => {
    const result = encodeResistorValue(150)
    assert.equal(result.eia96, "18A")
    assert.equal(result.digit3, "151")
    assert.equal(result.digit4, "1500")
  })

  it("1 Ω → EIA-96 01Y, 3/4-digit not representable", () => {
    const result = encodeResistorValue(1)
    assert.equal(result.eia96, "01Y")
    assert.equal(result.digit3, null)
    assert.equal(result.digit4, null)
  })

  it("non-standard value gets no exact code but nearest E24/E96", () => {
    const result = encodeResistorValue(1234)
    assert.equal(result.ok, true)
    assert.equal(result.eia96, null)
    assert.equal(result.digit3, null)
    assert.equal(result.digit4, null)
    assert.equal(result.nearestE24, 1200)
    assert.equal(result.nearestE96, 1240)
  })

  it("rejects non-positive and non-finite values", () => {
    for (const value of [0, -1, NaN, Infinity]) {
      const result = encodeResistorValue(value)
      assert.equal(result.ok, false)
      assert.match(result.error, /[\u0400-\u04FF]/)
      assert.doesNotMatch(result.error, /NaN|Infinity/)
    }
  })
})

describe("nearestE96", () => {
  it("finds the closest E96 nominal", () => {
    assert.equal(nearestE96(4700), 4750)
    assert.equal(nearestE96(10_000), 10_000)
    assert.equal(nearestE96(1240), 1240)
    assert.equal(nearestE96(900), 909)
  })
})
