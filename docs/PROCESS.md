# Как велась разработка: агенты, GSD и контроль

Этот документ — обзор процесса. Детали лежат в профильных файлах:
`.planning/`, `docs/multi-agent/`, `docs/reviews/`.

## Окружение и правила

- `AGENTS.md` — правила проекта, команды, дизайн-система, известные ограничения.
- `MEMORY.md` — решения, проверенные факты, открытые вопросы.
- `opencode.json` — модели, провайдер polza.ai, read-only MCP `supabase`.
- `.opencode/agents/*` — агенты-ревьюеры и специалисты; права deny-first.
- `.opencode/plugins/probe-guard/index.ts` — hook `permission.evaluate`:
  запрещает агенту читать/редактировать `.env` и упоминать секретные
  env-файлы в shell-командах (`.env.example` разрешён).
- `scripts/check_reviewer_permissions.py` — гард прав ревьюеров в CI.
- Секреты — только в GitHub Secrets и локальных `.env` (вне git и контекста
  агентов). Модели и лимиты описаны в `docs/multi-agent/PLAN.md`.

### Handoff-пакет

| Артефакт | Файл |
|---|---|
| PRD | [PRD.md](PRD.md) |
| User Stories + Acceptance Criteria | [USER-STORIES.md](USER-STORIES.md) |
| Дизайн-система (`design.md`-контур) | [DESIGN.md](../DESIGN.md), `design-system/MASTER.md` |
| Требования и чек-лист приёмки | [TZ.md](../TZ.md) |
| План AI-проверки схем | [schematic-check/PLAN.md](schematic-check/PLAN.md) |
| Контракт SMD-декодера | [smd-marking/CONTRACT.md](smd-marking/CONTRACT.md) |

## GSD-цикл

Артефакты первого milestone — `.planning/`:

| Файл | Назначение |
|---|---|
| `PROJECT.md` | продукт, ограничения, ключевые решения |
| `REQUIREMENTS.md` | требования и прослеживаемость |
| `ROADMAP.md` | фазы и критерии успеха |
| `STATE.md` | текущее состояние |
| `phases/PROBE-01-production-ready/*` | PLAN, SUMMARY, UAT, SECURITY, VERIFICATION |

Цикл: Discuss → Plan → Execute → Verify → Ship. Первый milestone закрыт:
7/7 must-haves, production задеплоен и проверен smoke-тестом.

Новый milestone `PROBE-02` (SMD passive decoder) ведётся тем же циклом:
исследование → контракт → красные тесты → реализация → верификация → PR.

