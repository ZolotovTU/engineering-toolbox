// Op-amp feedback calculators: inverting, non-inverting, buffer, difference,
// integrator and Schmitt trigger. Pure functions — no UI, no side effects.
// Formulas follow docs/multi-agent/handoff/OPAMP-CONTRACT.md.

export type OpampCircuitId =
  | "inverting"
  | "non-inverting"
  | "buffer"
  | "difference"
  | "integrator"
  | "schmitt"

export type OpampInput = {
  circuit: OpampCircuitId
  rIn?: number // Rin / R1 / Rg, Ohm (> 0)
  rF?: number // Rf / R2, Ohm (> 0)
  c?: number // integrator C, F (> 0)
  vin?: number // V
  v1?: number
  v2?: number // V, differential
  vRef?: number // V, Schmitt reference
  vOH?: number
  vOL?: number // V, comparator output levels (vOH > vOL)
  gbw?: number // Hz (> 0), gain-bandwidth product
  aOpen?: number // open-loop gain at the operating point (> 0)
  tolerance?: number // relative resistor tolerance, 0 < t < 1
}

export type OpampResult = {
  gain?: number
  gainDb?: number
  beta?: number
  loopGain?: number
  realGain?: number
  vout?: number
  noiseGain?: number
  bandwidth?: number
  cornerFrequency?: number
  dcGain?: number
  thresholds?: { vth: number; vtl: number; hysteresis: number }
  cmrrDb?: number
  warnings: string[]
}

export type OpampOutcome =
  | { ok: true; result: OpampResult }
  | { ok: false; error: string }

const CIRCUIT_IDS: readonly OpampCircuitId[] = [
  "inverting",
  "non-inverting",
  "buffer",
  "difference",
  "integrator",
  "schmitt",
]

const error = (message: string): OpampOutcome => ({ ok: false, error: message })

// Positive nominal fields: resistance, capacitance, gain-bandwidth product and
// open-loop gain. Zero, negative, NaN and Infinity are rejected before any
// division happens.
function validateNominals(input: OpampInput): OpampOutcome | null {
  const nominals: Array<[string, number | undefined]> = [
    ["rIn", input.rIn],
    ["rF", input.rF],
    ["c", input.c],
    ["gbw", input.gbw],
    ["aOpen", input.aOpen],
  ]

  for (const [name, value] of nominals) {
    if (value === undefined) continue
    if (!Number.isFinite(value) || value <= 0) {
      return error(`Поле ${name} должно быть конечным числом больше нуля`)
    }
  }

  return null
}

// Voltage fields may be negative or zero, but they must still be finite so no
// NaN/Infinity can leak into the result.
function validateVoltages(input: OpampInput): OpampOutcome | null {
  const voltages: Array<[string, number | undefined]> = [
    ["vin", input.vin],
    ["v1", input.v1],
    ["v2", input.v2],
    ["vRef", input.vRef],
    ["vOH", input.vOH],
    ["vOL", input.vOL],
  ]

  for (const [name, value] of voltages) {
    if (value === undefined) continue
    if (!Number.isFinite(value)) {
      return error(`Поле ${name} должно быть конечным числом`)
    }
  }

  return null
}

function validateTolerance(input: OpampInput): OpampOutcome | null {
  if (input.tolerance === undefined) return null
  if (
    !Number.isFinite(input.tolerance) ||
    input.tolerance <= 0 ||
    input.tolerance >= 1
  ) {
    return error("Поле tolerance должно быть конечным числом в диапазоне (0, 1)")
  }
  return null
}

// Required inputs per circuit. No formula is evaluated with a missing value.
function validateRequired(input: OpampInput): OpampOutcome | null {
  switch (input.circuit) {
    case "inverting":
    case "non-inverting":
    case "difference":
      if (input.rIn === undefined) {
        return error("Укажите rIn: для этой схемы сопротивление обязательно")
      }
      if (input.rF === undefined) {
        return error("Укажите rF: для этой схемы сопротивление обязательно")
      }
      break
    case "integrator":
      if (input.rIn === undefined) {
        return error("Укажите rIn: для интегратора сопротивление обязательно")
      }
      if (input.c === undefined) {
        return error("Укажите c: для интегратора ёмкость обязательна")
      }
      break
    case "schmitt":
      if (input.rIn === undefined) {
        return error("Укажите rIn: для компаратора R1 обязателен")
      }
      if (input.rF === undefined) {
        return error("Укажите rF: для компаратора R2 обязателен")
      }
      if (input.vOH === undefined) {
        return error("Укажите vOH: уровень высокого выхода компаратора")
      }
      if (input.vOL === undefined) {
        return error("Укажите vOL: уровень низкого выхода компаратора")
      }
      break
    case "buffer":
      break
  }

  return null
}

