"use client"

import { HexProbe } from "@/components/hex-probe"

/** Modbus RTU frame inspector — placeholder, uses the shared hex parser demo. */
export function ModbusTab() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        Разбор кадров Modbus RTU — в разработке. Демо общего hex-парсера:
      </p>
      <HexProbe sample="01 03 00 00 00 02 C4 0B" />
    </div>
  )
}