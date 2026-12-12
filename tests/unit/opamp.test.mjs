// QA vectors for the «ОУ» tab — docs/multi-agent/handoff/OPAMP-CONTRACT.md §4.
// The contract is the only source of truth; no formula is invented here.
// Expected to FAIL with ERR_MODULE_NOT_FOUND (../../lib/opamp.ts) until
// calc-opamp creates lib/opamp.ts — that is the intended red state (TDD).

import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { calculateOpamp } from "../../lib/opamp.ts"

// Contract §4: compare at 4 significant digits. The vector table rounds its
// expectations, so table values use a small relative tolerance; literals
// derived exactly from the contract formulas use a tighter one.
function close(actual, expected, rel = 1e-3) {
  assert.ok(
    typeof actual === "number" && Number.isFinite(actual),
    `expected a finite number, got ${String(actual)}`
  )
  const scale = Math.max(Math.abs(expected), 1e-12)
  assert.ok(
    Math.abs(actual - expected) / scale <= rel,
    `${actual} is not within ${rel} of ${expected}`
  )
}

// Walks any structure and fails on NaN/Infinity (contract §2: never NaN).
function assertAllFinite(value, what) {
  const stack = [value]
  while (stack.length > 0) {
    const current = stack.pop()
    if (typeof current === "number") {
      assert.ok(
        Number.isFinite(current),
        `non-finite number in ${what}: ${current}`
      )
    } else if (current !== null && typeof current === "object") {
      stack.push(...Object.values(current))
    }
  }
}

// ok:false must carry a readable Russian message naming the problem and
// must never leak NaN/Infinity anywhere in the outcome.
function assertError(outcome, fieldPattern) {
  assert.equal(
    outcome.ok,
    false,
    `expected ok:false, got ${JSON.stringify(outcome)}`
  )
  assert.equal(typeof outcome.error, "string")
  assert.ok(outcome.error.trim().length > 0, "error must be a non-empty message")
  assert.doesNotMatch(outcome.error, /NaN|Infinity/)
  assert.match(
    outcome.error,
    /[\u0400-\u04FF]/,
    "error text must be in Russian (contract §2)"
  )
  assert.doesNotMatch(JSON.stringify(outcome), /NaN|Infinity/)
  assertAllFinite(outcome, "error outcome")
  if (fieldPattern) assert.match(outcome.error, fieldPattern)
}

// ok:true must carry a result object with a warnings array and finite numbers.
function okResult(outcome) {
  assert.equal(
    outcome.ok,
    true,
    `expected ok:true, got ${JSON.stringify(outcome)}`
  )
  const result = outcome.result
  assert.ok(result !== null && typeof result === "object", "result is missing")
  assert.ok(Array.isArray(result.warnings), "warnings must be an array")
  assertAllFinite(result, "result")
  return result
}

describe("inverting", () => {
  it("V1: K = −Rf/Rin, β = Rin/(Rin+Rf), noiseGain = 1/β", () => {
    const result = okResult(
      calculateOpamp({ circuit: "inverting", rIn: 10e3, rF: 100e3 })
    )
    close(result.gain, -10)
    close(result.gainDb, 20) // 20·log10|K|
    close(result.beta, 0.0909)
    close(result.noiseGain, 11)
  })

  it("V2: gbw given → bandwidth = gbw/noiseGain ≈ 90.91 kHz", () => {
    const result = okResult(
      calculateOpamp({ circuit: "inverting", rIn: 10e3, rF: 100e3, gbw: 1e6 })
    )
    close(result.gain, -10)
    close(result.bandwidth, 90909.09)
  })

  it("V3: aOpen given → loopGain = A·β, realGain = K·T/(1+T)", () => {
    const result = okResult(
      calculateOpamp({ circuit: "inverting", rIn: 10e3, rF: 100e3, aOpen: 1e5 })
    )
    close(result.loopGain, 9090.909)
    close(result.realGain, -9.9989)
  })
})

describe("non-inverting", () => {
  it("V4: K = 1 + Rf/Rg, β = Rg/(Rg+Rf), noiseGain = K", () => {
    const result = okResult(
      calculateOpamp({ circuit: "non-inverting", rIn: 1e3, rF: 9e3 })
    )
    close(result.gain, 10)
    close(result.gainDb, 20)
    close(result.beta, 0.1)
    close(result.noiseGain, 10)
  })

  it("second vector: Rf = Rg → K = 2, β = 0.5, noiseGain = 2", () => {
    const result = okResult(
      calculateOpamp({ circuit: "non-inverting", rIn: 1e3, rF: 1e3 })
    )
    close(result.gain, 2)
    close(result.beta, 0.5)
    close(result.noiseGain, 2)
  })
})

