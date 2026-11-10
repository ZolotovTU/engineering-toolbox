"use client"

import { SiProbe } from "@/components/si-probe"
import { ToolPanel } from "@/components/tool-panel"

/** Electronics calculators — placeholder, uses the SI prefix utils demo. */
export function CalcTab() {
  return (
    <ToolPanel index="01" title="Калькуляторы">
      <p className="text-xs text-muted-foreground">
        Электронные калькуляторы — в разработке. Демо SI-суффиксов (k, M, m, u,
        n, p):
      </p>
      <SiProbe />
    </ToolPanel>
  )
}
