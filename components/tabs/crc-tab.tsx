"use client"

import { HexProbe } from "@/components/hex-probe"

/** CRC/checksum calculator — placeholder, uses the shared hex parser demo. */
export function CrcTab() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        CRC и контрольные суммы — в разработке. Демо общего hex-парсера:
      </p>
      <HexProbe sample="01 03 00 00 00 02 C4 0B" />
    </div>
  )
}