// Shared helpers for parsing and formatting hexadecimal byte input.

export interface DirtyHexResult {
  bytes: Uint8Array;
  /** Tokens skipped because they are not valid hex literals. */
  ignored: string[];
}

/**
 * Parses "dirty" hex input: whitespace, commas, semicolons, brackets and
 * newlines act as separators; `0x` prefixes and mixed case are accepted;
 * non-hex tokens are ignored. Odd-length tokens are left-padded with a zero
 * nibble ("1" -> 0x01, "ABC" -> 0A BC).
 */
export function parseDirtyHex(input: string): DirtyHexResult {
  const bytes: number[] = [];
  const ignored: string[] = [];
  const tokens = input.split(/[\s,;[\]{}]+/).filter(Boolean);
  for (const token of tokens) {
    const hex = token.replace(/^0x/i, "");
    if (!/^[0-9a-fA-F]+$/.test(hex)) {
      ignored.push(token);
      continue;
    }
    const padded = hex.length % 2 === 0 ? hex : "0" + hex;
    for (let i = 0; i < padded.length; i += 2) {
      bytes.push(parseInt(padded.slice(i, i + 2), 16));
    }
  }
  return { bytes: Uint8Array.from(bytes), ignored };
}

/** Formats bytes as uppercase hex pairs separated by a space ("01 03 C4 0B"). */
export function bytesToHex(bytes: Uint8Array | number[]): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0").toUpperCase()).join(" ");
}