# INTEGRATION — вкладка «ОУ»

Журнал решений оркестратора. Контракт — `OPAMP-CONTRACT.md`; изменения контракта
фиксируются здесь.

## 2026-12-12 — старт команды

- База: `main` = `c2d92b4` (PR #22 и #23 смержены).
- Worktree: `opamp-qa`, `opamp-calc`, `opamp-ui` — все на `c2d92b4`.
- Роли: `qa-opamp` (Qwen4), `calc-opamp` (DeepSeek), `front-opamp` (Gemma 4),
  `reviewer-gemini` (Gemini 2.5 Flash Lite).
- QA пишет тесты первой; calc и front стартуют после её красного статуса.

## 2026-12-12 — уточнения контракта (по вопросам QA)

Контракт не расширяем, объём держим прежним:

1. **`vout` не входит в `OpampResult`.** Вектор V6 проверяет только `gain = 10`.
   Выходное напряжение — вне объёма вкладки.
2. **`dcGain` не входит в `OpampResult`.** Для интегратора считаем только
   `cornerFrequency`; практический `K_dc` не показываем.
3. **V14** уточнён: `inverting`, `rIn = 1e12`, `rF = 100e3`, ожидается
   `K = −1e-7` и отсутствие `Infinity`.
4. **V12** (`vOH ≤ vOL`) передаёт полный валидный набор входов — это нормально.

Формулы и остальные векторы не менялись.

## 2026-12-12 — QA (test-first)

- `tests/unit/opamp.test.mjs`: 14 векторов + границы, 6 схем.
- `tests/ui/opamp.py`: UI-сценарий (пишется).
- Красное состояние: `npm run test:unit` → 47 pass, 1 fail,
  `ERR_MODULE_NOT_FOUND` на `lib/opamp.ts`. Это ожидаемо.
- `STATUS-QA.md`: см. handoff.

## Открытые вопросы

- Нет. Следующий шаг — параллельный запуск `calc-opamp` и `front-opamp`.
