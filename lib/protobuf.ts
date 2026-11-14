// Protobuf wire-format decoder without a .proto schema.
// Supports wire types 0/1/2/5, legacy groups (3/4), BigInt for 64-bit values
// and reports errors with byte offsets instead of throwing.

const MAX_FIELD = 536870911n // 2^29 - 1

export interface PbValue {
  label: string
  value: string
}

export interface PbField {
  /** Dotted path: "1" at top level, "3.1" inside a nested message. */
  path: string
  field: number
  wireType: number
  /** Offset of the tag byte within the input buffer. */
  offset: number
  /** Total field length in bytes, tag included. */
  length: number
  /** Hex of the whole field (tag + payload). */
  raw: string
  values: PbValue[]
  children?: PbField[]
}

export interface PbResult {
  fields: PbField[]
  /** Total bytes inspected (equal to input length on success). */
  scanned: number
  error?: string
  errorOffset?: number
}

interface VarintOk {
  ok: true
  value: bigint
  next: number
  bytes: number
}

interface VarintErr {
  ok: false
  error: string
  offset: number
}

type Varint = VarintOk | VarintErr

interface Message {
  fields: PbField[]
  next: number
  error?: string
  errorOffset?: number
  /** True when a matching EGROUP closed this message. */
  closed?: boolean
}

const hex = (b: Uint8Array, from: number, to: number) =>
  Array.from(b.subarray(from, to), (x) =>
    x.toString(16).padStart(2, "0").toUpperCase()
  ).join(" ")

function readVarint(b: Uint8Array, start: number, end: number): Varint {
  let value = 0n
  let shift = 0n
  let offset = start
  while (offset < end) {
    const byte = b[offset]
    value |= BigInt(byte & 0x7f) << shift
    offset++
    if ((byte & 0x80) === 0) {
      return { ok: true, value, next: offset, bytes: offset - start }
    }
    shift += 7n
    if (offset - start >= 10) {
      return {
        ok: false,
        error: `varint длиннее 10 байт (смещение ${start})`,
        offset: start,
      }
    }
  }
  return {
    ok: false,
    error: `обрыв varint на смещении ${start}`,
    offset: start,
  }
}

const u32 = (v: bigint) => Number(BigInt.asUintN(32, v))
const i32 = (v: bigint) => Number(BigInt.asIntN(32, v))

function zigzag(v: bigint): bigint {
  return (v >> 1n) ^ -(v & 1n)
}

function floatText(v: number): string {
  if (Number.isNaN(v)) return "NaN"
  if (v === Infinity) return "Infinity"
  if (v === -Infinity) return "-Infinity"
  return String(v)
}

/** True when the bytes decode as readable UTF-8 (no control chars except \n\r\t). */
function asText(bytes: Uint8Array): string | null {
  if (bytes.length === 0) return null
  let text: string
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes)
  } catch {
    return null
  }
  // Reject control characters: text is meant to be human readable.
  for (const ch of text) {
    const code = ch.codePointAt(0)!
    if (code < 0x20 && code !== 0x09 && code !== 0x0a && code !== 0x0d)
      return null
  }
  return text
}

