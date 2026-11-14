import type { ReactNode } from "react"

import { BAND_COLORS, type BandColor, type OhmKey } from "@/lib/calc"
import { cn } from "@/lib/utils"

/**
 * Schematic symbols for the calculators. Everything is drawn with
 * `currentColor` so the diagrams inherit semantic tokens; only the physical
 * resistor band colours come from `lib/calc.ts` (they are data, not theme).
 *
 * `highlight` marks the quantities the calculator derives from the user input.
 */
function Frame({
  title,
  children,
  className,
  viewBox = "0 0 220 130",
}: {
  title: string
  children: ReactNode
  className?: string
  viewBox?: string
}) {
  return (
    <svg
      viewBox={viewBox}
      role="img"
      aria-label={title}
      className={cn(
        "h-auto w-full rounded-lg border bg-muted/20 text-muted-foreground",
        className
      )}
    >
      <title>{title}</title>
      {children}
    </svg>
  )
}

function Label({
  x,
  y,
  children,
  anchor = "middle",
  accent = false,
  className = "text-[8px]",
}: {
  x: number | string
  y: number | string
  children: ReactNode
  anchor?: "start" | "middle" | "end"
  accent?: boolean
  className?: string
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      className={cn(
        "fill-current font-mono",
        accent && "font-medium text-primary",
        className
      )}
      stroke="none"
    >
      {children}
    </text>
  )
}

function Ground({ x, y }: { x: number; y: number }) {
  return (
    <g stroke="currentColor" strokeWidth="1.2" fill="none">
      <path d={`M${x - 9} ${y} H${x + 9}`} />
      <path d={`M${x - 6} ${y + 4} H${x + 6}`} />
      <path d={`M${x - 3} ${y + 8} H${x + 3}`} />
    </g>
  )
}

/** Highlighted element: foreground stroke plus the accent colour. */
function wire(accent: boolean) {
  return accent ? "text-primary" : "text-foreground"
}

/** Ohm's law: source U, resistor R, current arrow I, power P. */
export function OhmSchema({
  className,
  highlight = [],
}: {
  className?: string
  highlight?: OhmKey[]
}) {
  const on = (key: OhmKey) => highlight.includes(key)

  return (
    <Frame
      title="Схема: источник напряжения, резистор и ток"
      className={className}
    >
      <g
        stroke="currentColor"
        strokeWidth="1.2"
        fill="none"
        strokeLinecap="round"
      >
        <path d="M34 51 V40 H96" />
        <path d="M126 40 H186 V90 H34 V79" />
        <rect
          x="96"
          y="32"
          width="30"
          height="16"
          rx="1"
          className={wire(on("r"))}
        />
        <circle cx="34" cy="65" r="14" className={wire(on("u"))} />
        <path
          d="M150 40 H168 M164 37 L168 40 L164 43"
          className={wire(on("i"))}
        />
      </g>
      <Label x="34" y="68" accent={on("u")} className="text-[9px]">
        U
      </Label>
      <Label x="111" y="26" accent={on("r")}>
        R
      </Label>
      <Label x="159" y="33" accent={on("i")}>
        I
      </Label>
      <Label x="186" y="104" accent={on("p")}>
        P
      </Label>
    </Frame>
  )
}

/** Voltage divider: Vin at the top, Vout at the middle node. */
export function DividerSchema({
  className,
  highlight = null,
}: {
  className?: string
  highlight?: "vout" | "r2" | null
}) {
  return (
    <Frame title="Схема: делитель напряжения" className={className}>
      <g
        stroke="currentColor"
        strokeWidth="1.2"
        fill="none"
        strokeLinecap="round"
      >
        <path d="M110 18 V34" />
        <path d="M106 24 L110 18 L114 24" />
        <rect
          x="102"
          y="34"
          width="16"
          height="30"
          rx="1"
          className="text-foreground"
        />
        <path d="M110 64 V78" />
        <rect
          x="102"
          y="78"
          width="16"
          height="30"
          rx="1"
          className={highlight === "r2" ? "text-primary" : "text-foreground"}
        />
        <path d="M110 108 V116" />
        <path
          d="M110 71 H166 M160 68 L166 71 L160 74"
          className={wire(highlight === "vout")}
        />
      </g>
      <Ground x={110} y={116} />
      <Label x="110" y="12">
        Vin
      </Label>
      <Label x="88" y="53" anchor="end">
        R1
      </Label>
      <Label x="88" y="97" anchor="end" accent={highlight === "r2"}>
        R2
      </Label>
      <Label x="170" y="66" anchor="start" accent={highlight === "vout"}>
        Vout
      </Label>
    </Frame>
  )
}

