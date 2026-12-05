import { test } from "node:test"
import assert from "node:assert/strict"
import { bytesToHex, parseDirtyHex } from "../../lib/hex.ts"

test("parseDirtyHex accepts separators, 0x and odd nibbles", () => {
  const result = parseDirtyHex("01, 03;0x10 AB\n1")
  assert.deepEqual(Array.from(result.bytes), [0x01, 0x03, 0x10, 0xab, 0x01])
  assert.deepEqual(result.ignored, [])
})

test("parseDirtyHex ignores non-hex tokens", () => {
  const result = parseDirtyHex("zz 0xGG 12")
  assert.deepEqual(Array.from(result.bytes), [0x12])
  assert.deepEqual(result.ignored, ["zz", "0xGG"])
})

test("parseDirtyHex returns empty bytes for empty input", () => {
  const result = parseDirtyHex("   ")
  assert.equal(result.bytes.length, 0)
  assert.deepEqual(result.ignored, [])
})

test("bytesToHex formats uppercase pairs", () => {
  assert.equal(bytesToHex([1, 3, 0xc4, 0x0b]), "01 03 C4 0B")
  assert.equal(bytesToHex(new Uint8Array()), "")
})
