"use client"

import type { ReactNode } from "react"
import { Input } from "@/components/ui/input"
import { useStoredState } from "@/hooks/use-persisted"
import { formatSIUnit } from "@/lib/si"
import {
  decodeCapacitorMarking,
  decodeResistorMarking,
  encodeResistorValue,
  parseResistanceInput,
  type SmdCandidate,
} from "@/lib/smd"

function normalizeMarking(raw: string): string {
  return raw
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, "")
    .slice(0, 8)
}

function normalizeLookup(raw: string): string {
  return raw.slice(0, 24)
}

function kindLabel(kind: SmdCandidate["kind"]): string {
  return kind === "resistance" ? "Резистор" : "Конденсатор"
}

function formatValue(candidate: SmdCandidate): string {
  return formatSIUnit(
    candidate.value,
    candidate.kind === "resistance" ? "Ом" : "Ф"
  )
}

function CandidateCard({ candidate }: { candidate: SmdCandidate }) {
  const low = candidate.confidence === "low"
  return (
    <li className="flex flex-col gap-1.5 rounded-lg border bg-background/40 p-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="font-mono text-[0.65rem] text-muted-foreground">
          {kindLabel(candidate.kind)} · {candidate.title}
        </span>
        <span
          className={
            "rounded-md border px-1.5 py-0.5 font-mono text-[0.6rem] " +
            (low
              ? "border-border text-muted-foreground"
              : "border-primary/50 text-foreground")
          }
        >
          {low ? "низкая уверенность" : "высокая уверенность"}
        </span>
      </div>
      <div className="font-mono text-sm text-foreground">
        {formatValue(candidate)}
      </div>
      <div className="flex flex-wrap gap-x-3 gap-y-1 font-mono text-[0.65rem] text-muted-foreground">
        {candidate.tolerance && <span>Допуск: {candidate.tolerance}</span>}
        {candidate.series && <span>Ряд: {candidate.series}</span>}
        {candidate.kind === "resistance" &&
          candidate.nearestE24 !== null && (
            <span>E24: {formatSIUnit(candidate.nearestE24, "Ом")}</span>
          )}
        {candidate.kind === "resistance" &&
          candidate.nearestE96 !== null && (
            <span>E96: {formatSIUnit(candidate.nearestE96, "Ом")}</span>
          )}
      </div>
      {candidate.note && (
        <p className="font-sans text-[0.7rem] text-muted-foreground">
          {candidate.note}
        </p>
      )}
    </li>
  )
}

function Alert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="rounded-md border border-destructive bg-destructive/10 px-3 py-2 font-mono text-xs text-foreground"
    >
      {children}
    </div>
  )
}

function CodeRow({
  label,
  code,
  hint,
}: {
  label: string
  code: string | null
  hint: string
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-border/30 py-1 font-mono text-xs last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right">
        {code ? (
          <span className="text-foreground">{code}</span>
        ) : (
          <span className="text-muted-foreground">{hint}</span>
        )}
      </span>
    </div>
  )
}

/**
 * SMD passive marking decoder embedded into the calculators tab next to the
 * resistor colour-code section. Pure UI over lib/smd.ts — no AI, no network.
 */
