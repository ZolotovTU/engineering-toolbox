"use client"

import { useState, useSyncExternalStore } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ProtobufTab } from "@/components/tabs/protobuf-tab"
import { CrcTab } from "@/components/tabs/crc-tab"
import { ModbusTab } from "@/components/tabs/modbus-tab"
import { CalcTab } from "@/components/tabs/calc-tab"
import { cn } from "@/lib/utils"

const TABS = [
  { value: "protobuf", label: "Protobuf" },
  { value: "crc", label: "CRC" },
  { value: "modbus", label: "Modbus RTU" },
  { value: "calc", label: "Калькуляторы" },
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

/**
 * Hub with the four tool tabs. Desktop: vertical menu on the left, content on
 * the right. Mobile: horizontal scrollable menu above the content.
 * Panels are keepMounted so user input survives switching between tabs
 * (acceptance requirement).
 */
export function ToolHub() {
  const [active, setActive] = useState<TabValue>("protobuf")
  const isNarrow = useSyncExternalStore(
    subscribeToNarrow,
    getNarrowSnapshot,
    getNarrowServerSnapshot
  )

  return (
    <Tabs
      orientation={isNarrow ? "horizontal" : "vertical"}
      value={active}
      onValueChange={(value) => {
        if (typeof value === "string" && TABS.some((t) => t.value === value)) {
          setActive(value as TabValue)
        }
      }}
      className="gap-3 md:items-start md:gap-4"
    >
      <TabsList
        aria-label="Инструменты"
        className={cn(
          "font-mono",
          isNarrow ? "w-full overflow-x-auto" : "w-44 shrink-0"
        )}
      >
        {TABS.map((t) => (
          <TabsTrigger key={t.value} value={t.value}>
            {t.label}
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
    </Tabs>
  )
}
