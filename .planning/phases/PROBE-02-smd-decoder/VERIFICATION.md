---
phase: PROBE-02-smd-decoder
verified: 2026-12-15
status: passed
---

# VERIFICATION — PROBE-02

| Проверка | Результат |
|---|---|
| `npm run check` (lint, typecheck, unit, build) | green |
| `npm run test:unit` | 110 passed, 0 failed |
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

## Осталось

- PR и AI-ревью/security-проверка (по процессу).
- P3-гигиена (untracked-скрипты, GitLab-зеркало, Dependabot).
