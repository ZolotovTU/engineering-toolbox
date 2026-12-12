"use client"

import { useState, useSyncExternalStore } from "react"
import { Binary, Cable, Calculator, CircuitBoard, Hash } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { ProtobufTab } from "@/components/tabs/protobuf-tab"
import { CrcTab } from "@/components/tabs/crc-tab"
import { ModbusTab } from "@/components/tabs/modbus-tab"
import { CalcTab } from "@/components/tabs/calc-tab"
import { OpampTab } from "@/components/tabs/opamp-tab"
import {
  flushShareUrl,
  useActiveTab,
  writeActiveTab,
} from "@/hooks/use-persisted"

const TABS = [
  { value: "calc", label: "Калькуляторы", icon: Calculator },
  { value: "protobuf", label: "Protobuf", icon: Binary },
  { value: "crc", label: "CRC", icon: Hash },
  { value: "modbus", label: "Modbus RTU", icon: Cable },
  { value: "opamp", label: "ОУ", icon: CircuitBoard },
] as const

type TabValue = (typeof TABS)[number]["value"]

const NARROW_QUERY = "(max-width: 767px)"

function subscribeToNarrow(callback: () => void) {
  const query = window.matchMedia(NARROW_QUERY)
  query.addEventListener("change", callback)
  return () => query.removeEventListener("change", callback)
}

function getNarrowSnapshot() {
  return window.matchMedia(NARROW_QUERY).matches
}

function getNarrowServerSnapshot() {
  return false
}

const isTabValue = (value: unknown): value is TabValue =>
  typeof value === "string" && TABS.some((t) => t.value === value)

/**
 * Hub with the five tool tabs. Desktop: vertical menu on the left, content on
 * the right. Mobile: horizontal scrollable menu above the content.
 * Panels are keepMounted so user input survives switching between tabs
 * (acceptance requirement). The active tab and the per-tab input are mirrored
 * into the URL so a calculation can be shared as a link.
 */
export function ToolHub() {
  const [shared, setShared] = useState(false)
  const active = useActiveTab()
  const isNarrow = useSyncExternalStore(
    subscribeToNarrow,
    getNarrowSnapshot,
    getNarrowServerSnapshot
  )

  async function share() {
    flushShareUrl()
    const url = new URL(window.location.href)
    url.searchParams.set("tab", active)
    try {
      await navigator.clipboard.writeText(url.toString())
      setShared(true)
      setTimeout(() => setShared(false), 1200)
    } catch {
      // Clipboard API may be unavailable outside secure contexts.
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[0.65rem] text-muted-foreground">
          Ввод сохраняется в браузере и в ссылке
        </p>
        <Button size="xs" variant="ghost" onClick={share}>
          {shared ? "✓ ссылка скопирована" : "поделиться"}
        </Button>
      </div>
      <Tabs
        orientation={isNarrow ? "horizontal" : "vertical"}
        value={active}
        onValueChange={(value) => {
          if (isTabValue(value)) writeActiveTab(value)
        }}
        className="flex flex-col gap-3 md:flex-row md:items-start md:gap-4"
      >
        <TabsList
          aria-label="Инструменты"
          className="w-full overflow-x-auto font-mono [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:w-44 md:shrink-0 md:overflow-visible"
        >
          {TABS.map(({ value, label, icon: Icon }) => (
            <TabsTrigger key={value} value={value}>
              <Icon aria-hidden className="size-3.5" />
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="protobuf" keepMounted className="min-w-0">
          <ProtobufTab />
        </TabsContent>
        <TabsContent value="crc" keepMounted className="min-w-0">
          <CrcTab />
        </TabsContent>
        <TabsContent value="modbus" keepMounted className="min-w-0">
          <ModbusTab />
        </TabsContent>
        <TabsContent value="calc" keepMounted className="min-w-0">
          <CalcTab />
        </TabsContent>
        <TabsContent value="opamp" keepMounted className="min-w-0">
          <OpampTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}
