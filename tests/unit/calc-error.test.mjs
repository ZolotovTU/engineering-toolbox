import { test } from "node:test"
import assert from "node:assert/strict"
import {
  decodeResistorBands,
  dividerForward,
  dividerReverse,
  ledResistor,
  nearestE24,
  rcCapacitance,
  rcCutoff,
  rcResistance,
  solveOhm,
} from "../../lib/calc.ts"

test("solveOhm rejects wrong field counts and negative values", () => {
  assert.equal(solveOhm({ u: 5 }).ok, false)
  assert.equal(solveOhm({ u: 5, i: 1, r: 5 }).ok, false)
  assert.equal(solveOhm({ u: -1, i: 1 }).ok, false)
  assert.equal(solveOhm({ u: NaN, i: 1 }).ok, false)
})

test("solveOhm rejects degenerate zero combinations", () => {
  assert.equal(solveOhm({ u: 0, i: 0 }).ok, false)
  assert.equal(solveOhm({ u: 1, i: 0 }).ok, false)
  assert.equal(solveOhm({ u: 1, r: 0 }).ok, false)
  assert.equal(solveOhm({ i: 0, p: 1 }).ok, false)
  assert.equal(solveOhm({ u: 0, p: 1 }).ok, false)
  assert.equal(solveOhm({ p: 1, r: 0 }).ok, false)
})

test("divider rejects non-positive and impossible values", () => {
  assert.equal(dividerForward(0, 1000, 1000).ok, false)
  assert.equal(dividerForward(5, 0, 1000).ok, false)
  assert.equal(dividerForward(5, 1000, -1).ok, false)
  assert.equal(dividerReverse(5, 1000, 5).ok, false)
  assert.equal(dividerReverse(5, 0, 1).ok, false)
})

test("LED rejects Vf >= Vin and zero current", () => {
  assert.equal(ledResistor(5, 5, 20).ok, false)
  assert.equal(ledResistor(5, 6, 20).ok, false)
  assert.equal(ledResistor(5, 2, 0).ok, false)
  assert.equal(ledResistor(0, 2, 20).ok, false)
})

test("RC helpers reject zero and negative inputs", () => {
  assert.equal(rcCutoff(0, 1e-6).ok, false)
  assert.equal(rcCutoff(1000, 0).ok, false)
  assert.equal(rcCapacitance(0, 1000).ok, false)
  assert.equal(rcCapacitance(1000, 0).ok, false)
  assert.equal(rcResistance(1e-6, 0).ok, false)
})

test("nearestE24 keeps invalid values unchanged", () => {
  assert.equal(nearestE24(0), 0)
  assert.equal(nearestE24(-5), -5)
  assert.ok(Number.isNaN(nearestE24(NaN)))
})

test("resistor bands reject invalid counts and colors", () => {
  assert.equal(decodeResistorBands([]).ok, false)
  assert.equal(decodeResistorBands(["black", "black", "black"]).ok, false)
  assert.equal(
    decodeResistorBands(["pink", "black", "black", "gold"]).ok,
    false
  )
  assert.equal(
    decodeResistorBands(["black", "black", "black", "pink"]).ok,
    false
  )
  assert.equal(
    decodeResistorBands(["black", "black", "pink", "gold"]).ok,
    false
  )
})
