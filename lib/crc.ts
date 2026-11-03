// CRC and checksum implementations with RevEng catalogue parameters.

export interface CrcResult {
  id: string;
  name: string;
  width: 8 | 16 | 32;
  value: number;
  /** Hex bytes, MSB first, space-separated ("4B 37"). */
  be: string;
  /** Hex bytes, LSB first, space-separated ("37 4B"). */
  le: string;
}

/** CRC-16/Modbus (reflected 0xA001, init 0xFFFF). Also used by the Modbus tab. */
export function crc16Modbus(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
    }
  }
  return crc & 0xffff;
}

/** CRC-16/ARC (reflected 0xA001, init 0x0000). */
function crc16Arc(bytes: Uint8Array): number {
  let crc = 0x0000;
  for (const b of bytes) {
    crc ^= b;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xa001 : crc >>> 1;
    }
  }
  return crc & 0xffff;
}

/** CRC-16/CCITT-FALSE (MSB-first 0x1021, init 0xFFFF). */
function crc16CcittFalse(bytes: Uint8Array): number {
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

/** CRC-16/XMODEM (MSB-first 0x1021, init 0x0000). */
function crc16Xmodem(bytes: Uint8Array): number {
  let crc = 0x0000;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc & 0xffff;
}

/** CRC-32 (reflected 0xEDB88320, init/xorout 0xFFFFFFFF). */
function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const b of bytes) {
    crc = (crc ^ b) >>> 0;
    for (let i = 0; i < 8; i++) {
      crc = crc & 1 ? ((crc >>> 1) ^ 0xedb88320) >>> 0 : crc >>> 1;
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const sum8 = (bytes: Uint8Array): number => bytes.reduce((a, b) => (a + b) & 0xff, 0);
const sum16 = (bytes: Uint8Array): number => bytes.reduce((a, b) => a + b, 0) & 0xffff;
const xor8 = (bytes: Uint8Array): number => bytes.reduce((a, b) => a ^ b, 0);
/** Modbus ASCII LRC: two's complement of the byte sum. */
const lrc = (bytes: Uint8Array): number => (-sum8(bytes)) & 0xff;

function toBytesHex(value: number, width: 8 | 16 | 32, littleEndian: boolean): string {
  const hex = value.toString(16).padStart(width / 4, "0").toUpperCase();
  const groups = hex.match(/.{2}/g) ?? [];
  return (littleEndian ? groups.reverse() : groups).join(" ");
}

function make(
  id: string,
  name: string,
  width: 8 | 16 | 32,
  value: number
): CrcResult {
  return {
    id,
    name,
    width,
    value,
    be: toBytesHex(value, width, false),
    le: toBytesHex(value, width, true),
  };
}

/** Computes every supported checksum over the given bytes, in fixed order. */
export function computeAll(bytes: Uint8Array): CrcResult[] {
  return [
    make("modbus", "CRC-16/Modbus", 16, crc16Modbus(bytes)),
    make("arc", "CRC-16/ARC", 16, crc16Arc(bytes)),
    make("ccitt_false", "CRC-16/CCITT-FALSE", 16, crc16CcittFalse(bytes)),
    make("xmodem", "CRC-16/XMODEM", 16, crc16Xmodem(bytes)),
    make("crc32", "CRC-32", 32, crc32(bytes)),
    make("sum8", "sum8", 8, sum8(bytes)),
    make("sum16", "sum16", 16, sum16(bytes)),
    make("xor8", "xor8", 8, xor8(bytes)),
    make("lrc", "LRC", 8, lrc(bytes)),
  ];
}

// --- Self-test against the reference vectors from TZ.md (input "123456789").

const SELF_TEST_INPUT = "123456789";

const EXPECTED: Record<string, number> = {
  modbus: 0x4b37,
  arc: 0xbb3d,
  ccitt_false: 0x29b1,
  xmodem: 0x31c3,
  crc32: 0xcbf43926,
  sum8: 0xdd,
  sum16: 0x01dd,
  xor8: 0x31,
  lrc: 0x23,
};

export interface SelfTestEntry extends CrcResult {
  expected: number;
  ok: boolean;
}

/** Runs every algorithm against its reference vector and reports pass/fail. */
export function runSelfTest(): SelfTestEntry[] {
  const bytes = new TextEncoder().encode(SELF_TEST_INPUT);
  return computeAll(bytes).map((r) => {
    const expected = EXPECTED[r.id] ?? NaN;
    return { ...r, expected, ok: r.value === expected };
  });
}