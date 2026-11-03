"use client"

import { useState } from "react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ProtobufTab } from "@/components/tabs/protobuf-tab"
import { CrcTab } from "@/components/tabs/crc-tab"
import { ModbusTab } from "@/components/tabs/modbus-tab"
import { CalcTab } from "@/components/tabs/calc-tab"

const TABS = [
  { value: "protobuf", label: "Protobuf" },
  { value: "crc", label: "CRC" },
  { value: "modbus", label: "Modbus RTU" },
  { value: "calc", label: "Калькуляторы" },
] as const

type TabValue = (typeof TABS)[number]["value"]

/**
 * Hub with the four tool tabs. Panels are keepMounted so user input survives
 * switching between tabs (acceptance requirement).
 */
export function ToolHub() {
  const [active, setActive] = useState<TabValue>("protobuf")
  return (
    <Tabs
      value={active}
      onValueChange={(value) => {
        if (typeof value === "string" && TABS.some((t) => t.value === value)) {
          setActive(value as TabValue)
        }
      }}
    >
      <TabsList>
        {TABS.map((t) => (
          <TabsTrigger key={t.value} value={t.value}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="protobuf" keepMounted>
        <ProtobufTab />
      </TabsContent>
      <TabsContent value="crc" keepMounted>
        <CrcTab />
      </TabsContent>
      <TabsContent value="modbus" keepMounted>
        <ModbusTab />
      </TabsContent>
      <TabsContent value="calc" keepMounted>
        <CalcTab />
      </TabsContent>
    </Tabs>
  )
}