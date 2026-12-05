import { test } from "node:test"
import assert from "node:assert/strict"
import { decodeProtobuf, flattenFields } from "../../lib/protobuf.ts"

const bytes = (s) =>
  Uint8Array.from(
    s
      .trim()
      .split(/\s+/)
      .map((h) => parseInt(h, 16))
  )

test("wire types 6 and 7 are rejected", () => {
  assert.match(decodeProtobuf(bytes("0E 00")).error ?? "", /wire type 6/)
  assert.match(decodeProtobuf(bytes("0F 00")).error ?? "", /wire type 7/)
})

test("truncated length-delimited field reports an error", () => {
  const result = decodeProtobuf(bytes("12 05 68"))
  assert.ok(result.error)
  assert.match(result.error, /смещени|длин|обрыв/)
})

test("truncated fixed32 and fixed64 report errors", () => {
  assert.ok(decodeProtobuf(bytes("0D 00 00")).error)
  assert.ok(decodeProtobuf(bytes("09 00")).error)
})

test("invalid UTF-8 falls back to bytes without crashing", () => {
  const result = decodeProtobuf(bytes("12 02 FF FE"))
  assert.equal(result.error, undefined)
  const labels = result.fields[0]?.values.map((item) => item.label) ?? []
  assert.ok(!labels.includes("UTF-8"))
})

test("nested groups are parsed", () => {
  const result = decodeProtobuf(bytes("0B 0B 08 01 0C 0C"))
  assert.equal(result.error, undefined)
  assert.equal(result.fields[0]?.wireType, 3)
  assert.equal(result.fields[0]?.children?.[0]?.wireType, 3)
})

test("flattenFields walks nested groups", () => {
  const result = decodeProtobuf(bytes("0B 0B 08 01 0C 0C"))
  const flat = flattenFields(result.fields)
  assert.ok(flat.length > result.fields.length)
})

test("empty input is an error", () => {
  assert.ok(decodeProtobuf(new Uint8Array()).error)
})