describe("buffer", () => {
  it("V5: unity gain without any inputs", () => {
    const result = okResult(calculateOpamp({ circuit: "buffer" }))
    close(result.gain, 1)
    close(result.gainDb, 0)
    close(result.beta, 1)
    close(result.noiseGain, 1)
  })

  it("second vector: gbw given → bandwidth = gbw (noiseGain = 1)", () => {
    const result = okResult(calculateOpamp({ circuit: "buffer", gbw: 1e6 }))
    close(result.gain, 1)
    close(result.bandwidth, 1e6)
  })
})

describe("difference", () => {
  it("V6: K = Rf/Rin for Vout = K·(V2 − V1)", () => {
    const result = okResult(
      calculateOpamp({
        circuit: "difference",
        rIn: 10e3,
        rF: 100e3,
        v1: 1,
        v2: 1.5,
      })
    )
    close(result.gain, 10)
    close(result.beta, 0.0909)
    close(result.noiseGain, 11)
    close(result.vout, 5)
  })

  it("V7: tolerance given → cmrrDb = 20·log10(1/(4·tolerance))", () => {
    const result = okResult(
      calculateOpamp({
        circuit: "difference",
        rIn: 10e3,
        rF: 100e3,
        v1: 1,
        v2: 1.5,
        tolerance: 0.01,
      })
    )
    close(result.cmrrDb, 27.9588) // 20·log10(25)
  })

  it("large tolerance gives a negative CMRR and a warning", () => {
    const result = okResult(
      calculateOpamp({
        circuit: "difference",
        rIn: 10e3,
        rF: 100e3,
        v1: 1,
        v2: 1.5,
        tolerance: 0.5,
      })
    )
    assert.ok(result.cmrrDb !== undefined && result.cmrrDb < 0)
    assert.ok(result.warnings.some((warning) => warning.includes("CMRR")))
  })
})

describe("integrator", () => {
  it("V8: ideal case → cornerFrequency = 1/(2π·Rin·C), no gain", () => {
    const result = okResult(
      calculateOpamp({ circuit: "integrator", rIn: 10e3, c: 100e-9 })
    )
    close(result.cornerFrequency, 159.1549)
    // Contract §3: without rF only the ideal case is computed, no K_dc.
    assert.equal(result.gain, undefined)
    assert.equal(result.dcGain, undefined)
  })

  it("second vector: rF given → cornerFrequency = 1/(2π·Rf·C)", () => {
    const result = okResult(
      calculateOpamp({ circuit: "integrator", rIn: 10e3, rF: 1e6, c: 100e-9 })
    )
    close(result.cornerFrequency, 1.591549)
    close(result.dcGain, -100)
  })
})

describe("schmitt", () => {
  it("V9: thresholds from vRef/vOH/vOL, β = R1/(R1+R2)", () => {
    const result = okResult(
      calculateOpamp({
        circuit: "schmitt",
        rIn: 10e3,
        rF: 90e3,
        vRef: 0,
        vOH: 5,
        vOL: -5,
      })
    )
    close(result.beta, 0.1)
    assert.ok(result.thresholds, "thresholds are required for schmitt")
    close(result.thresholds.vth, 0.5)
    close(result.thresholds.vtl, -0.5)
    close(result.thresholds.hysteresis, 1)
    // Contract §3: linear gain K is not applicable here.
    assert.equal(result.gain, undefined)
  })

  it("second vector: vRef ≠ 0, vOL = 0", () => {
    const result = okResult(
      calculateOpamp({
        circuit: "schmitt",
        rIn: 22e3,
        rF: 100e3,
        vRef: 2.5,
        vOH: 12,
        vOL: 0,
      })
    )
    close(result.beta, 0.180328, 1e-6)
    assert.ok(result.thresholds, "thresholds are required for schmitt")
    close(result.thresholds.vth, 4.213115, 1e-6)
    close(result.thresholds.vtl, 2.04918, 1e-6)
    close(result.thresholds.hysteresis, 2.163934, 1e-6)
  })
})

