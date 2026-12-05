import { test } from "node:test"
import assert from "node:assert/strict"
import {
  RESISTANCE_UNITS,
  readValue,
  sanitizeDecimal,
  sanitizeInteger,
  unitFactor,
} from "../../lib/units.ts"

test("unitFactor returns the selected factor or one", () => {
  assert.equal(unitFactor(RESISTANCE_UNITS, "kohm"), 1e3)
  assert.equal(unitFactor(RESISTANCE_UNITS, "unknown"), 1)
  assert.equal(unitFactor(RESISTANCE_UNITS, undefined), 1)
})

test("readValue multiplies by the selected unit", () => {
  assert.deepEqual(readValue("4.7", 1e3), { value: 4700, invalid: false })
  assert.deepEqual(readValue("1,5", 1e-3), { value: 0.0015, invalid: false })
})

test("readValue keeps legacy SI suffixes", () => {
  assert.deepEqual(readValue("4.7k", 1), { value: 4700, invalid: false })
  const nano = readValue("100n", 1)
  assert.equal(nano.invalid, false)
  assert.ok(Math.abs(nano.value - 1e-7) < 1e-18)
})

test("readValue treats empty as empty and letters as invalid", () => {
  assert.deepEqual(readValue("", 1), { value: null, invalid: false })
  assert.deepEqual(readValue("abc", 1), { value: null, invalid: true })
  assert.deepEqual(readValue("NaN", 1), { value: null, invalid: true })
})

test("sanitizeDecimal keeps one separator", () => {
  assert.equal(sanitizeDecimal("1a2,3.4"), "12.34")
  assert.equal(sanitizeDecimal("...5"), ".5")
  assert.equal(sanitizeDecimal("no digits"), "")
})

test("sanitizeInteger keeps digits only", () => {
  assert.equal(sanitizeInteger("12a3.4"), "1234")
  assert.equal(sanitizeInteger("abc"), "")
})