export function SmdMarking() {
  const [marking, setMarking] = useStoredState("calc:smd-marking", "01C")
  const [lookup, setLookup] = useStoredState("calc:smd-lookup", "10k")

  const resistor = decodeResistorMarking(marking)
  const capacitor = decodeCapacitorMarking(marking)
  const candidates = [
    ...(resistor.ok ? resistor.candidates : []),
    ...(capacitor.ok ? capacitor.candidates : []),
  ]
  const warnings = [
    ...(resistor.ok ? resistor.warnings : []),
    ...(capacitor.ok ? capacitor.warnings : []),
  ]
  const empty = marking.trim() === ""
  const error = empty
    ? "Введите маркировку: например, 01C, 331, 4R7 или 104."
    : !resistor.ok && !capacitor.ok
      ? resistor.error
      : null

  const ohms = parseResistanceInput(lookup)
  const encoded = ohms !== null ? encodeResistorValue(ohms) : null
  const lookupError =
    lookup.trim() === ""
      ? null
      : ohms === null
        ? "Введите номинал: например, 4.7k, 4k7, 4R7 или 10000."
        : encoded && !encoded.ok
          ? encoded.error
          : null

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="smd-marking"
            className="font-mono text-[0.65rem] text-muted-foreground"
          >
            Маркировка
          </label>
          <Input
            id="smd-marking"
            className="h-8 font-mono text-xs uppercase"
            value={marking}
            onChange={(event) => setMarking(normalizeMarking(event.target.value))}
            placeholder="01C, 30Y, 331, 1201, 4R7, IEE"
            spellCheck={false}
            autoComplete="off"
            aria-describedby="smd-marking-hint"
          />
          <p
            id="smd-marking-hint"
            className="font-sans text-[0.7rem] text-muted-foreground"
          >
            EIA-96: две цифры и буква (01C, 30Y). 3/4-значные: 331, 1201. R/K:
            4R7, 4K7. Повёрнутые: IEE, 0EE. Конденсаторы: 104.
          </p>
        </div>

        {error ? (
          <Alert>{error}</Alert>
        ) : (
          <ul
            aria-live="polite"
            className="flex flex-col gap-2"
            aria-label="Варианты расшифровки"
          >
            {candidates.map((candidate, index) => (
              <CandidateCard
                key={`${candidate.kind}-${candidate.scheme}-${candidate.value}-${index}`}
                candidate={candidate}
              />
            ))}
          </ul>
        )}

        {warnings.length > 0 && (
          <div
            role="status"
            aria-label="Предупреждения"
            className="flex flex-col gap-1 rounded-md border bg-muted/40 px-3 py-2 font-sans text-[0.7rem] text-foreground"
          >
            {warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-border/50 pt-4">
        <h3 className="font-mono text-[0.65rem] tracking-wide text-muted-foreground uppercase">
          Номинал → код
        </h3>
        <div className="flex flex-col gap-1">
          <label
            htmlFor="smd-lookup"
            className="font-mono text-[0.65rem] text-muted-foreground"
          >
            Сопротивление
          </label>
          <Input
            id="smd-lookup"
            className="h-8 font-mono text-xs"
            value={lookup}
            onChange={(event) => setLookup(normalizeLookup(event.target.value))}
            placeholder="например, 4.7k, 4k7, 10000"
            spellCheck={false}
            autoComplete="off"
            aria-describedby="smd-lookup-hint"
          />
          <p
            id="smd-lookup-hint"
            className="font-sans text-[0.7rem] text-muted-foreground"
          >
            Показывает коды EIA-96 / 3-значный / 4-значный, если значение точно
            представимо.
          </p>
        </div>

        {lookupError ? (
          <Alert>{lookupError}</Alert>
        ) : encoded && encoded.ok ? (
          <div className="flex flex-col gap-2">
            <p
              aria-live="polite"
              className="font-mono text-xs text-muted-foreground"
            >
              Введено:{" "}
              <span className="text-foreground">
                {formatSIUnit(encoded.ohms, "Ом")}
              </span>
            </p>
            <div className="flex flex-col">
              <CodeRow
                label="EIA-96"
                code={encoded.eia96}
                hint="не из ряда E96"
              />
              <CodeRow
                label="3-значный"
                code={encoded.digit3}
                hint="не представимо"
              />
              <CodeRow
                label="4-значный"
                code={encoded.digit4}
                hint="не представимо"
              />
              <CodeRow
                label="Ближайший E24"
                code={formatSIUnit(encoded.nearestE24, "Ом")}
                hint="—"
              />
              <CodeRow
                label="Ближайший E96"
                code={formatSIUnit(encoded.nearestE96, "Ом")}
                hint="—"
              />
            </div>
            {encoded.warnings.map((warning) => (
              <p
                key={warning}
                className="font-sans text-[0.7rem] text-muted-foreground"
              >
                {warning}
              </p>
            ))}
          </div>
        ) : (
          <p className="font-sans text-[0.7rem] text-muted-foreground">
            Введите номинал, чтобы подобрать код.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2 border-t border-border/50 pt-4 font-sans text-xs text-muted-foreground">
        <h3 className="font-mono text-[0.65rem] tracking-wide text-muted-foreground uppercase">
          Подсказки
        </h3>
        <p>
          EIA-96: две цифры 01–96 задают значение из ряда E96 (100–976), буква —
          множитель: Z = 0.001, Y = 0.01, X = 0.1, A = 1, B = 10, C = 100, D =
          1000, E = 10 000, F = 100 000. Например, 01C = 10 кОм, ±1 %.
        </p>
        <p>
          3-значный код: первые две цифры × 10 в степени третьей (331 = 330 Ом).
          4-значный: первые три × 10 в степени четвёртой (1201 = 1.20 кОм).
        </p>
        <p>
          Конденсаторы: 104 = 100 нФ. 4-значный код может быть датой или
          партией, а не номиналом — сверяйтесь с datasheet.
        </p>
        <p>
          SOT-23, диоды, транзисторы, микросхемы и предохранители по маркировке
          алгоритмически не декодируются: нужен datasheet или справочник с
          источником.
        </p>
      </div>
    </div>
  )
}
