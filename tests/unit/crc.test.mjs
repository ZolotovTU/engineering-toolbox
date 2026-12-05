import { test } from "node:test"
import assert from "node:assert/strict"
import { computeAll, crc16Modbus, runSelfTest } from "../../lib/crc.ts"

const bytes = (s) =>
  Uint8Array.from(
    s
      .trim()
      .split(/\s+/)
      .map((h) => parseInt(h, 16))
  )

const byId = (input) =>
  Object.fromEntries(computeAll(input).map((item) => [item.id, item.value]))

test("reference vectors for 123456789", () => {
  const values = byId(new TextEncoder().encode("123456789"))
  assert.equal(values.modbus, 0x4b37)
  assert.equal(values.arc, 0xbb3d)
  assert.equal(values.ccitt_false, 0x29b1)
  assert.equal(values.xmodem, 0x31c3)
  assert.equal(values.crc32, 0xcbf43926)
  assert.equal(values.sum8, 0xdd)
  assert.equal(values.sum16, 0x01dd)
  assert.equal(values.xor8, 0x31)
  assert.equal(values.lrc, 0x23)
})

test("empty input keeps checksum identities", () => {
  const values = byId(new Uint8Array())
  assert.equal(values.modbus, 0xffff)
  assert.equal(values.arc, 0x0000)
  assert.equal(values.crc32, 0x00000000)
  assert.equal(values.sum8, 0)
  assert.equal(values.xor8, 0)
})

test("modbus frame CRC matches the known LE bytes", () => {
  assert.equal(crc16Modbus(bytes("01 03 00 00 00 02")), 0x0bc4)
  const frame = computeAll(bytes("01 03 00 00 00 02")).find(
    (item) => item.id === "modbus"
  )
  assert.equal(frame.be, "0B C4")
  assert.equal(frame.le, "C4 0B")
})

test("self-test covers every algorithm", () => {
  const entries = runSelfTest()
  assert.equal(entries.length, 9)
  for (const entry of entries) {
    assert.equal(entry.ok, true, `${entry.id} failed`)
  }
})
