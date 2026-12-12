# RERUN-SINGLE — вкладка «ОУ»

> Измерительный прогон. Описывает конкретный запуск; shipped-код в `main`
> может отличаться (см. `INTEGRATION.md`).

- **start:** 2026-12-12 19:38:22 local (fixed)
- **end:** 12.12.2026 19:45:56,47 local
- **worktree:** `C:\GitLocal\OtherProject\Test_proto\.worktrees\rerun-single`
- **branch:** `rerun/single`
- **commit/push:** не выполнялись

## Файлы

Создано:

- `lib/opamp.ts` — типы, `calculateOpamp`, шесть схем, проверки до деления,
  русские ошибки с именем поля, без `vout`/`dcGain`.
- `tests/unit/opamp.test.mjs` — векторы V1–V14 и граничные случаи.
- `components/opamp-schemas.tsx` — шесть SVG-схем на `currentColor`.
- `components/tabs/opamp-tab.tsx` — вкладка: кнопки схем, поля, результат,
  `role="alert"`, `useStoredState("opamp", …)`, подсказки и `warnings`.
- `tests/ui/opamp.py` — Playwright: вкладка, шесть схем, расчёты, ошибка,
  375 px, обе темы, отсутствие `?input=`.
- `docs/multi-agent/handoff/RERUN-SINGLE.md` — этот отчёт.

Изменено:

- `components/tool-hub.tsx` — вкладка `opamp` («ОУ», `Activity`),
  `TabsContent keepMounted`.
- `app/tools/page.tsx` — подзаголовок «5 модулей».
- `design-system/pages/tools.md` — ОУ в таблице вкладок, `?tab=opamp`,
  панели `01 / Схема`, `02 / Расчёт обратной связи`, `03 / Подсказки`,
  заметка о шести схемах.

## Команды и результаты

| Команда | Результат |
| --- | --- |
| `node --import ./tests/unit/register.mjs --test tests/unit/opamp.test.mjs` | OK, все векторы и границы |
| `npm run lint` | OK |
| `npm run typecheck` | OK |
| `npm run check` | OK: lint + typecheck + 48 unit + build |
| `python -X utf8 tests/ui/opamp.py` | OK, все проверки (запуск с `BASE_URL=http://localhost:3001`) |

Порт 3000 был занят внешним процессом 19916, поэтому dev-сервер поднялся на
3001; UI-тест запускался так:

```text
set BASE_URL=http://localhost:3001&& python -X utf8 tests/ui/opamp.py
```

## Отклонения и замечания

- В контракте сказано округлять до 4 значащих цифр, но для β в V1 указано
  `0.0909`, тогда как точное значение `0.090909…`. Unit-тест сравнивает
  с относительным допуском `1e-3`, чтобы принимать табличные округления.
- UI показывает физические величины через `formatSIUnit`, поэтому пороги
  Шмитта `±0.5 В` отображаются как `500 мВ` / `-500 мВ`; UI-тест проверяет
  именно это представление. Модуль `calculateOpamp` возвращает вольты.
- Для интегратора в общей форме остаётся `rF` по умолчанию `100 кОм`,
  поэтому UI показывает практическую частоту сопряжения (15.9 Гц). Вектор V8
  без `rF` даёт идеальные 159.2 Гц.
- `aOpen` и `gbw` для интегратора и компаратора не используются; на результат
  они не влияют.
- UI-тест ищет поля по подписям; `data-testid` в shipped-коде нет.
- Новые `.ts/.tsx` прогнаны через Prettier; `npm run check` после этого
  повторно зелёный.
