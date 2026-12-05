import { decodeProtobuf, flattenFields } from "../../lib/protobuf.ts"

const bytes = (s) =>
  Uint8Array.from(s.trim().split(/\s+/).map((h) => parseInt(h, 16)))

let failed = 0
const check = (name, cond, actual) => {
  if (cond) console.log("OK  ", name)
  else {
    failed++
    console.log("FAIL", name, "→", JSON.stringify(actual))
  }
}

const V1 = decodeProtobuf(bytes("08 96 01"))
check("V1 no error", !V1.error, V1.error)
check("V1 field 1 = 150", V1.fields[0]?.field === 1 && V1.fields[0].values[0].value.startsWith("150"), V1.fields[0]?.values[0])

const V2 = decodeProtobuf(bytes("1A 03 08 96 01"))
check("V2 nested field 3.1 = 150", V2.fields[0]?.children?.[0]?.values[0].value.startsWith("150"), V2.fields[0])

const V3 = decodeProtobuf(
  bytes(
    "08 AC 02 12 05 68 65 6C 6C 6F 25 00 00 C0 3F 30 03 39 00 00 00 00 00 00 F8 3F"
  )
)
check("V3 no error", !V3.error, V3.error)
const f1 = V3.fields.find((f) => f.field === 1)
check("V3 field1 varint 300", f1?.values[0].value.startsWith("300"), f1?.values[0])
const f2 = V3.fields.find((f) => f.field === 2)
check("V3 field2 UTF-8 hello", f2?.values.some((v) => v.label === "UTF-8" && v.value === '"hello"'), f2?.values)
const f4 = V3.fields.find((f) => f.field === 4)
check("V3 field4 float32 1.5", f4?.values.some((v) => v.label === "float32" && v.value === "1.5"), f4?.values)
const f6 = V3.fields.find((f) => f.field === 6)
check("V3 field6 sint32 -2", f6?.values.some((v) => v.label === "sint32" && v.value === "-2"), f6?.values)
const f7 = V3.fields.find((f) => f.field === 7)
check("V3 field7 float64 1.5", f7?.values.some((v) => v.label === "float64" && v.value === "1.5"), f7?.values)

const V4 = decodeProtobuf(bytes("28 FF FF FF FF FF FF FF FF FF 01"))
check("V4 no error", !V4.error, V4.error)
check(
  "V4 uint64 = 18446744073709551615",
  V4.fields[0]?.values.some((v) => v.label === "uint64" && v.value === "18446744073709551615"),
  V4.fields[0]?.values
)
check(
  "V4 int32 = -1",
  V4.fields[0]?.values.some((v) => v.label === "int32" && v.value === "-1"),
  V4.fields[0]?.values
)

const trunc = decodeProtobuf(bytes("08 80"))
check("truncated varint reports offset", /обрыв varint.*0|varint/.test(trunc.error ?? ""), trunc.error)
check("truncated varint keeps field list", Array.isArray(trunc.fields), trunc.fields)

const wt6 = decodeProtobuf(bytes("0E 00"))
check("wire type 6 rejected", /wire type 6/.test(wt6.error ?? ""), wt6.error)

const group = decodeProtobuf(bytes("0B 08 96 01 0C"))
check("group closed", !group.error, group.error)
check("group has child 150", group.fields[0]?.children?.[0]?.values[0].value.startsWith("150"), group.fields[0])

const unclosed = decodeProtobuf(bytes("0B 08 96 01"))
check("unclosed group reports error", /не закрыта/.test(unclosed.error ?? ""), unclosed.error)

const empty = decodeProtobuf(new Uint8Array())
check("empty input error", Boolean(empty.error), empty.error)

const flat = flattenFields(V3.fields)
check("flatten keeps top-level count", flat.length >= V3.fields.length, flat.length)

if (failed) throw new Error(`${failed} protobuf checks failed`)
