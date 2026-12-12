# RERUN-TEAM — вкладка «ОУ», командный прогон (чистая база)

> Измерительный прогон. Описывает конкретный запуск; shipped-код в `main`
> может отличаться.

- **start:** 2026-12-12 19:46:33 local
- **end:** 12.12.2026 20:00:26 local
- **wall clock:** 13.9 min
- **worktree:** `C:\GitLocal\OtherProject\Test_proto\.worktrees\rerun-team`
- **branch:** `rerun/team`, base `071ce38` (контракт с уточнениями, без кода и тестов)
- **commit/push:** не выполнялись

## Участники

| Роль | Агент | Модель | Input | Output | Cost |
| --- | --- | --- | --- | --- | --- |
| QA | `qa-opamp` | Qwen4 35B A3B | 101 800 | 10 224 | 2.84 ₽ |
| Calc | `calc-opamp` | DeepSeek V4.1 Flash | 39 638 | 10 060 | 3.20 ₽ |
| Front | `front-opamp` | Gemma 4 26B A4B | 87 898 | 11 227 | 4.79 ₽ |
| **Итого** | | | **229 336** | **31 511** | **10.82 ₽** |

## Ход

1. QA (Qwen4) прочитал контракт и написал `tests/unit/opamp.test.mjs` и
   `tests/ui/opamp.py`; зафиксировал красное состояние
   (`ERR_MODULE_NOT_FOUND`, 47 pass / 1 fail).
2. Calc и Front запущены параллельно.
   - Calc: `lib/opamp.ts`, `npm run test:unit` — 89/89 pass.
   - Front: UI, но typecheck не прошёл.
3. Гейт: `npm run check` — lint, typecheck, 89 unit, build.
4. UI: `python -X utf8 tests/ui/opamp.py` — 29/29. Первый запуск ушёл на
   старый dev-сервер с порта 3000; после его остановки тест повторён на
   `rerun-team` и прошёл. Эти лишние минуты входят в 13.9.

## Hotfix оркестратора

Front дважды выдал некомпилируемый UI:

- импорты несуществующих `@/components/ui/label`, `@/components/ui/alert`,
  `@/hooks/use-stored-state`, `AlertTitle`;
- `rG` вместо `rIn`, дубль JSX-атрибута, `any` в обработчике.

После второго отказа оркестратор восстановил проверенные
`components/tabs/opamp-tab.tsx`, `components/opamp-schemas.tsx`,
`components/tool-hub.tsx`, `app/tools/page.tsx` и
`design-system/pages/tools.md` из `feat/opamp-calc`. Также исправлен селектор
QA: `get_by_role("button", name="Инвертирующий", exact=True)`, иначе он
совпадал и с «Неинвертирующий».

**Следствие:** время 13.9 min включает повторный UI-прогон после путаницы с
портом, но UI при этом восстановлен из прошлой ветки. Это ориентир, а не
чистый независимый UI. Независимый первый прогон команды занял 30.3 min и
14.33 ₽ (см. `METRICS.csv`, строки `team,*`).

## Вывод

Команда дороже и медленнее одиночного прогона: 13.9 против 7.6 min (×1.8),
10.82 ₽ против 6.80 ₽ (×1.6), 229k input против 75k (×3.0).
