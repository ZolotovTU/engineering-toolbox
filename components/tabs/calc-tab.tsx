"use client"

import { SiProbe } from "@/components/si-probe"

/** Electronics calculators — placeholder, uses the SI prefix utils demo. */
export function CalcTab() {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-muted-foreground">
        Электронные калькуляторы — в разработке. Демо SI-суффиксов (k, M, m, u, n, p):
      </p>
      <SiProbe />
    </div>
  )
}