# OPAMP-CONTRACT — вкладка «ОУ» (v1)

Источник правды для QA, Calc и Front. Изменения — только через оркестратора
с записью в `INTEGRATION.md`. Если контракт мешает, исполнитель останавливается и
пишет в свой `STATUS-*.md`, а не меняет контракт.

Все формулы — инженерная оценка для идеального ОУ, если не сказано иное. В UI
это указано явно.

## 1. Схемы (6 штук)

| id | Схема | Идеальная передача |
| --- | --- | --- |
| `inverting` | Инвертирующий | `K = −Rf/Rin` |
| `non-inverting` | Неинвертирующий | `K = 1 + Rf/Rg` |
| `buffer` | Повторитель | `K = 1` |
| `difference` | Дифференциальный | `Vout = (Rf/Rin)·(V2 − V1)`, при `R1=R3=Rin`, `R2=R4=Rf` |
| `integrator` | Интегратор | `Vout(t) = −(1/(Rin·C))·∫Vin dt`, `fc = 1/(2π·Rin·C)` |
| `schmitt` | Компаратор с гистерезисом | пороги по ПОС, см. §3 |

## 2. Типы

```ts
// lib/opamp.ts
export type OpampCircuitId =
  | "inverting" | "non-inverting" | "buffer"
  | "difference" | "integrator" | "schmitt"

export type OpampInput = {
  circuit: OpampCircuitId
  rIn?: number        // Rin / R1 / Rg, Ом (> 0)
  rF?: number         // Rf / R2, Ом (> 0)
  c?: number          // C интегратора, Ф (> 0)
  vin?: number        // В
  v1?: number; v2?: number   // В, дифференциальный
  vRef?: number       // В, опорное напряжение Шмитта
  vOH?: number; vOL?: number // В, уровни выхода компаратора (vOH > vOL)
  gbw?: number        // Гц (> 0), если задан — считаем полосу
  aOpen?: number      // A на рабочей частоте (> 0), если задан — считаем T и K_real
  tolerance?: number  // относительный допуск резисторов, 0 < t < 1
}

export type OpampResult = {
  gain?: number        // K (для integrator — не задаётся)
  gainDb?: number      // 20·log10|K|
  beta?: number        // β
  loopGain?: number    // T = A·β, если задан aOpen
  realGain?: number    // K·T/(1+T), если задан aOpen
  vout?: number        // В, для difference при заданных v1/v2
  noiseGain?: number   // 1/β
  bandwidth?: number   // Гц = gbw/noiseGain, если задан gbw
  cornerFrequency?: number // Гц, для integrator
  dcGain?: number      // K_dc = −rF/rIn, для практического интегратора
  thresholds?: { vth: number; vtl: number; hysteresis: number } // для schmitt
  cmrrDb?: number      // для difference, если задан tolerance (оценка, см. §4)
  warnings: string[]
}

export type OpampOutcome =
  | { ok: true; result: OpampResult }
  | { ok: false; error: string }   // текст на русском, без NaN

export function calculateOpamp(input: OpampInput): OpampOutcome
```

Правила:

- Функция чистая: без DOM, `window`, сети и `Date`.
- Номинал ≤ 0, NaN или Infinity → `ok: false`, `error` с названием поля.
- Для `schmitt` `vOH ≤ vOL` → `ok: false`.
- Для `difference` и `buffer` `aOpen`, `gbw` необязательны.
- Деление на ноль не допускается: все проверки до вычислений.

## 3. Формулы

### inverting

- `K = −rF / rIn`
- `β = rIn / (rIn + rF)`
- `noiseGain = 1/β = 1 + rF/rIn`

### non-inverting

- `K = 1 + rF / rG` (здесь `rIn` = `rG`)
- `β = rG / (rG + rF)`
- `noiseGain = K`

### buffer

- `K = 1`, `β = 1`, `noiseGain = 1`

### difference

- `K = rF / rIn` при `Vout = K·(v2 − v1)`
- `vout = K·(v2 − v1)`, если заданы `v1` и `v2`
- `β = rIn / (rIn + rF)`
- `noiseGain = 1/β`
- `cmrrDb` (только если задан `tolerance`): `cmrrDb = 20·log10(1 / (4·tolerance))`.
  Это грубая оценка через относительное рассогласование резисторов, а не точная
  спецификация CMRR. Пометка в UI: «оценка».

### integrator

- `fc = 1 / (2π·rIn·c)`
- Практический вариант: `rF` в параллель с `c`, тогда низкочастотное усиление
  `K_dc = −rF / rIn`, частота сопряжения `fc = 1 / (2π·rF·c)`. Если `rF` не задан —
  считаем только идеальный случай, `cornerFrequency = fc` без `K_dc`.