/** LED resistor: Vin, series resistor, LED, ground. */
export function LedSchema({
  className,
  highlight = "r",
}: {
  className?: string
  highlight?: "r" | null
}) {
  const on = highlight === "r"

  return (
    <Frame title="Схема: резистор и светодиод" className={className}>
      <g
        stroke="currentColor"
        strokeWidth="1.2"
        fill="none"
        strokeLinecap="round"
      >
        <path d="M28 52 H64" />
        <rect
          x="64"
          y="44"
          width="30"
          height="16"
          rx="1"
          className={wire(on)}
        />
        <path d="M94 52 H124" />
        <path d="M124 42 V62 L140 52 Z" className="text-foreground" />
        <path d="M140 42 V62" className="text-foreground" />
        <path d="M140 52 H178" />
        <path d="M178 52 V96" />
        <path d="M28 52 V96 H178" />
      </g>
      <g
        stroke="currentColor"
        strokeWidth="1"
        fill="none"
        className="text-foreground"
      >
        <path d="M128 36 L134 30" />
        <path d="M130 30 L134 30 L134 34" />
        <path d="M138 36 L144 30" />
        <path d="M140 30 L144 30 L144 34" />
      </g>
      <Ground x={103} y={104} />
      <Label x="28" y="44" anchor="start">
        Vin
      </Label>
      <Label x="79" y="38" accent={on}>
        R
      </Label>
      <Label x="132" y="22">
        LED
      </Label>
      <Label x="184" y="50" anchor="start">
        Vf
      </Label>
    </Frame>
  )
}

/** RC low-pass: series R, shunt C, output at the node. */
export function RcSchema({
  className,
  highlight = "fc",
}: {
  className?: string
  highlight?: "fc" | "c" | "r" | null
}) {
  return (
    <Frame title="Схема: RC-фильтр нижних частот" className={className}>
      <g
        stroke="currentColor"
        strokeWidth="1.2"
        fill="none"
        strokeLinecap="round"
      >
        <path d="M28 46 H62" />
        <rect
          x="62"
          y="38"
          width="30"
          height="16"
          rx="1"
          className={wire(highlight === "r")}
        />
        <path d="M92 46 H180" />
        <path d="M110 46 V62" />
        <path
          d="M98 62 H122 M98 68 H122"
          className={highlight === "c" ? "text-primary" : "text-foreground"}
        />
        <path d="M110 68 V96" />
        <path d="M28 46 V96 H110" />
        <path
          d="M172 43 L180 46 L172 49"
          className={wire(highlight === "fc")}
        />
      </g>
      <Ground x={110} y={104} />
      <Label x="28" y="38" anchor="start">
        Vin
      </Label>
      <Label x="77" y="32" accent={highlight === "r"}>
        R
      </Label>
      <Label x="128" y="60" anchor="start" accent={highlight === "c"}>
        C
      </Label>
      <Label x="184" y="50" anchor="start" accent={highlight === "fc"}>
        Vout
      </Label>
    </Frame>
  )
}

/** Physical resistor with the selected colour bands (data, not tokens). */
export function ResistorBandsSchema({
  bands,
  className,
}: {
  bands: BandColor[]
  className?: string
}) {
  const bodyX = 58
  const bodyW = 104
  const step = bodyW / (bands.length + 1)

  return (
    <Frame
      title="Цветовая маркировка резистора"
      className={className}
      viewBox="0 0 220 96"
    >
      <g
        stroke="currentColor"
        strokeWidth="1.2"
        fill="none"
        strokeLinecap="round"
      >
        <path d="M24 48 H58" />
        <path d="M162 48 H196" />
        <rect
          x={bodyX}
          y={32}
          width={bodyW}
          height={32}
          rx={12}
          className="fill-muted-foreground/10"
        />
      </g>
      {bands.map((colour, index) => (
        <rect
          key={index}
          x={bodyX + step * (index + 1) - 4}
          y={32}
          width={8}
          height={32}
          fill={BAND_COLORS[colour].hex}
          stroke="currentColor"
          strokeWidth="0.8"
        />
      ))}
      <Label x={110} y={20}>
        R
      </Label>
      <Label x={110} y={84} className="text-[7.5px]">
        {bands.length} {bands.length === 4 ? "полосы" : "полос"}
      </Label>
    </Frame>
  )
}
