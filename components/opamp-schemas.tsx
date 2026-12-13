"use client"

import { cn } from "@/lib/utils"

type CircuitId =
  | "inverting"
  | "non-inverting"
  | "buffer"
  | "difference"
  | "integrator"
  | "schmitt"

interface SchemaProps {
  circuitId: CircuitId
  className?: string
}

const CIRCUIT_TITLES: Record<CircuitId, string> = {
  inverting: "Инвертирующий усилитель",
  "non-inverting": "Неинвертирующий усилитель",
  buffer: "Повторитель",
  difference: "Дифференциальный усилитель",
  integrator: "Интегратор",
  schmitt: "Компаратор с гистерезисом",
}

function Ground({ x = 145, y = 118 }: { x?: number; y?: number }) {
  return (
    <g stroke="currentColor" strokeWidth="1.2" fill="none">
      <path d={`M${x} ${y} V${y + 6}`} />
      <path d={`M${x - 7} ${y + 6} H${x + 7}`} />
      <path d={`M${x - 4} ${y + 10} H${x + 4}`} />
      <path d={`M${x - 1.5} ${y + 14} H${x + 1.5}`} />
    </g>
  )
}

function OpampBody({ x = 120, y = 75 }: { x?: number; y?: number }) {
  return (
    <g stroke="currentColor" strokeWidth="1.3" fill="none">
      <path d={`M${x} ${y - 25} L${x + 50} ${y} L${x} ${y + 25} Z`} />
      <text
        x={x + 12}
        y={y + 3}
        className="fill-current font-mono text-[7px]"
        stroke="none"
      >
        OU
      </text>
      <text
        x={x + 5}
        y={y - 8}
        className="fill-current font-mono text-[9px]"
        stroke="none"
      >
        −
      </text>
      <text
        x={x + 5}
        y={y + 14}
        className="fill-current font-mono text-[9px]"
        stroke="none"
      >
        +
      </text>
    </g>
  )
}

function Label({
  x,
  y,
  children,
  anchor = "middle",
  accent = false,
}: {
  x: number
  y: number
  children: string
  anchor?: "start" | "middle" | "end"
  accent?: boolean
}) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={anchor}
      className={cn(
        "fill-current font-mono text-[8px]",
        accent && "text-primary"
      )}
      stroke="none"
    >
      {children}
    </text>
  )
}

function Resistor({
  x,
  y,
  label,
  vertical = false,
}: {
  x: number
  y: number
  label?: string
  vertical?: boolean
}) {
  const w = vertical ? 8 : 18
  const h = vertical ? 18 : 8
  return (
    <g stroke="currentColor" strokeWidth="1.2" fill="none">
      <rect x={x - w / 2} y={y - h / 2} width={w} height={h} rx="1.5" />
      {label ? (
        <text
          x={x + (vertical ? 12 : 0)}
          y={y + (vertical ? 3 : -8)}
          textAnchor={vertical ? "start" : "middle"}
          className="fill-current font-mono text-[8px]"
          stroke="none"
        >
          {label}
        </text>
      ) : null}
    </g>
  )
}

function Capacitor({
  x,
  y,
  label,
  vertical = false,
}: {
  x: number
  y: number
  label?: string
  vertical?: boolean
}) {
  return (
    <g stroke="currentColor" strokeWidth="1.2" fill="none">
      {vertical ? (
        <>
          <path d={`M${x - 8} ${y - 3} H${x + 8}`} />
          <path d={`M${x - 8} ${y + 3} H${x + 8}`} />
        </>
      ) : (
        <>
          <path d={`M${x - 3} ${y - 8} V${y + 8}`} />
          <path d={`M${x + 3} ${y - 8} V${y + 8}`} />
        </>
      )}
      {label ? (
        <text
          x={vertical ? x + 12 : x}
          y={vertical ? y + 3 : y - 10}
          textAnchor={vertical ? "start" : "middle"}
          className="fill-current font-mono text-[8px]"
          stroke="none"
        >
          {label}
        </text>
      ) : null}
    </g>
  )
}