- При заданном `rF` возвращается `dcGain = K_dc = −rF / rIn`; без `rF` поле
  `dcGain` не задаётся.

### schmitt (неинвертирующий компаратор с ПОС)

- `β = rIn / (rIn + rF)` где `rIn` = R1, `rF` = R2
- `vth = vRef + β·(vOH − vRef)`
- `vtl = vRef + β·(vOL − vRef)`
- `hysteresis = vth − vtl = β·(vOH − vOL)`
- `gain` не задаётся (линейная формула K здесь неприменима).

### Общие величины (если заданы `aOpen` и/или `gbw`)

- `T = aOpen·β`
- `realGain = K·T / (1 + T)` (только для `inverting`, `non-inverting`, `buffer`, `difference`)
- `bandwidth = gbw / noiseGain`

## 4. Тест-векторы (QA обязан покрыть все)

Значения округлять до 4 значащих цифр при сравнении.

| # | Вход | Ожидается |
| --- | --- | --- |
| V1 | inverting, rIn=10 кОм, rF=100 кОм | K = −10, β = 0.0909, noiseGain = 11 |
| V2 | inverting, те же + gbw=1 МГц | bandwidth ≈ 90.91 кГц |
| V3 | inverting, rIn=10 кОм, rF=100 кОм, aOpen=1e5 | loopGain ≈ 9091, realGain ≈ −9.999 |
| V4 | non-inverting, rG=1 кОм, rF=9 кОм | K = 10, β = 0.1, noiseGain = 10 |
| V5 | buffer | K = 1, β = 1, noiseGain = 1 |
| V6 | difference, rIn=10 кОм, rF=100 кОм, v1=1, v2=1.5 | K = 10, vout = 5 В |
| V7 | difference, tolerance=0.01 | cmrrDb ≈ 20·log10(25) ≈ 27.96 дБ |
| V8 | integrator, rIn=10 кОм, c=100 нФ | cornerFrequency ≈ 159.2 Гц |
| V9 | schmitt, rIn=10 кОм, rF=90 кОм, vRef=0, vOH=5, vOL=−5 | β = 0.1, vth = 0.5, vtl = −0.5, hysteresis = 1.0 |
| V10 | rIn = 0 | `ok: false`, в `error` есть «rIn» |
| V11 | rF = NaN | `ok: false`, без `NaN` в ответе |
| V12 | schmitt, vOH = −1, vOL = 1 | `ok: false` |
| V13 | difference, tolerance = 1 | `ok: false` (допуск < 1) |
| V14 | inverting, rIn = 1e12, rF = 100e3 | `ok: true`, K = −1e-7, без `Infinity` в результате |

## 5. Интерфейс вкладки (Front)

- Вкладка `opamp` в `tool-hub.tsx`, подпись «ОУ».
- Выбор схемы: 6 кнопок или Select (Base UI), по умолчанию `inverting`.
- Панели: `01 / Схема` (SVG), `02 / Расчёт обратной связи` (поля и результат),
  `03 / Подсказки` (текст про β, предупреждения из `warnings`).
- Ошибка из `calculateOpamp` — `role="alert"`, текст как в `error`.
- Состояние через `useStoredState("opamp", initial)`, `keepMounted`.
- Share-link: только `?tab=opamp`.
- Формулы в UI не дублировать: только вызов `calculateOpamp` и показ результата.

## 6. Границы файлов

| Агент | Может править |
| --- | --- |
| `qa-opamp` | `tests/unit/opamp.test.mjs`, `tests/ui/opamp.py`, `STATUS-QA.md`, `QA-REPORT.md` |
| `calc-opamp` | `lib/opamp.ts`, `OPAMP-SOURCES.md`, `STATUS-CALC.md` |
| `front-opamp` | `components/tabs/opamp-tab.tsx`, `components/opamp-schemas.tsx`, `components/tool-hub.tsx`, `app/tools/page.tsx`, `design-system/pages/tools.md`, `STATUS-FRONT.md` |
| оркестратор | `INTEGRATION.md`, `JUDGE.md`, `README.md`, `MEMORY.md` |

Тесты QA не правит никто, кроме `qa-opamp`. Контракт не правит никто, кроме оркестратора.

## 7. Готово, когда

- `npm run test:unit` и `npm run typecheck` зелёные (calc).
- `npm run lint`, `npm run typecheck`, `npm run build` зелёные (front).
- `python tests/ui/opamp.py` зелёный на 375 px и в обеих темах (qa).
- `python scripts/check_reviewer_permissions.py` → `OK`.
- Жюри (`reviewer-gemini`) вернул `VERDICT: APPROVE` или findings закрыты.
