import { test } from "node:test"
import assert from "node:assert/strict"
import { formatSI, formatSIUnit, parseSI } from "../../lib/si.ts"

test("parseSI handles plain, prefixed and R-notation values", () => {
  assert.equal(parseSI("4.7k"), 4700)
  assert.equal(parseSI("1k5"), 1500)
  assert.equal(parseSI("4M7"), 4.7e6)
  assert.ok(Math.abs(parseSI("100n") - 1e-7) < 1e-18)
  assert.equal(parseSI("1,5M"), 1.5e6)
  assert.equal(parseSI("1e-3"), 0.001)
})

test("parseSI rejects invalid input", () => {
  assert.equal(parseSI(""), null)
  assert.equal(parseSI("abc"), null)
  assert.equal(parseSI("1x"), null)
  assert.equal(parseSI("1.2.3"), null)
})

test("formatSI picks a prefix and trims zeros", () => {
  assert.equal(formatSI(1591.55), "1.59k")
  assert.equal(formatSI(1e-7), "100n")
  assert.equal(formatSI(220), "220")
  assert.equal(formatSI(0, "A"), "0A")
  assert.equal(formatSI(Infinity), "Infinity")
})

test("formatSIUnit uses Russian prefixes and a space", () => {
  assert.equal(formatSIUnit(0.02, "А"), "20 мА")
  assert.equal(formatSIUnit(4700, "Ом"), "4.7 кОм")
  assert.equal(formatSIUnit(1591.55, "Гц"), "1.59 кГц")
  assert.equal(formatSIUnit(0, "В"), "0 В")
})
