// Modbus RTU frame parsing/encoding for function codes 0x01..0x06.

import { crc16Modbus } from "./crc";
import { bytesToHex } from "./hex";

export type ModbusFunction = 1 | 2 | 3 | 4 | 5 | 6;

export interface ModbusField {
  offset: number;
  bytes: string;
  name: string;
}

export type ModbusKind =
  | "request"
  | "response"
  | "echo"
  | "exception"
  | "unknown";

export interface ModbusDecoded {
  crcOk: boolean;
  crcExpected: number;
  crcActual: number;
  slave: number | null;
  fn: number | null;
  kind: ModbusKind;
  summary: string;
  fields: ModbusField[];
  error?: string;
}

const FUNCTION_NAMES: Record<number, string> = {
  1: "чтение катушек",
  2: "чтение дискретных входов",
  3: "чтение holding-регистров",
  4: "чтение input-регистров",
  5: "запись катушки",
  6: "запись регистра",
};

const EXCEPTION_NAMES: Record<number, string> = {
  1: "недопустимая функция",
  2: "недопустимый адрес данных",
  3: "недопустимое значение данных",
  4: "сбой ведомого",
  5: "принято к исполнению",
  6: "устройство занято",
};

const u16 = (b: Uint8Array, o: number) => (b[o] << 8) | b[o + 1];
const h = (b: Uint8Array, from: number, to: number) => bytesToHex(b.subarray(from, to));
const hex16 = (v: number) => "0x" + v.toString(16).toUpperCase().padStart(4, "0");
const hex8 = (v: number) => "0x" + v.toString(16).toUpperCase().padStart(2, "0");

function crcField(bytes: Uint8Array, result: ModbusDecoded): ModbusField {
  return {
    offset: bytes.length - 2,
    bytes: h(bytes, bytes.length - 2, bytes.length),
    name: `CRC = ${hex16(result.crcActual)} (${result.crcOk ? "OK" : "BAD"})`,
  };
}

/** Parses an RTU frame; never throws, reports problems via `error`/`summary`. */
export function parseModbusRtu(bytes: Uint8Array): ModbusDecoded {
  const len = bytes.length;
  const fields: ModbusField[] = [];
  const result: ModbusDecoded = {
    crcOk: false,
    crcExpected: 0,
    crcActual: 0,
    slave: null,
    fn: null,
    kind: "unknown",
    summary: "",
    fields,
  };

  if (len < 4) {
    result.error = "Кадр короче 4 байт";
    result.summary = "Слишком короткий кадр для разбора";
    return result;
  }

  result.crcExpected = crc16Modbus(bytes.subarray(0, len - 2));
  result.crcActual = bytes[len - 2] | (bytes[len - 1] << 8);
  result.crcOk = result.crcExpected === result.crcActual;

  const slave = bytes[0];
  const fn = bytes[1];
  result.slave = slave;
  result.fn = fn;
  fields.push({ offset: 0, bytes: h(bytes, 0, 1), name: `slave = ${slave}` });

  // Exception reply: function code with the high bit set + error code.
  if (fn & 0x80) {
    const code = bytes[2] ?? -1;
    const base = fn & 0x7f;
    result.kind = "exception";
    fields.push({
      offset: 1,
      bytes: h(bytes, 1, 2),
      name: `исключение на функции ${hex8(base)} (${hex8(fn)})`,
    });
    fields.push({
      offset: 2,
      bytes: h(bytes, 2, 3),
      name: `код ошибки ${code} — ${EXCEPTION_NAMES[code] ?? "неизвестный"}`,
    });
    result.summary = `Slave ${slave}: исключение ${hex8(code)} — ${EXCEPTION_NAMES[code] ?? "неизвестный код"}`;
    fields.push(crcField(bytes, result));
    return result;
  }

  const fnName = FUNCTION_NAMES[fn];
  if (!fnName) {
    fields.push({
      offset: 1,
      bytes: h(bytes, 1, 2),
      name: `функция ${hex8(fn)} (разбор не поддерживается)`,
    });
    result.summary = `Slave ${slave}: функция ${hex8(fn)} — разбор не поддерживается`;
    fields.push(crcField(bytes, result));
    return result;
  }

  fields.push({
    offset: 1,
    bytes: h(bytes, 1, 2),
    name: `функция ${hex8(fn)} — ${fnName}`,
  });

  if (fn >= 1 && fn <= 4) {
    // Request: [slave][fn][addr hi][addr lo][qty hi][qty lo][crc] = 8 bytes.
    // Response: [slave][fn][byte count][data...][crc].
    if (len === 8) {
      const addr = u16(bytes, 2);
      const qty = u16(bytes, 4);
      result.kind = "request";
      fields.push({
        offset: 2,
        bytes: h(bytes, 2, 4),
        name: `адрес = ${hex16(addr)}`,
      });
      fields.push({
        offset: 4,
        bytes: h(bytes, 4, 6),
        name: `количество = ${qty}`,
      });
      const what =
        fn === 1
          ? "катушек"
          : fn === 2
            ? "дискретных входов"
            : fn === 3
              ? "holding-регистров"
              : "input-регистров";
      result.summary = `Slave ${slave}: чтение ${qty} ${what} с ${hex16(addr)}`;
      fields.push(crcField(bytes, result));
      return result;
    }

    const byteCount = bytes[2];
    const expected = len - 5;
    if (byteCount !== expected) {
      result.error = `Счётчик байт (${byteCount}) не сходится с длиной кадра (${expected})`;
      result.kind = "unknown";
      result.summary = `Slave ${slave}: некорректная длина ответа`;
      fields.push(crcField(bytes, result));
      return result;
    }
    result.kind = "response";
    fields.push({
      offset: 2,
      bytes: h(bytes, 2, 3),
      name: `счётчик байт = ${byteCount}`,
    });
    fields.push({
      offset: 3,
      bytes: h(bytes, 3, 3 + byteCount),
      name: "данные",
    });
    if (fn === 3 || fn === 4) {
      const values: string[] = [];
      for (let o = 3; o + 1 < 3 + byteCount; o += 2) {
        values.push(hex16(u16(bytes, o)));
      }
      result.summary = `Slave ${slave}: ответ — ${values.length} знач.: ${values.join(", ")}`;
    } else {
      const bits: number[] = [];
      for (let i = 0; i < byteCount; i++) {
        for (let bit = 0; bit < 8; bit++) {
          if (bytes[3 + i] & (1 << bit)) bits.push(i * 8 + bit);
        }
      }
      result.summary = `Slave ${slave}: ответ — ${byteCount} байт битов${bits.length ? `, включены: ${bits.join(", ")}` : ""}`;
    }
    fields.push(crcField(bytes, result));
    return result;
  }

  // Write functions: request and response are byte-identical (echo).
  const addr = u16(bytes, 2);
  const raw = u16(bytes, 4);
  result.kind = "echo";
  if (fn === 5) {
    const state = raw === 0xff00 ? "ON" : raw === 0x0000 ? "OFF" : `недопустимое значение ${hex16(raw)}`;
    result.summary = `Slave ${slave}: запись катушки ${hex16(addr)} = ${state}`;
  } else {
    result.summary = `Slave ${slave}: запись регистра ${hex16(addr)} = ${raw}`;
  }
  fields.push({
    offset: 2,
    bytes: h(bytes, 2, 4),
    name: `адрес = ${hex16(addr)}`,
  });
  fields.push({
    offset: 4,
    bytes: h(bytes, 4, 6),
    name: fn === 5 ? `значение = ${hex16(raw)}` : `значение = ${raw}`,
  });
  fields.push(crcField(bytes, result));
  return result;
}