function parseMessage(
  b: Uint8Array,
  start: number,
  end: number,
  prefix: string,
  depth: number,
  groupField: number | null
): Message {
  const fields: PbField[] = []
  let offset = start

  while (offset < end) {
    const tagStart = offset
    const tagRead = readVarint(b, tagStart, end)
    if (!tagRead.ok) {
      return {
        fields,
        next: tagRead.offset,
        error: tagRead.error,
        errorOffset: tagRead.offset,
      }
    }
    const tag = tagRead.value
    const field = tag >> 3n
    const wireType = Number(tag & 7n)

    if (field === 0n) {
      return {
        fields,
        next: tagStart,
        error: `поле 0 недопустимо (смещение ${tagStart})`,
        errorOffset: tagStart,
      }
    }
    if (field > MAX_FIELD) {
      return {
        fields,
        next: tagStart,
        error: `номер поля ${field} больше 2^29−1 (смещение ${tagStart})`,
        errorOffset: tagStart,
      }
    }

    const fieldNo = Number(field)
    const path = `${prefix}${fieldNo}`

    // End of a group: only valid when we are parsing that very group.
    if (wireType === 4) {
      if (groupField !== null && Number(field) === groupField) {
        return { fields, next: tagRead.next, closed: true }
      }
      return {
        fields,
        next: tagStart,
        error: `неожиданный конец группы (смещение ${tagStart})`,
        errorOffset: tagStart,
      }
    }

    if (wireType === 6 || wireType === 7) {
      return {
        fields,
        next: tagStart,
        error: `wire type ${wireType} не существует (смещение ${tagStart})`,
        errorOffset: tagStart,
      }
    }

    const push = (values: PbValue[], next: number, children?: PbField[]) => {
      fields.push({
        path,
        field: fieldNo,
        wireType,
        offset: tagStart,
        length: next - tagStart,
        raw: hex(b, tagStart, next),
        values,
        children,
      })
      return next
    }

    if (wireType === 0) {
      const v = readVarint(b, tagRead.next, end)
      if (!v.ok) {
        return { fields, next: v.offset, error: v.error, errorOffset: v.offset }
      }
      const values: PbValue[] = [
        {
          label: "varint",
          value: `${v.value} (0x${v.value.toString(16).toUpperCase()})`,
        },
        { label: "uint64", value: v.value.toString() },
        { label: "int64", value: BigInt.asIntN(64, v.value).toString() },
        { label: "sint64", value: zigzag(v.value).toString() },
        { label: "uint32", value: String(u32(v.value)) },
        { label: "int32", value: String(i32(v.value)) },
        {
          label: "sint32",
          value: String(Number(BigInt.asIntN(32, zigzag(v.value)))),
        },
        { label: "bytes", value: hex(b, tagRead.next, v.next) },
      ]
      offset = push(values, v.next)
      continue
    }

    if (wireType === 1) {
      const next = tagRead.next + 8
      if (next > end) {
        return {
          fields,
          next: tagRead.next,
          error: `обрыв 64-битного значения (смещение ${tagRead.next})`,
          errorOffset: tagRead.next,
        }
      }
      const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
      const u64 = view.getBigUint64(tagRead.next, true)
      const i64 = view.getBigInt64(tagRead.next, true)
      const values: PbValue[] = [
        { label: "uint64", value: u64.toString() },
        { label: "int64", value: i64.toString() },
        {
          label: "float64",
          value: floatText(view.getFloat64(tagRead.next, true)),
        },
        { label: "bytes", value: hex(b, tagRead.next, next) },
        {
          label: "hex LE",
          value: "0x" + u64.toString(16).toUpperCase().padStart(16, "0"),
        },
      ]
      offset = push(values, next)
      continue
    }

    if (wireType === 5) {
      const next = tagRead.next + 4
      if (next > end) {
        return {
          fields,
          next: tagRead.next,
          error: `обрыв 32-битного значения (смещение ${tagRead.next})`,
          errorOffset: tagRead.next,
        }
      }
      const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
      const values: PbValue[] = [
        { label: "uint32", value: String(view.getUint32(tagRead.next, true)) },
        { label: "int32", value: String(view.getInt32(tagRead.next, true)) },
        {
          label: "float32",
          value: floatText(view.getFloat32(tagRead.next, true)),
        },
        { label: "bytes", value: hex(b, tagRead.next, next) },
        {
          label: "hex LE",
          value:
            "0x" +
            view
              .getUint32(tagRead.next, true)
              .toString(16)
              .toUpperCase()
              .padStart(8, "0"),
        },
      ]
      offset = push(values, next)
      continue
    }

    if (wireType === 3) {
      if (depth >= 32) {
        return {
          fields,
          next: tagStart,
          error: `вложенность групп глубже 32 уровней (смещение ${tagStart})`,
          errorOffset: tagStart,
        }
      }
      const inner = parseMessage(
        b,
        tagRead.next,
        end,
        `${path}.`,
        depth + 1,
        fieldNo
      )
      if (inner.error) {
        return {
          fields,
          next: inner.next,
          error: inner.error,
          errorOffset: inner.errorOffset,
        }
      }
      if (!inner.closed) {
        return {
          fields,
          next: inner.next,
          error: `группа ${path} не закрыта (начало ${tagStart})`,
          errorOffset: tagStart,
        }
      }
      offset = push(
        [{ label: "группа", value: `${inner.fields.length} полей` }],
        inner.next,
        inner.fields
      )
      continue
    }

    // wireType === 2 (length-delimited)
    const lenRead = readVarint(b, tagRead.next, end)
    if (!lenRead.ok) {
      return {
        fields,
        next: lenRead.offset,
        error: lenRead.error,
        errorOffset: lenRead.offset,
      }
    }
    const len = Number(lenRead.value)
    const dataStart = lenRead.next
    const dataEnd = dataStart + len
    if (dataEnd > end) {
      return {
        fields,
        next: dataStart,
        error: `длина ${len} выходит за границы буфера (смещение ${dataStart}, осталось ${end - dataStart})`,
        errorOffset: dataStart,
      }
    }

    const bytes = b.subarray(dataStart, dataEnd)
    const values: PbValue[] = [
      { label: "длина", value: `${len} байт` },
      { label: "hex", value: len ? hex(b, dataStart, dataEnd) : "—" },
    ]

    let children: PbField[] | undefined
    if (len > 0 && depth < 32) {
      const nested = parseMessage(
        b,
        dataStart,
        dataEnd,
        `${path}.`,
        depth + 1,
        null
      )
      const complete =
        !nested.error && nested.next === dataEnd && nested.fields.length > 0
      if (complete) {
        children = nested.fields
        values.push({
          label: "вложенное сообщение",
          value: `${nested.fields.length} полей`,
        })
      }
    }

    const text = asText(bytes)
    if (text !== null) {
      values.push({ label: "UTF-8", value: JSON.stringify(text) })
    }

    offset = push(values, dataEnd, children)
    continue
  }

  if (groupField !== null) {
    return {
      fields,
      next: offset,
      error: `группа не закрыта (смещение ${end})`,
      errorOffset: end,
    }
  }

  return { fields, next: offset, closed: false }
}

/** Decodes a protobuf message; never throws. */
export function decodeProtobuf(bytes: Uint8Array): PbResult {
  if (bytes.length === 0) {
    return {
      fields: [],
      scanned: 0,
      error: "Пустой ввод: нет байт для разбора",
      errorOffset: 0,
    }
  }
  const message = parseMessage(bytes, 0, bytes.length, "", 0, null)
  if (message.error) {
    return {
      fields: message.fields,
      scanned: message.next,
      error: message.error,
      errorOffset: message.errorOffset,
    }
  }
  return { fields: message.fields, scanned: message.next }
}

/** Flattens nested fields for a table view; depth is kept for indentation. */
export function flattenFields(
  fields: PbField[],
  depth = 0
): Array<PbField & { depth: number }> {
  const out: Array<PbField & { depth: number }> = []
  for (const field of fields) {
    out.push({ ...field, depth })
    if (field.children?.length)
      out.push(...flattenFields(field.children, depth + 1))
  }
  return out
}