export function OpampSchematic({ circuitId, className }: SchemaProps) {
  return (
    <svg
      viewBox="0 0 260 150"
      role="img"
      aria-label={`Схема: ${CIRCUIT_TITLES[circuitId]}`}
      fill="none"
      className={cn(
        "h-auto w-full max-w-[260px] rounded-lg border bg-muted/20 text-muted-foreground",
        className
      )}
    >
      <title>{`Схема: ${CIRCUIT_TITLES[circuitId]}`}</title>

      {circuitId === "inverting" && (
        <g>
          <path d="M15 75 H30" stroke="currentColor" strokeWidth="1.2" />
          <Label x={15} y={65} anchor="start">
            Vin
          </Label>
          <Resistor x={40} y={75} label="Rin" />
          <path d="M49 75 H120" stroke="currentColor" strokeWidth="1.2" />
          <path d="M120 100 V120" stroke="currentColor" strokeWidth="1.2" />
          <Ground x={120} y={120} />
          <OpampBody />
          <path d="M170 75 H240" stroke="currentColor" strokeWidth="1.2" />
          <Label x={235} y={65} anchor="end">
            Vout
          </Label>
          <path d="M70 75 V30 H205 V65" stroke="currentColor" strokeWidth="1.2" />
          <Resistor x={137} y={30} label="Rf" />
          <path d="M205 65 V75" stroke="currentColor" strokeWidth="1.2" />
        </g>
      )}

      {circuitId === "non-inverting" && (
        <g>
          <path d="M15 95 H120" stroke="currentColor" strokeWidth="1.2" />
          <Label x={15} y={85} anchor="start">
            Vin
          </Label>
          <OpampBody />
          <path d="M170 75 H240" stroke="currentColor" strokeWidth="1.2" />
          <Label x={235} y={65} anchor="end">
            Vout
          </Label>
          <path d="M120 65 H95 V115" stroke="currentColor" strokeWidth="1.2" />
          <Resistor x={95} y={100} label="Rg" vertical />
          <path d="M95 115 H95" stroke="currentColor" strokeWidth="1.2" />
          <Ground x={95} y={115} />
          <path d="M95 65 H70 V30 H205 V65" stroke="currentColor" strokeWidth="1.2" />
          <Resistor x={137} y={30} label="Rf" />
          <path d="M205 65 V75" stroke="currentColor" strokeWidth="1.2" />
        </g>
      )}

      {circuitId === "buffer" && (
        <g>
          <path d="M15 95 H120" stroke="currentColor" strokeWidth="1.2" />
          <Label x={15} y={85} anchor="start">
            Vin
          </Label>
          <OpampBody />
          <path d="M170 75 H240" stroke="currentColor" strokeWidth="1.2" />
          <Label x={235} y={65} anchor="end">
            Vout
          </Label>
          <path d="M170 75 V40 H95 V65 H120" stroke="currentColor" strokeWidth="1.2" />
        </g>
      )}

      {circuitId === "difference" && (
        <g>
          <path d="M15 55 H45" stroke="currentColor" strokeWidth="1.2" />
          <Label x={15} y={45} anchor="start">
            V1
          </Label>
          <Resistor x={55} y={55} label="R1" />
          <path d="M64 55 H120" stroke="currentColor" strokeWidth="1.2" />
          <path d="M15 95 H45" stroke="currentColor" strokeWidth="1.2" />
          <Label x={15} y={112} anchor="start">
            V2
          </Label>
          <Resistor x={55} y={95} label="R2" />
          <path d="M64 95 H120" stroke="currentColor" strokeWidth="1.2" />
          <OpampBody />
          <path d="M170 75 H240" stroke="currentColor" strokeWidth="1.2" />
          <Label x={235} y={65} anchor="end">
            Vout
          </Label>
          <path d="M90 55 V30 H205 V65" stroke="currentColor" strokeWidth="1.2" />
          <Resistor x={145} y={30} label="R3" />
          <path d="M90 95 V120" stroke="currentColor" strokeWidth="1.2" />
          <Resistor x={90} y={108} label="R4" vertical />
          <Ground x={90} y={120} />
          <path d="M205 65 V75" stroke="currentColor" strokeWidth="1.2" />
        </g>
      )}

      {circuitId === "integrator" && (
        <g>
          <path d="M15 75 H30" stroke="currentColor" strokeWidth="1.2" />
          <Label x={15} y={65} anchor="start">
            Vin
          </Label>
          <Resistor x={42} y={75} label="Rin" />
          <path d="M51 75 H120" stroke="currentColor" strokeWidth="1.2" />
          <path d="M120 100 V120" stroke="currentColor" strokeWidth="1.2" />
          <Ground x={120} y={120} />
          <OpampBody />
          <path d="M170 75 H240" stroke="currentColor" strokeWidth="1.2" />
          <Label x={235} y={65} anchor="end">
            Vout
          </Label>
          <path d="M80 75 V30 H205 V65" stroke="currentColor" strokeWidth="1.2" />
          <Capacitor x={140} y={30} label="C" />
          <path d="M205 65 V75" stroke="currentColor" strokeWidth="1.2" />
        </g>
      )}

      {circuitId === "schmitt" && (
        <g>
          <path d="M15 95 H120" stroke="currentColor" strokeWidth="1.2" />
          <Label x={15} y={85} anchor="start">
            Vin
          </Label>
          <OpampBody />
          <path d="M170 75 H240" stroke="currentColor" strokeWidth="1.2" />
          <Label x={235} y={65} anchor="end">
            Vout
          </Label>
          <path d="M120 65 H95 V120" stroke="currentColor" strokeWidth="1.2" />
          <Resistor x={95} y={100} label="R1" vertical />
          <Ground x={95} y={120} />
          <path d="M95 65 H70 V30 H205 V65" stroke="currentColor" strokeWidth="1.2" />
          <Resistor x={137} y={30} label="R2" />
          <path d="M205 65 V75" stroke="currentColor" strokeWidth="1.2" />
        </g>
      )}
    </svg>
  )
}