describe("invalid input and boundaries", () => {
  it("V10: rIn = 0 → ok:false, error names the field", () => {
    assertError(
      calculateOpamp({ circuit: "inverting", rIn: 0, rF: 100e3 }),
      /rIn/i
    )
  })

  it("V11: rF = NaN → ok:false with a readable message, no NaN", () => {
    assertError(
      calculateOpamp({ circuit: "inverting", rIn: 10e3, rF: NaN }),
      /rF/i
    )
  })

  it("V12: schmitt with vOH ≤ vOL → ok:false", () => {
    const base = { circuit: "schmitt", rIn: 10e3, rF: 90e3, vRef: 0 }
    assertError(calculateOpamp({ ...base, vOH: -1, vOL: 1 }))
    assertError(calculateOpamp({ ...base, vOH: 5, vOL: 5 }))
  })

  it("V13: difference tolerance outside (0, 1) → ok:false", () => {
    const base = {
      circuit: "difference",
      rIn: 10e3,
      rF: 100e3,
      v1: 1,
      v2: 1.5,
    }
    assertError(calculateOpamp({ ...base, tolerance: 1 }))
    assertError(calculateOpamp({ ...base, tolerance: 0 }))
    assertError(calculateOpamp({ ...base, tolerance: 1.5 }))
    assertError(calculateOpamp({ ...base, tolerance: -0.5 }))
  })

  it("unknown circuit is rejected", () => {
    assertError(calculateOpamp({ circuit: "bogus" }))
  })

  it("missing required fields are rejected", () => {
    assertError(calculateOpamp({ circuit: "inverting" }), /rIn/i)
    assertError(calculateOpamp({ circuit: "integrator", rIn: 10e3 }), /c/i)
    assertError(
      calculateOpamp({ circuit: "schmitt", rIn: 10e3, rF: 90e3, vOL: -5 }),
      /vOH/i
    )
  })

  it("overflow to Infinity is rejected", () => {
    assertError(
      calculateOpamp({ circuit: "inverting", rIn: 5e-324, rF: 1e308 })
    )
    assertError(
      calculateOpamp({ circuit: "integrator", rIn: 1e-200, c: 1e-200 })
    )
  })

  it("non-finite voltages are rejected", () => {
    assertError(
      calculateOpamp({
        circuit: "schmitt",
        rIn: 10e3,
        rF: 90e3,
        vOH: Infinity,
        vOL: -5,
      })
    )
    assertError(
      calculateOpamp({
        circuit: "difference",
        rIn: 10e3,
        rF: 100e3,
        v1: Infinity,
        v2: 1,
      })
    )
  })

  it("vRef defaults to zero", () => {
    const result = okResult(
      calculateOpamp({
        circuit: "schmitt",
        rIn: 10e3,
        rF: 90e3,
        vOH: 5,
        vOL: -5,
      })
    )
    assert.ok(result.thresholds)
    close(result.thresholds.vth, 0.5)
    close(result.thresholds.vtl, -0.5)
  })

  it("zero resistances and capacitance → ok:false", () => {
    assertError(calculateOpamp({ circuit: "inverting", rIn: 10e3, rF: 0 }))
    assertError(calculateOpamp({ circuit: "integrator", rIn: 0, c: 100e-9 }))
    assertError(calculateOpamp({ circuit: "integrator", rIn: 10e3, c: 0 }))
  })

  it("gbw must be > 0 when given (zero, negative, NaN, Infinity)", () => {
    const base = { circuit: "inverting", rIn: 10e3, rF: 100e3 }
    assertError(calculateOpamp({ ...base, gbw: 0 }))
    assertError(calculateOpamp({ ...base, gbw: -1e6 }))
    assertError(calculateOpamp({ ...base, gbw: NaN }))
    assertError(calculateOpamp({ ...base, gbw: Infinity }))
  })

  it("negative resistances, capacitance and aOpen → ok:false", () => {
    assertError(calculateOpamp({ circuit: "inverting", rIn: -1e3, rF: 100e3 }))
    assertError(
      calculateOpamp({ circuit: "inverting", rIn: 10e3, rF: -100e3 })
    )
    assertError(calculateOpamp({ circuit: "integrator", rIn: 10e3, c: -1e-9 }))
    assertError(
      calculateOpamp({
        circuit: "inverting",
        rIn: 10e3,
        rF: 100e3,
        aOpen: -5,
      })
    )
  })

  it("NaN and Infinity in the remaining fields → ok:false", () => {
    assertError(calculateOpamp({ circuit: "inverting", rIn: NaN, rF: 100e3 }))
    assertError(calculateOpamp({ circuit: "integrator", rIn: 10e3, c: NaN }))
    assertError(
      calculateOpamp({
        circuit: "inverting",
        rIn: 10e3,
        rF: 100e3,
        aOpen: NaN,
      })
    )
    assertError(
      calculateOpamp({ circuit: "inverting", rIn: Infinity, rF: 100e3 })
    )
    assertError(calculateOpamp({ circuit: "integrator", rIn: 10e3, c: Infinity }))
    assertError(
      calculateOpamp({
        circuit: "difference",
        rIn: 10e3,
        rF: 100e3,
        tolerance: NaN,
      })
    )
  })

  it("missing gbw and aOpen → those quantities are not computed", () => {
    const result = okResult(
      calculateOpamp({ circuit: "inverting", rIn: 10e3, rF: 100e3 })
    )
    close(result.gain, -10)
    assert.equal(result.bandwidth, undefined) // gbw не задан
    assert.equal(result.loopGain, undefined) // aOpen не задан
    assert.equal(result.realGain, undefined)
  })

  it("V14: huge rIn stays finite (no Infinity in the result)", () => {
    const result = okResult(
      calculateOpamp({ circuit: "inverting", rIn: 1e12, rF: 100e3 })
    )
    close(result.gain, -1e-7)
    // okResult() already walked every number for NaN/Infinity.
  })
})
