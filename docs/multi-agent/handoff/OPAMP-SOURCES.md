# OPAMP-SOURCES — источники формул вкладки «ОУ»

Дата: 2026-12-12. Исполнитель: `calc-opamp`.

Нормативный источник формул и объёма — `OPAMP-CONTRACT.md` §1–§4; реализация —
`lib/opamp.ts`. Внешние источники ниже использованы для проверки стандартного
вида формул (идеальный ОУ, отрицательная/положительная обратная связь), а не
для расширения контракта.

## Использованные источники

1. A. S. Sedra, K. C. Smith, *Microelectronic Circuits*, 8th ed.,
   Oxford University Press, 2019, ISBN 978-0-19-085346-4.
   Разделы об идеальном ОУ, инвертирующем/неинвертирующем включении,
   дифференциальном усилителе, интеграторе и компараторе с положительной
   обратной связью.
2. R. Mancini, *Op Amps For Everyone*, Texas Instruments Design Reference,
   2002, литература TI SLOD006B — <https://www.ti.com/lit/pdf/slod006b>.
   Базовые конфигурации ОУ, петлевое усиление, полоса и гистерезис компаратора.
3. HyperPhysics, «Operational Amplifier» —
   <http://hyperphysics.phy-astr.gsu.edu/hbase/Electronic/opamp.html>.
   Идеальный ОУ, инвертирующее и неинвертирующее включение, повторитель.
4. HyperPhysics, «Schmitt Trigger» —
   <http://hyperphysics.phy-astr.gsu.edu/hbase/Electronic/schmitt.html>.
   Пороги неинвертирующего триггера Шмитта через положительную обратную связь.
5. MIT OpenCourseWare, *6.002 Circuits and Electronics*, Spring 2007 —
   <https://ocw.mit.edu/courses/6-002-circuits-and-electronics-spring-2007/>.
   Идеальная модель ОУ и интегратор на ОУ.

## Соответствие формул

| Величина / схема | Формула в контракте | Источник вида формулы |
| --- | --- | --- |
| `inverting`: `K`, `β`, `noiseGain` | `−rF/rIn`, `rIn/(rIn+rF)`, `1/β` | Sedra & Smith; Mancini; HyperPhysics (op-amp) |
| `non-inverting`: `K`, `β`, `noiseGain` | `1+rF/rIn`, `rIn/(rIn+rF)`, `K` | Sedra & Smith; Mancini; HyperPhysics (op-amp) |
| `buffer` | `K=1`, `β=1`, `noiseGain=1` | Sedra & Smith; HyperPhysics (op-amp) |
| `difference`: `K`, `β`, `noiseGain` | `rF/rIn`, `rIn/(rIn+rF)`, `1/β` | Sedra & Smith (difference amplifier); Mancini |
| `integrator`: `cornerFrequency` | `1/(2π·R·C)`; при заданном `rF` — `1/(2π·rF·c)` | Sedra & Smith; MIT 6.002; Mancini |
| `schmitt`: `β`, `vth`, `vtl`, `hysteresis` | `rIn/(rIn+rF)`; `vRef+β(vOH−vRef)`; `vRef+β(vOL−vRef)`; `β(vOH−vOL)` | Sedra & Smith (positive feedback comparator); HyperPhysics (Schmitt trigger) |
| `gainDb` | `20·log10|K|` | стандартное определение децибел (Sedra & Smith) |
| `loopGain`, `realGain` | `T=A·β`; `K·T/(1+T)` | теория отрицательной обратной связи, Sedra & Smith; Mancini |
| `bandwidth` | `GBW/noiseGain` | Mancini; Sedra & Smith (gain-bandwidth product) |
| `cmrrDb` (только `difference`) | `20·log10(1/(4·tolerance))` | грубая оценка по рассогласованию резисторов; контракт §3 задаёт её явно. Обсуждение ограничения CMRR резисторами — Sedra & Smith (difference amplifier), Mancini |

## Примечания

- `cmrrDb` — не точная спецификация CMRR, а оценка контракта §3; в UI
  помечается как «оценка». Формула реализована буквально по контракту.
- Для интегратора при заданном `rF` реализован только практический
  `cornerFrequency = 1/(2π·rF·c)`; `K_dc` и `dcGain` не вычисляются
  (`INTEGRATION.md`, решение №2).
- `vout` не вычисляется и в `OpampResult` не добавлялся
  (`INTEGRATION.md`, решение №1).
- Числовые тест-векторы взяты из `OPAMP-CONTRACT.md` §4, не из внешних
  источников.