export interface EncodeParams {
  slave: number;
  fn: ModbusFunction;
  addr: number;
  value: number;
}

const isValidU16 = (v: number) => Number.isInteger(v) && v >= 0 && v <= 0xffff;

/** Validates encoder form values; returns a Russian error message or null. */
export function validateRequest(p: EncodeParams): string | null {
  if (!Number.isInteger(p.slave) || p.slave < 1 || p.slave > 247) {
    return "Адрес slave должен быть 1–247";
  }
  if (!isValidU16(p.addr)) return "Адрес должен быть 0–65535";
  if (p.fn === 1 || p.fn === 2) {
    if (p.value < 1 || p.value > 2000) return "Количество катушек/входов — 1–2000";
  } else if (p.fn === 3 || p.fn === 4) {
    if (p.value < 1 || p.value > 125) return "Количество регистров — 1–125";
  } else if (p.fn === 5) {
    if (p.value !== 0 && p.value !== 1) return "Значение катушки: 0 (OFF) или 1 (ON)";
  } else if (!isValidU16(p.value)) {
    return "Значение регистра — 0–65535";
  }
  return null;
}

/** Builds a request frame with CRC; returns `error` for invalid input. */
export function encodeRequest(p: EncodeParams): {
  bytes: Uint8Array;
  error?: string;
} {
  const error = validateRequest(p);
  if (error) return { bytes: new Uint8Array(), error };

  const out = new Uint8Array(8);
  out[0] = p.slave;
  out[1] = p.fn;
  out[2] = (p.addr >> 8) & 0xff;
  out[3] = p.addr & 0xff;
  const value = p.fn === 5 ? (p.value ? 0xff00 : 0x0000) : p.value;
  out[4] = (value >> 8) & 0xff;
  out[5] = value & 0xff;
  const crc = crc16Modbus(out.subarray(0, 6));
  out[6] = crc & 0xff;
  out[7] = (crc >> 8) & 0xff;
  return { bytes: out };
}