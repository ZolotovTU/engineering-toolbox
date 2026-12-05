import { test } from "node:test"
import assert from "node:assert/strict"
import { crc16Modbus } from "../../lib/crc.ts"
import {
  encodeRequest,
  parseModbusRtu,
  validateRequest,
} from "../../lib/modbus.ts"

const bytes = (s) =>
  Uint8Array.from(
    s
      .trim()
      .split(/\s+/)
      .map((h) => parseInt(h, 16))
  )

const withCrc = (head) => {
  const crc = crc16Modbus(Uint8Array.from(head))
  return Uint8Array.from([...head, crc & 0xff, crc >> 8])
}

test("parses a valid read request", () => {
  const result = parseModbusRtu(bytes("01 03 00 00 00 02 C4 0B"))
  assert.equal(result.crcOk, true)
  assert.equal(result.kind, "request")
  assert.equal(result.slave, 1)
  assert.equal(result.fn, 3)
  assert.match(result.summary, /2/)
})

test("reports a bad CRC without throwing", () => {
  const result = parseModbusRtu(bytes("01 03 00 00 00 02 C4 0C"))
  assert.equal(result.crcOk, false)
  assert.equal(result.kind, "request")
})

test("rejects frames shorter than four bytes", () => {
  const result = parseModbusRtu(bytes("01 03 00"))
  assert.equal(result.kind, "unknown")
  assert.match(result.error ?? "", /короче 4/)
})

test("parses an exception reply", () => {
  const frame = withCrc([1, 0x83, 2])
  const result = parseModbusRtu(frame)
  assert.equal(result.crcOk, true)
  assert.equal(result.kind, "exception")
  assert.match(result.summary, /исключение/)
})

test("parses an unknown function without crashing", () => {
  const frame = withCrc([1, 7, 0, 0, 0, 1])
  const result = parseModbusRtu(frame)
  assert.equal(result.crcOk, true)
  assert.equal(result.fn, 7)
  assert.match(result.summary, /не поддерживается/)
})

test("encodes the reference write frame", () => {
  const { bytes: out, error } = encodeRequest({
    slave: 1,
    fn: 6,
    addr: 0,
    value: 220,
  })
  assert.equal(error, undefined)
  assert.deepEqual(Array.from(out), [0x01, 0x06, 0, 0, 0, 0xdc, 0x88, 0x53])
})

test("encodes the reference read frame", () => {
  const { bytes: out } = encodeRequest({ slave: 1, fn: 3, addr: 0, value: 2 })
  assert.deepEqual(Array.from(out), [0x01, 0x03, 0, 0, 0, 2, 0xc4, 0x0b])
})

test("parses a register response", () => {
  const result = parseModbusRtu(withCrc([1, 3, 4, 0, 1, 0, 2]))
  assert.equal(result.crcOk, true)
  assert.equal(result.kind, "response")
  assert.match(result.summary, /2 знач/)
})

test("parses a bit response and rejects a bad byte count", () => {
  const bits = parseModbusRtu(withCrc([1, 1, 1, 0b00000101]))
  assert.equal(bits.kind, "response")
  assert.match(bits.summary, /включены: 0, 2/)

  const bad = parseModbusRtu(withCrc([1, 3, 9, 0, 1]))
  assert.equal(bad.kind, "unknown")
  assert.match(bad.error ?? "", /Счётчик байтов/)
})

test("parses write echoes for functions 5 and 6", () => {
  const coil = parseModbusRtu(withCrc([1, 5, 0, 3, 0xff, 0]))
  assert.equal(coil.kind, "echo")
  assert.match(coil.summary, /ON/)

  const coilOff = parseModbusRtu(withCrc([1, 5, 0, 3, 0, 0]))
  assert.match(coilOff.summary, /OFF/)

  const register = parseModbusRtu(withCrc([1, 6, 0, 0, 0, 0xdc]))
  assert.equal(register.kind, "echo")
  assert.match(register.summary, /запись регистра/)
})

test("validateRequest accepts the inclusive boundaries", () => {
  assert.equal(
    validateRequest({ slave: 1, fn: 3, addr: 0, value: 1 }),
    null
  )
  assert.equal(
    validateRequest({ slave: 247, fn: 3, addr: 65535, value: 125 }),
    null
  )
  assert.equal(
    validateRequest({ slave: 1, fn: 1, addr: 65535, value: 2000 }),
    null
  )
})

test("validateRequest rejects out-of-range values", () => {
  assert.match(
    validateRequest({ slave: 0, fn: 1, addr: 0, value: 1 }) ?? "",
    /1–247/
  )
  assert.match(
    validateRequest({ slave: 248, fn: 1, addr: 0, value: 1 }) ?? "",
    /1–247/
  )
  assert.match(
    validateRequest({ slave: 1, fn: 1, addr: 65536, value: 1 }) ?? "",
    /0–65535/
  )
  assert.match(
    validateRequest({ slave: 1, fn: 3, addr: 0, value: 0 }) ?? "",
    /1–125/
  )
  assert.match(
    validateRequest({ slave: 1, fn: 3, addr: 0, value: 126 }) ?? "",
    /1–125/
  )
  assert.match(
    validateRequest({ slave: 1, fn: 5, addr: 0, value: 2 }) ?? "",
    /0 \(OFF\)/
  )
  assert.equal(
    validateRequest({ slave: 1, fn: 6, addr: 0, value: 65535 }),
    null
  )
})

test("invalid input returns no frame", () => {
  const result = encodeRequest({ slave: 0, fn: 3, addr: 0, value: 1 })
  assert.equal(result.bytes.length, 0)
  assert.ok(result.error)
})
