import type { ReactNode } from "react"
import Link from "next/link"
import {
  Binary,
  Cable,
  FileImage,
  Calculator,
  Hash,
  type LucideIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Reveal } from "@/components/landing/reveal"

type Feature = {
  icon: LucideIcon
  index: string
  title: string
  description: string
  span: string
  href?: string
  extra?: ReactNode
  preview: ReactNode
}

const FEATURES: Feature[] = [
  {
    icon: Binary,
    index: "01 / protobuf",
    title: "Protobuf wire decoder",
    description:
      "Tag/varint, wire types 0/1/2/5 и 64-битные значения через BigInt. Ошибки показываются со смещением.",
    span: "sm:col-span-2 lg:row-span-2",
    extra: (
      <div className="mt-4 space-y-2">
        <div className="grid grid-cols-2 gap-1.5 font-mono text-[0.58rem]">
          {[
            ["0", "varint"],
            ["1", "fixed64"],
            ["2", "length"],
            ["5", "fixed32"],
          ].map(([code, label]) => (
            <div
              key={code}
              className="flex items-center gap-2 rounded-md border bg-muted/30 px-2 py-1"
            >
              <span className="text-foreground">{code}</span>
              <span className="text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
        <div className="rounded-md border bg-muted/30 p-3 font-mono text-[0.58rem]">
          <div className="flex items-center justify-between gap-3">
            <span className="text-foreground">0E 00</span>
            <span className="text-destructive">invalid wire type</span>
          </div>
          <div className="mt-1 text-muted-foreground">
            offset 0 · поле не разобрано
          </div>
        </div>
      </div>
    ),
    preview: (
      <div className="space-y-1.5 rounded-lg border bg-muted/30 p-3 font-mono text-[0.62rem] sm:text-[0.68rem]">
        <div className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-muted-foreground">08 96 01</span>
          <span className="truncate">#1 · varint · 150</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-muted-foreground">12 03 61 62 63</span>
          <span className="truncate">#2 · string · &quot;abc&quot;</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="shrink-0 text-muted-foreground">25 00 00 C0 3F</span>
          <span className="truncate">#4 · fixed32 · 1.5</span>
        </div>
      </div>
    ),
  },
  {
    icon: Hash,
    index: "02 / crc",
    title: "CRC и контрольные суммы",
    description:
      "Девять алгоритмов — от CRC-16/Modbus до CRC-32, сумм, XOR и LRC.",
    span: "sm:col-span-2",
    preview: (
      <div className="grid grid-cols-3 gap-2 font-mono text-[0.6rem]">
        {[
          ["Modbus", "C4 0B"],
          ["ARC", "C4 10"],
          ["CRC-32", "FA 69 30 D3"],
        ].map(([label, value]) => (
          <div key={label} className="rounded-md border bg-card px-2 py-1.5">
            <div className="text-[0.55rem] tracking-[0.12em] text-muted-foreground uppercase">
              {label}
            </div>
            <div className="mt-0.5 truncate">{value}</div>
          </div>
        ))}
      </div>
    ),
  },
  {
    icon: Cable,
    index: "03 / modbus",
    title: "Modbus RTU",
    description: "Кадры 0x01–0x06, проверка CRC и кодировщик запросов.",
    span: "",
    preview: (
      <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 font-mono text-[0.6rem]">
        <span className="truncate">01 03 00 00 00 02</span>
        <span className="shrink-0 rounded-full bg-success/10 px-2 py-0.5 text-success">
          CRC OK
        </span>
      </div>
    ),
  },
  {
    icon: Calculator,
    index: "04 / calc",
    title: "Электронные калькуляторы",
    description: "Ом, делитель, светодиод + E24, RC, цветовая маркировка, SMD-коды и схемы ОУ.",
    span: "",
    preview: (
      <div className="flex items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 font-mono text-[0.6rem]">
        <span>5 В / 250 Ом</span>
        <span className="font-medium">20 мА</span>
      </div>
    ),
  },
  {
    icon: FileImage,
    index: "05 / schematic",
    title: "AI-проверка схем",
    description:
      "Загрузите фрагмент схемы: типовые ошибки питания, обвязки ОУ и защиты — с пояснениями и уверенностью.",
    span: "sm:col-span-2 lg:col-span-4",
    href: "/schematic",
    preview: (
      <div className="grid gap-2 font-mono text-[0.6rem] sm:grid-cols-2">
        <div className="flex items-center justify-between gap-2 rounded-md border bg-card px-2 py-1.5">
          <span>схема → PNG/JPG</span>
          <span className="text-muted-foreground">1 изображение</span>
        </div>
        <div className="flex items-center justify-between gap-2 rounded-md border bg-card px-2 py-1.5">
          <span>питание · ОУ · защита</span>
          <span className="text-success">отчёт AI</span>
        </div>
      </div>
    ),
  },
]

export function LandingFeatures() {
  return (
    <section id="features" className="scroll-mt-24 border-t">
      <Reveal className="mx-auto w-full max-w-5xl px-6 py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <div className="font-mono text-[0.65rem] tracking-[0.18em] text-muted-foreground uppercase">
              02 / Инструменты
            </div>
            <h2 className="mt-3 font-mono text-2xl font-medium tracking-[-0.03em] sm:text-3xl">
              Пять инструментов и проверка схем
            </h2>
            <p className="mt-3 text-balance text-muted-foreground">
              Офлайн-расчёты остаются в браузере, а AI-проверка электрических
              схем работает в облаке и открывается после входа.
            </p>
          </div>
          <div className="font-mono text-[0.65rem] text-muted-foreground">
            5 модулей офлайн · проверка схем по входу
          </div>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:auto-rows-[minmax(11rem,auto)] lg:grid-cols-4">
          {FEATURES.map(
            ({
              icon: Icon,
              index,
              title,
              description,
              span,
              href = "/tools",
              extra,
              preview,
            }) => (
              <Link
                key={title}
                href={href}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-xl border bg-card p-5 transition-colors hover:border-foreground/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none motion-reduce:transition-none",
                  span
                )}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[0.6rem] tracking-[0.18em] text-muted-foreground uppercase">
                    {index}
                  </span>
                  <div className="flex size-8 items-center justify-center rounded-md bg-muted text-foreground">
                    <Icon className="size-4" />
                  </div>
                </div>
                <h3 className="mt-4 font-medium">{title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {description}
                </p>
                {extra}
                <div aria-hidden className="mt-auto pt-5">
                  {preview}
                </div>
              </Link>
            )
          )}
        </div>
      </Reveal>
    </section>
  )
}