**AI-проверка схем (PR #32) велась по `docs/schematic-check/PLAN.md`, а не
отдельной GSD-фазой.** Этот документ заменяет фазу: решения и границы
зафиксированы 2026-12-15 (обновлён 2026-12-16), реализация шла по его
разделам «Модель и контроль токенов», «Поток», «API и ошибки», «Evals и
тесты»; приёмка — CI (node, python, e2e, security), независимое AI-ревью
PR #32 и production smoke после деплоя. Отдельная фаза
`.planning/phases/PROBE-03-*` не создавалась.

## Независимое AI-ревью и security

- `.github/workflows/review.yml`: QA (Claude Haiku 5.5) и code review
  (GLM-5.3 Flash), read-only, работают в `/tmp/review` только с `pr.diff` и
  `stat.txt`, конфиг из PR не загружают.
- История восьми проходов и закрытых находок — [reviews/REVIEW-01.md](reviews/REVIEW-01.md).
- Security-аудит — [security-audit.md](security-audit.md); сканеры в CI:
  gitleaks, pip-audit, npm audit, semgrep.
- Ревью и security — advisory для владельца; обязательный merge-гейт — `ci-gate`.

## Мульти-агентная задача: вкладка «ОУ»

Вкладка **«ОУ»** на `/tools` сделана командой агентов с изоляцией в git
worktree, handoff-контрактом, тестами до кода и замером «один агент vs
команда». План и решения — `docs/multi-agent/PLAN.md`, состав команды —
`docs/multi-agent/TEAM.md`, артефакты — `docs/multi-agent/handoff/`.

### Схема команды

```text
оркестратор (сессия) ── контракт, worktrees, merge, судейство
        │
        ├── qa-opamp   ── красные тесты до кода
        │        │
        │        ├── calc-opamp ── lib/opamp.ts
        │        └── front-opamp ── вкладка, SVG
        │
        └── жюри (read-only) ── Gemini 2.5 Flash Lite
```

| Роль | Агент | Модель | Пишет |
|---|---|---|---|
| Оркестратор | сессия | DeepSeek V4.1 Flash | контракт, handoff, README, merge |
| QA | `qa-opamp` | Qwen4 35B A3B | `tests/unit/opamp.test.mjs`, `tests/ui/opamp.py` |
| Расчёт | `calc-opamp` | DeepSeek V4.1 Flash | `lib/opamp.ts` |
| UI | `front-opamp` | Gemma 4 26B A4B | `components/tabs/opamp-tab.tsx`, `components/opamp-schemas.tsx` |
| Жюри | `reviewer-gemini` | Gemini 2.5 Flash Lite | только вердикт по `pr.diff` |

Права — deny-first. Dev-агенты не могут пушить, читать `.env`, менять
`.github/`, `.opencode/` и чужие файлы. Гард
`scripts/check_reviewer_permissions.py` проверяет это в CI (PR #23).

### Worktrees

```bash
git worktree add -b feat/opamp-qa   ../.worktrees/opamp-qa   <BASE>
git worktree add -b feat/opamp-calc ../.worktrees/opamp-calc <BASE>
git worktree add -b feat/opamp-ui   ../.worktrees/opamp-ui   <BASE>
```

Контракт закоммичен в `main` до создания копий, иначе worktree уходит от
`origin/HEAD`. В каждой копии — свой `npm ci`; база проверяется через
`git rev-parse HEAD`.

### Handoff

| Артефакт | Кто | Что передаёт |
|---|---|---|
| `OPAMP-CONTRACT.md` | оркестратор | типы, формулы, 14 векторов, границы файлов |
| `OPAMP-SOURCES.md` | calc | источники формул |
| `STATUS-QA.md` | qa | тесты, красный результат, вопросы |
| `STATUS-CALC.md` | calc | файлы, тесты, отклонения |
| `STATUS-FRONT.md` | front/оркестратор | UI, лимит вывода агента |
| `INTEGRATION.md` | оркестратор | merge, гейт, решения |
| `REVIEW-GEMINI.md` | оркестратор | невалидный локальный вердикт |
| `METRICS.csv` | оркестратор | время, токены, стоимость |

### Гейт

- `npm run check` — lint, typecheck, 124 unit, build.
- `npm run test:unit:coverage` — 95.56 % строк / 86.04 % ветвей.
- `python -m pytest backend -q` — 200 passed.
- локально: `python -X utf8 tests/ui/opamp.py` — 44/44: 6 схем, ошибка
  `Rin=0`, 375 px, обе темы, чистая консоль. Нужен dev-сервер; в CI этот
  Playwright-сценарий не входит.
- CI `review.yml` (GLM-5.3 Flash + Haiku 5.5) — review модуля 6; решение
  принимает владелец, `ci-gate` — обязательный merge-гейт.

### Фоновый workflow

Cron `opamp-nightly-audit` (`aut_26af38b16001LhLTIrormx6EfS`), 03:07 MSK:
`qa-opamp` проверяет `STOP` и запускает `npm run check`, ничего не коммитит.
Лимиты: 20 шагов, 30 минут, 40k токенов. Спецификация — `AUTOMATION.md`.

### Замер

Одна и та же задача: 6 схем, один контракт, одинаковый гейт.

#### Чистый перезапуск

Обе стороны стартовали с коммита `071ce38`: контракт с уточнениями, без
реализации и без тестов.

| Прогон | Время | Input | Output | Стоимость | Тесты |
|---|---|---|---|---|---|
| **Один агент** | **7.6 мин** | **75 425** | **26 360** | **6.80 ₽** | UI ok |
| **Команда** (QA + calc + front) | **13.9 мин** | **229 336** | **31 511** | **10.82 ₽** | 89 unit + 29 UI |

Время команды включает повторный UI-прогон после путаницы с портом. При этом
`front-opamp` дважды выдал некомпилируемый UI, и вкладка была восстановлена
из прошлой ветки: независимый UI занял бы больше времени.

Разница: **×1.8 по времени**, **×1.6 по стоимости**, **×3.0 по input-токенам**.

#### Первый, полностью независимый прогон

| Прогон | Время | Input | Output | Стоимость | Тесты |
|---|---|---|---|---|---|
| **Один агент** | **17.5 мин** | **70 981** | **33 936** | **7.02 ₽** | 50 unit + 42 UI |
| **Команда** | **30.3 мин** | **437 991** | **130 641** | **14.33 ₽** | 23 unit + 40 UI |
| + локальное жюри Gemini | — | 98 375 | 37 470 | +3.12 ₽ | вердикт невалиден |
| Оркестратор всей сессии (справочно) | 171.6 мин | 36 797 578 | 119 461 | 2 285 ₽ | — |

Разница: **×1.7 по времени**, **×2.0 по стоимости** (с жюри — ×2.5),
**×6.2 по input-токенам**.

Вывод: в обоих прогонах **один агент быстрее и дешевле**. Команда дала
независимые тесты и CI-ревью, но не ускорила работу: контракт, handoff и
координация съели больше, чем сэкономил параллелизм. Один агент выгоднее на
небольшой фиче в один вечер; команда окупается на независимых подзадачах
большего объёма.

Оркестратор в таблице вынесен отдельно: его сессия включает всё ДЗ —
планирование, PR, CI и переписку, поэтому её нельзя честно делить на эту
задачу.

### Ограничения замера

- Baseline тоже использовал готовый контракт, то есть сравнивается
  исполнение, а не проектирование.
- Модели разные: baseline — DeepSeek, команда — Qwen4/DeepSeek/Gemma.
- Фактический оркестратор — DeepSeek V4.1 Flash (модель сессии); Haiku был в
  плане, но сессия не переключена.
- `front-opamp` упёрся в лимит вывода, UI доделал оркестратор
  (`STATUS-FRONT.md`).
- Локальное жюри Gemini не дало валидного `VERDICT`; приёмка — CI review.

## Показательные кейсы «проблема → решение»

### 1. Review-workflow исполнял конфиг из PR с ключом провайдера

- **Проблема:** первый проход AI-ревью нашёл blocker — workflow запускал
  `opencode.json` и агента из проверяемого PR с `POLZA_API_KEY` в окружении;
  PR мог подменить конфиг и получить ключ или выполнить свой код.
- **Решение:** ревьюеры работают в `/tmp/review` с доверенным конфигом из
  workflow; из PR доступны только `pr.diff` и `stat.txt`; права агентов
  deny-first, CLI ставится из доверенного каталога, а
  `scripts/check_reviewer_permissions.py` проверяет это в CI.
- **Итог:** blocker закрыт, гард покрыт 46 тестами и усилен trusted-запуском
  из `main` (PR #17–#20). Источник: [reviews/REVIEW-01.md](reviews/REVIEW-01.md).

### 2. E2E-тесты были зелёными при сломанной функциональности

- **Проблема:** второй проход ревью выявил, что share-link тест читал
  `page.url`, а не скопированную ссылку; live e2e выходил с кодом 0 без
  credentials; тест формы проверял только `503`.
- **Решение:** share-link проверяет `navigator.clipboard` и разбирает
  `tab`/`input`; `E2E_REQUIRED=1` валит прогон без окружения; форма
  проверяет `success:false` при HTTP 200 и `route.abort("timedout")` с
  сохранением текста; `smoke_prod.py` считает transport error и неожиданный
  статус провалом.
- **Итог:** тесты стали проверять поведение, а не факт запуска (PR #16–#17,
  `tests/e2e/test_golden.py`).

### 3. Гонка квот AI-проверки схем (TOCTOU)

- **Проблема:** первый проход ревью PR #32 показал, что проверка остатка
  квоты и резервирование строки журнала были раздельными операциями: два
  параллельных запроса могли превысить лимит 3/день, rate-limit или общий
  бюджет; запись журнала шла с publishable-ключом.
- **Решение:** миграция `0006` ввела атомарные RPC
  `reserve_schematic_check` / `finalize_schematic_check` с
  `pg_advisory_xact_lock` на пользователя и глобально; authenticated оставлен
  только `SELECT` своих строк, запись — только `service_role`; при
  неожиданном исключении резерв закрывается статусом `unavailable`.
- **Итог:** гонка закрыта, добавлены тесты квот, rate-limit, бюджетов и
  финализации резерва (PR #32, коммит `571b043`).

## Исследование проблем

[research/PROBLEM-RESEARCH.md](research/PROBLEM-RESEARCH.md) — реальные
проблемы 2020–2026, источники и решение о следующей фиче (EIA-96 / passive
SMD decoder).
