"use client"

import { HexProbe } from "@/components/hex-probe"
import { ToolPanel } from "@/components/tool-panel"

/** Protobuf wire-format decoder — placeholder, uses the shared hex parser demo. */
export function ProtobufTab() {
  return (
    <ToolPanel index="01" title="Wire decoder">
      <p className="text-xs text-muted-foreground">
        Декодер protobuf wire format — в разработке. Демо общего hex-парсера:
      </p>
      <HexProbe sample="08 96 01 1A 03 08 96 01" />
    </ToolPanel>
  )
}