// Contract §2: never return NaN or Infinity, including from overflowing
// intermediate arithmetic on finite inputs.
function findNonFinite(value: unknown): boolean {
  const stack: unknown[] = [value]
  while (stack.length > 0) {
    const current = stack.pop()
    if (typeof current === "number") {
      if (!Number.isFinite(current)) return true
    } else if (current !== null && typeof current === "object") {
      stack.push(...Object.values(current))
    }
  }
  return false
}

/**
 * Calculates the feedback network of one of six op-amp circuits.
 * Pure: no DOM, no window, no network, no Date.
 */
export function calculateOpamp(input: OpampInput): OpampOutcome {
  if (!CIRCUIT_IDS.includes(input.circuit)) {
    return error("Неизвестная схема: выберите одну из шести поддерживаемых")
  }

  const nominalError = validateNominals(input)
  if (nominalError) return nominalError

  const voltageError = validateVoltages(input)
  if (voltageError) return voltageError

  const toleranceError = validateTolerance(input)
  if (toleranceError) return toleranceError

  const requiredError = validateRequired(input)
  if (requiredError) return requiredError

  if (input.circuit === "schmitt") {
    if (!((input.vOH as number) > (input.vOL as number))) {
      return error(
        "Для компаратора уровень vOH должен быть больше уровня vOL"
      )
    }
  }

  const warnings: string[] = []
  const result: OpampResult = { warnings }

  switch (input.circuit) {
    case "inverting": {
      const rIn = input.rIn as number
      const rF = input.rF as number
      const gain = -rF / rIn
      const beta = rIn / (rIn + rF)

      result.gain = gain
      result.gainDb = 20 * Math.log10(Math.abs(gain))
      result.beta = beta
      result.noiseGain = 1 / beta
      break
    }

    case "non-inverting": {
      const rIn = input.rIn as number
      const rF = input.rF as number
      const gain = 1 + rF / rIn
      const beta = rIn / (rIn + rF)

      result.gain = gain
      result.gainDb = 20 * Math.log10(Math.abs(gain))
      result.beta = beta
      result.noiseGain = gain
      break
    }

    case "buffer": {
      result.gain = 1
      result.gainDb = 0
      result.beta = 1
      result.noiseGain = 1
      break
    }

    case "difference": {
      const rIn = input.rIn as number
      const rF = input.rF as number
      const gain = rF / rIn
      const beta = rIn / (rIn + rF)

      result.gain = gain
      result.gainDb = 20 * Math.log10(Math.abs(gain))
      result.beta = beta
      result.noiseGain = 1 / beta

      if (input.v1 !== undefined && input.v2 !== undefined) {
        result.vout = gain * (input.v2 - input.v1)
      }
      if (input.tolerance !== undefined) {
        const cmrrDb = 20 * Math.log10(1 / (4 * input.tolerance))
        result.cmrrDb = cmrrDb
        warnings.push("cmrrDb — грубая оценка по допуску резисторов")
        if (cmrrDb <= 0) {
          warnings.push("CMRR ≤ 0 дБ: проверьте допуск резисторов")
        }
      }
      break
    }

    case "integrator": {
      const rIn = input.rIn as number
      const c = input.c as number
      const rF = input.rF

      result.cornerFrequency =
        rF !== undefined
          ? 1 / (2 * Math.PI * rF * c)
          : 1 / (2 * Math.PI * rIn * c)

      if (rF !== undefined) {
        result.dcGain = -rF / rIn
        warnings.push(
          "Практический интегратор: частота сопряжения рассчитана по Rf·C"
        )
      }
      break
    }

    case "schmitt": {
      const rIn = input.rIn as number
      const rF = input.rF as number
      const vRef = input.vRef ?? 0
      const vOH = input.vOH as number
      const vOL = input.vOL as number
      const beta = rIn / (rIn + rF)
      const vth = vRef + beta * (vOH - vRef)
      const vtl = vRef + beta * (vOL - vRef)

      result.beta = beta
      result.thresholds = { vth, vtl, hysteresis: vth - vtl }
      break
    }
  }

  // Contract §3 common quantities. gain is undefined for integrator and
  // Schmitt, so realGain is only derived where a linear gain exists.
  if (input.aOpen !== undefined && result.beta !== undefined) {
    const loopGain = input.aOpen * result.beta
    result.loopGain = loopGain
    if (result.gain !== undefined) {
      result.realGain = (result.gain * loopGain) / (1 + loopGain)
    }
  }

  if (input.gbw !== undefined && result.noiseGain !== undefined) {
    result.bandwidth = input.gbw / result.noiseGain
  }

  if (findNonFinite(result)) {
    return error("Результат расчёта выходит за пределы представимых чисел")
  }

  return { ok: true, result }
}
