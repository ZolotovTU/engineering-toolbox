"use client"

import { HexProbe } from "@/components/hex-probe"

/** Protobuf wire-format decoder — placeholder, uses the shared hex parser demo. */
export function ProtobufTab() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        Декодер protobuf wire format — в разработке. Демо общего hex-парсера:
      </p>
      <HexProbe sample="08 96 01 1A 03 08 96 01" />
    </div>
  )
}