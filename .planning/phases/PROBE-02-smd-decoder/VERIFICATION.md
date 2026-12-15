---
phase: PROBE-02-smd-decoder
verified: 2026-12-15
status: passed
---

# VERIFICATION — PROBE-02

| Проверка | Результат |
|---|---|
| `npm run check` (lint, typecheck, unit, build) | green |
| `npm run test:unit` | 117 passed, 0 failed |
| `python -X utf8 tests/ui/smd.py` (dev-сервер) | exit 0, все проверки OK |
| `python -X utf8 tests/ui/a11y.py` | 0 violations (light/dark, публичные страницы) |
| Контракт `docs/smd-marking/CONTRACT.md` | все векторы покрыты unit-тестами |
| README | только реализованное; отдельной вкладки не заявлено |

## Наблюдения

- Axe в `a11y.py` не загружался с CDN; добавлен fallback на локальный
  `node_modules/axe-core/axe.min.js`.
- В светлой теме на `/library` найдены 2 старых нарушения контраста в
  error-баннерах; заменён текст на `text-foreground` при сохранении
  destructive-рамки/фона.
- Тёмная тема: `text-primary` на карточке не проходил контраст; значения
  переведены на `text-foreground`.

## Правки по AI-ревью (PR #31)

- Поворот для EIA-96 с буквами-глифами (`13E` → +330 Ом low confidence).
- Коллизии с SOT-23: `01B` и `R4` получают предупреждение, `R4` — low confidence.
- Запятые в обратном поиске: `10,000` → 10 кОм, `4,7k` → 4.7 кОм; мусор и
  кириллица отклоняются с ошибкой, а не вырезаются молча.
- `a11y.py` fail-closed без axe; `axe-core` добавлен в devDependencies.
- UI-тест скоупится на секцию SMD, проверяет не-дефолтный persist, предупреждение
  о дате/партии в `role=status`, отсутствие внешних запросов.
- SMD smoke добавлен в offline e2e (`tests/e2e/test_golden.py`).
- Документы синхронизированы: 117 unit, статус PROBE-02.

## Осталось

- Повторный push и AI-ревью/security-проверка после правок.
- P3-гигиена (untracked-скрипты, GitLab-зеркало, Dependabot).
