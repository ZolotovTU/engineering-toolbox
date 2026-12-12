# План: мульти-агентная разработка + вкладка «Операционные усилители»

Статус: решения приняты (2026-12-12), план готов к запуску P0.
Источники: вебинары `docs_course/multiagent` (оркестрация, фоновые агенты,
безопасность), `docs_course/QA` (модуль 6), `TZ.md`, `PLAN.md`, `AGENTS.md`,
`design-system/pages/tools.md`, `docs/reviews/REVIEW-01.md`.

## 0. Принятые решения

| Вопрос | Решение |
| --- | --- |
| Объём вкладки | **6 схем**: инвертирующий, неинвертирующий, повторитель, дифференциальный, интегратор, компаратор Шмитта |
| Baseline | **Полный дубль задачи** одним агентом (честный замер) |
| Фоновый workflow | **Ночной read-only аудит** (cron 03:07, Europe/Moscow) |
| Модели | Оркестратор — **Claude Haiku 5.5**; жюри — только **Gemini 2.5 Flash Lite**; QA и Front — **Qwen4 35B A3B**; Calc — **DeepSeek V4.1 Flash** |

Замечание по ценам (RUB за 1M токенов input/output, из каталога polza.ai):
Haiku 5.5 — 12.3 / 61.6; DeepSeek V4.1 Flash 1017 — 9.7 / 12.1;
GLM-5.3 Flash — 4.3 / 9.5; Qwen4 35B A3B — 2.9 / 17.4. Оркестратор на Haiku —
самая дорогая роль по output, поэтому его бюджет и число вызовов ограничиваем.

Идентификаторы для `opencode.json` (провайдер `polza`):

| Ключ в конфиге | modelID | Статус |
| --- | --- | --- |
| `claude-haiku-5.5` | `anthropic/claude-haiku-5.5` | есть |
| `glm-5.3-flash` | `z-ai/glm-5.3-flash` | есть |
| `deepseek-v4.1-flash-1017` | `deepseek/deepseek-v4.1-flash-1017` | **проверить modelID** (сейчас в конфиге без префикса `deepseek/`) |
| `qwen4-35b-a3b` | `qwen/qwen4-35b-a3b` | **добавить** |

## 1. Цель ДЗ и результат

Собрать мини dev-team, выполнить две реальные задачи параллельно в изолированных
worktree, передать контекст через handoff-артефакты, прогнать результат через
QA/review модуля 6, настроить один фоновый workflow и замерить «один агент vs
команда».

Продуктовая задача: вкладка **«ОУ»** на `/tools` — 6 частых схем на
операционных усилителях со схемой, описанием, формулами и расчётом цепи обратной
связи.

| Требование ДЗ | Артефакт |
| --- | --- |
| Оркестратор + ≥2 специалиста, правила и контекст | `.opencode/agents/*.md`, `docs/multi-agent/TEAM.md` |
| Изолированные рабочие пространства | `git worktree list`, раздел README |
| 2 задачи параллельно, handoff | `docs/multi-agent/handoff/*` |
| QA/review из модуля 6 | `QA-REPORT.md`, `REVIEW-*.md`, зелёный гейт |
| 1 фоновый workflow | `AUTOMATION.md` + `automation.list` |
| Время и токены «один vs команда» | `METRICS.csv` + таблица в README |
| README: схема команды, handoff, замеры | раздел `## Мульти-агентная разработка` |

## 2. Когда команда вообще нужна

Три вопроса из вебинара, ответы фиксируем до старта:

1. **Делится ли задача без общих решений?** Да: UI и расчётное ядро — разные
   файлы, общий только контракт.
2. **Чем проверяем каждую ветку?** Красные тесты QA до кода, затем
   `npm run check`, Playwright, axe, review по diff.
3. **Окупается ли ×N токенов?** Считаем в замере. Если нет — в README
   фиксируем, что для такой задачи хватает одного агента.

## 3. Продуктовая задача: вкладка «ОУ»

### 3.1 Каталог схем (6 штук)

| id | Схема | Идеальная передача | Цепь обратной связи |
| --- | --- | --- | --- |
| `inverting` | Инвертирующий усилитель | `K = −Rf/Rin` | ООС, `β = Rin/(Rin+Rf)` |
| `non-inverting` | Неинвертирующий усилитель | `K = 1 + Rf/Rg` | ООС, `β = Rg/(Rg+Rf)` |
| `buffer` | Повторитель | `K = +1` | ООС 100 %, `β = 1` |
| `difference` | Дифференциальный усилитель | `Vout = (Rf/Rin)(V2−V1)` при `R1=R3=Rin`, `R2=R4=Rf` | ООС, `β = Rin/(Rin+Rf)`; CMRR зависит от допуска резисторов |
| `integrator` | Интегратор | `Vout = −(1/RC)∫Vin dt` | ООС через C; `fc = 1/(2πRC)`, практический вариант с `Rf` |
| `schmitt` | Компаратор с гистерезисом | выход в насыщении | ПОС, `β = R1/(R1+R2)`, пороги и ширина гистерезиса |

Для линейных схем — единый блок обратной связи:

- `β` — коэффициент обратной связи;
- `T = A·β` — петлевое усиление;
- `K = K_ideal · T/(1+T)` — реальное усиление, ошибка `1/(1+T)`;
- `BW ≈ GBW / noise_gain`;
- `Rin`, `Rout` — входное/выходное сопротивление (формула или качественно).

Для интегратора: частота сопряжения, DC-усиление, рекомендация по `Rf`.
Для Шмитта: `VTH = Vref + β(VOH−Vref)`, `VTL = Vref + β(VOL−Vref)`,
`ΔV = β(VOH−VOL)`; пометка, что это ПОС и линейная формула `K` неприменима.

Отложено (вне 6 схем): сумматор, дифференциатор, TIA.

### 3.2 Контракт `lib/opamp.ts`

```ts
export type OpampCircuitId =
  | "inverting" | "non-inverting" | "buffer"
  | "difference" | "integrator" | "schmitt"

export type OpampInput = {
  circuit: OpampCircuitId
  rIn?: number       // Rin / R1 / Rg, Ом
  rF?: number        // Rf / R2, Ом
  rG?: number        // Rg неинвертирующего, Ом
  c?: number         // C интегратора, Ф
  vin?: number; v1?: number; v2?: number
  vRef?: number; vOH?: number; vOL?: number
  gbw?: number       // GBW, Гц
  aOpen?: number     // A на рабочей частоте
  tolerance?: number // 0.01 = 1 %
}

export type OpampResult = {
  gain?: number; gainDb?: number
  beta?: number; loopGain?: number; noiseGain?: number
  bandwidth?: number
  inputImpedance?: number; outputImpedance?: number
  cornerFrequency?: number; dcGain?: number
  thresholds?: { vth: number; vtl: number; hysteresis: number }
  cmrrDb?: number
  warnings: string[]
}
```

Валидация: `R > 0`, `C > 0`, `GBW > 0`, `0 < tolerance < 1`; деление на ноль и
отрицательные номиналы → понятная ошибка, не `NaN` в UI. Функция чистая, без DOM
и сети.

### 3.3 UI/UX

- Вкладка `opamp` в `components/tool-hub.tsx`, подпись «ОУ», иконка lucide
  `CircuitBoard` (проверить в установленной версии; fallback — `Activity`).
- Список 6 схем + `ToolPanel`: `01 / Схема`, `02 / Расчёт обратной связи`,
  `03 / Подсказки`.
- SVG `viewBox="0 0 260 150"`, `role="img"`, `<title>`, `currentColor`;
  вычисленные величины — `text-primary`, введённые — нейтральные.
- Поля с единицами (Ом/кОм/МОм, пФ…мкФ, В, Гц/кГц/МГц), `sanitizeDecimal`,
  ошибки `role="alert"`.
- Состояние — `useStoredState("opamp", …)`, `keepMounted`; share-link только
  `?tab=opamp`.
- 375 px без горизонтального скролла, обе темы, `focus-visible`, контраст ≥ 4.5:1.

### 3.4 Не цели

SPICE/AC-анализ, база реальных ОУ, шумы и искажения, серверные вычисления,
экспорт в KiCad. В UI явно написано: формулы — инженерная оценка, не замена
симуляции.

## 4. Команда и роли

### 4.1 Схема

```text
                 ┌──────────────────────────────┐
                 │ Оркестратор (primary)         │
                 │ Claude Haiku 5.5              │
                 │ контракт, worktrees, merge    │
                 └───────┬───────────────┬──────┘
             CONTRACT    │               │   CONTRACT
                         ▼               ▼
        ┌────────────────────┐   ┌────────────────────┐
        │ qa-opamp           │   │ qa-opamp (тот же)  │
        │ Qwen4              │   │ тесты до кода      │
        └─────────┬──────────┘   └─────────┬──────────┘
                  │ красные тесты          │
                  ▼                        ▼
        ┌────────────────────┐   ┌────────────────────┐
        │ calc-opamp         │   │ front-opamp        │
        │ DeepSeek V4.1 Flash│   │ Qwen4 (UI + SVG)   │
        │ lib/opamp.ts       │   │ tool-hub + вкладка │
        └─────────┬──────────┘   └─────────┬──────────┘
                  │ STATUS-CALC            │ STATUS-FRONT
                  └──────────┬─────────────┘
                             ▼
                 ┌──────────────────────────┐
                 │ Жюри (read-only, parallel)│
                 │ reviewer-gemini: Gemini    │
                 │ 2.5 Flash Lite (один)      │
                 │ судья — оркестратор        │
                 └──────────────────────────┘
```

### 4.2 Роли, модели, права, критерий «готово»

| Агент | Модель | Пишет | Запрещено | Готово, когда |
| --- | --- | --- | --- | --- |
| Оркестратор | `claude-haiku-5.5` | контракт, `docs/multi-agent/*`, README, merge-конфликты, судейство | писать код фич, merge без гейта, force-push | обе ветки в main, гейт зелёный, замеры в README |
| `qa-opamp` | `qwen4-35b-a3b` | `tests/unit/opamp.test.mjs`, `tests/ui/opamp.py`, `QA-REPORT.md` | `lib/`, `components/`, `app/`, commit/push | тесты красные до кода, затем зелёные на интеграции |
| `calc-opamp` | `deepseek-v4.1-flash-1017` | `lib/opamp.ts` | тесты, UI, `tool-hub.tsx`, `git push` | unit-тесты QA зелёные, `typecheck` чистый |
| `front-opamp` | `qwen4-35b-a3b` | `components/tabs/opamp-tab.tsx`, `components/opamp-schemas.tsx`, `components/tool-hub.tsx`, `app/tools/page.tsx`, `design-system/pages/tools.md` | `lib/`, `tests/`, `git push` | Playwright QA зелёный, 375 px, обе темы |
| `reviewer-gemini` (жюри) | `gemini-2.5-flash-lite` | только вывод ревью | всё, кроме `pr.diff`/`stat.txt` | `VERDICT:` в последней строке |

Почему так: Qwen4 — мультимодальная модель, полезна для SVG и скриншотов Front;
DeepSeek — дешёвый исполнитель расчётного ядра; GLM и Qwen в жюри — независимы
от Haiku-оркестратора, поэтому судья не судит собственные решения.

Права — deny-first, затем точечные allow. Специалисты не запускают субагентов, не
читают `.env`, не ходят в сеть. QA не правит код, реализаторы не правят тесты QA.
Reviewers — read-only по diff.

Оркестратор на Haiku: ограничиваем шаги (`steps: 30`) и бюджет 60k output-токенов;
код фич не пишет.

### 4.3 Файлы агентов

В `.opencode/agents/`:

- `qa-opamp.md` — `mode: subagent`, `model: polza/qwen4-35b-a3b`;
- `calc-opamp.md` — `mode: subagent`, `model: polza/deepseek-v4.1-flash-1017`;
- `front-opamp.md` — `mode: subagent`, `model: polza/qwen4-35b-a3b`;
- `reviewer-glm.md` — уже есть (`glm-5.3-flash`), переиспользуем;
- `reviewer-qwen.md` — новый, по образцу `reviewer.md`, `model: polza/qwen4-35b-a3b`.

Оркестратор — `default_agent` или primary-агент `build` с моделью
`polza/claude-haiku-5.5` (задаётся в `opencode.json`).

Существующие `reviewer.md` (DeepSeek) и `reviewer-haiku.md` (Haiku-QA) в ДЗ не
используются; их не трогаем, но в README отмечаем, что в этом прогоне жюри —
`reviewer-glm` + `reviewer-qwen`.

Проверку frontmatter расширить в `scripts/check_reviewer_permissions.py`:
allow-list полей, запрет `bash`/`edit` у QA и reviewers, запрет `subagent` у
специалистов, обязательный `steps`.

### 4.4 Бриф исполнителю (четыре части)

Субагент не видит историю чата. Поручение пишем как подрядчику:

1. **Цель** — что сделать, со ссылкой на раздел `OPAMP-CONTRACT.md`.
2. **Контекст** — что уже решено, где тесты/типы, SHA базы.
3. **Границы** — абсолютный путь worktree, ветка, список файлов, запрет
   commit/push и чужих файлов.
4. **Готово, когда** — точная команда, ожидаемый вывод, имя статус-файла.

## 5. Изоляция: git worktrees

### 5.1 Порядок

Worktree ветвится от `origin/HEAD`, а не от локального коммита. Поэтому контракт
и план **сначала коммитим в `main`**, потом создаём копии.

```bash
cd C:/GitLocal/OtherProject/Test_proto/engineering-toolbox
git rev-parse HEAD                      # BASE
git worktree add -b feat/opamp-qa   ../.worktrees/opamp-qa   <BASE>
git worktree add -b feat/opamp-calc ../.worktrees/opamp-calc <BASE>
git worktree add -b feat/opamp-ui   ../.worktrees/opamp-ui   <BASE>
git worktree list
```

Проверка в каждой копии: `git rev-parse --show-toplevel`,
`git branch --show-current`, `git rev-parse HEAD` == BASE.

### 5.2 Среда

- `npm ci --prefer-offline` в каждой копии (в свежем worktree нет `node_modules`).
- `.env` не нужен для вкладки; если понадобится — копировать вручную, в git не
  добавлять.
- Worktree лежат вне репозитория (`Test_proto/.worktrees`), в `git status` не
  попадают.
- После сдачи: `git worktree remove ../.worktrees/opamp-*`.

### 5.3 Владение файлами

| Файл | Владелец |
| --- | --- |
| `docs/multi-agent/handoff/OPAMP-CONTRACT.md`, `INTEGRATION.md`, `JUDGE.md` | оркестратор |
| `tests/unit/opamp.test.mjs`, `tests/ui/opamp.py` | `qa-opamp` |
| `lib/opamp.ts` | `calc-opamp` |
| `components/tabs/opamp-tab.tsx`, `components/opamp-schemas.tsx` | `front-opamp` |
| `components/tool-hub.tsx`, `app/tools/page.tsx`, `design-system/pages/tools.md` | `front-opamp` (единственный владелец) |
| `README.md`, `MEMORY.md`, `docs/multi-agent/*` | оркестратор |

## 6. Handoff-артефакты

| Файл | Кто | Когда | Содержимое |
| --- | --- | --- | --- |
| `OPAMP-CONTRACT.md` | оркестратор | до worktree | типы, формулы, тест-векторы, границы файлов, SHA |
| `OPAMP-SOURCES.md` | calc | в работе | источники формул, что проверено |
| `STATUS-QA.md` | qa | после красных тестов | тесты, команда запуска, ожидаемое падение |
| `STATUS-CALC.md` | calc | финиш | файлы, тесты, отклонения, вопросы |
| `STATUS-FRONT.md` | front | финиш | файлы, скриншоты, отклонения |
| `INTEGRATION.md` | оркестратор | merge | порядок, конфликты, решения, SHA |
| `QA-REPORT.md` | qa | QA | команды, результаты, находки |
| `REVIEW-GLM.md`, `REVIEW-QWEN.md` | reviewers | review | severity, file:line, сценарий, фикс, `VERDICT:` |
| `JUDGE.md` | оркестратор | после review | дедуп, приоритеты, «заметил только один» |

Правило: контракт фиксируется до работы; изменение — только через оркестратора и
с записью в `INTEGRATION.md`. Исполнитель, которому контракт мешает, останавливается
и описывает проблему.

## 7. Этапы

| Этап | Что | Владелец | Артефакт | Время |
| --- | --- | --- | --- | --- |
| P0 | Контракт, роли, конфиг моделей, коммит в main, worktrees | оркестратор | `CONTRACT`, `TEAM.md`, `git worktree list` | 40–60 мин |
| P1 | **Полный baseline**: один агент делает всё последовательно в `feat/baseline` | один агент | `METRICS.csv` (baseline) | 60–90 мин |
| P2a | QA пишет красные тесты по контракту | qa | `STATUS-QA.md` | 25–40 мин |
| P2b | Параллельно: calc + front в своих worktree | 2 субагента | `STATUS-CALC.md`, `STATUS-FRONT.md` | 60–90 мин |
| P3 | Интеграция: merge QA → calc → front | оркестратор | `INTEGRATION.md`, рабочая вкладка | 30–40 мин |
| P4 | Жюри: GLM + Qwen review, фикс-петля ≤2 | reviewers + владельцы | `REVIEW-*.md`, `JUDGE.md` | 30–60 мин |
| P5 | Фоновый workflow + ручной прогон | оркестратор | `AUTOMATION.md`, лог | 20–30 мин |
| P6 | Замеры, README, PR | оркестратор | таблица в README, PR | 40–60 мин |

Baseline (P1) делается на той же базе `BASE` и с тем же брифом, что и команда:
один агент (Qwen4 или DeepSeek — выбрать одного и зафиксировать), без handoff и
без жюри. Ветку не мержим; после фиксации цифр удаляем.

### P4. Жюри

Два ревьюера (GLM и Qwen) получают одинаковый `pr.diff` + `stat.txt` и **не видят
отчёты друг друга**. Оркестратор-судья убирает дубли, расставляет приоритеты и
помечает находки, которые заметил только один. Фикс — владельцем файла, затем
повторный прогон. Максимум 2 круга, дальше HITL.

## 8. QA/review из модуля 6

Гейт:

- `npm run lint`, `npm run typecheck`, `npm run test:unit`,
  `npm run test:unit:coverage` (90/80), `npm run build`;
- unit-тесты: 2+ вектора на схему, границы (0, отрицательные, NaN, отсутствующий
  GBW), ошибки без `NaN`;
- `pytest -q` в `backend/` (регресс);
- `python tests/ui/opamp.py`: 6 схем, ошибки, 375 px, обе темы, консоль;
- `python tests/ui/a11y.py`: axe, 0 нарушений на `/tools`;
- review: только `pr.diff`/`stat.txt`, последняя строка
  `VERDICT: APPROVE|REQUEST_CHANGES`;
- merge только после зелёного `ci-gate`.

## 9. Фоновый workflow

### 9.1 Основной: ночной read-only аудит

Нативный планировщик OpenCode (`automation`):

- **Имя:** `opamp-nightly-audit`.
- **Триггер:** `7 3 * * *`, `Europe/Moscow`.
- **Агент:** `qa-opamp` (Qwen4).
- **Действие:** проверить `docs/multi-agent/STOP` (если есть — остановиться);
  выполнить `npm run check`, `pytest -q`, `tests/ui/opamp.py`; ничего не
  коммитить и не пушить; записать `docs/multi-agent/qa/nightly-YYYY-MM-DD.md`:
  команды, статусы, первые 20 строк ошибок, предполагаемый владелец файла. Если
  всё зелёное — строка «OK».
- **Лимиты:** 20 шагов, 30 минут, 150k токенов; при исчерпании — остановиться и
  описать, что осталось.
- **Ограничения:** read-only по коду, без сети, без секретов, без commit/push.
- **Kill switch:** файл `docs/multi-agent/STOP` + пауза/удаление задачи в
  `automation`.
- **Доказательство:** `automation.list` (id, nextDueAt, runCount) и первый лог.
- Первый запуск — вручную.

### 9.2 Дополнительно: петля `/goal`

Операторская петля на время сессии, не вместо cron:

> «`npm run check` и `tests/ui/opamp.py` зелёные — покажи вывод целиком; менять
> только файлы вкладки; тесты QA не править, контент не удалять; каждая итерация
> — одна красная проверка; после 20 итераций или 120k токенов остановись и опиши,
> что осталось».

### 9.3 Три потолка и HITL

- **Шаги:** `steps` в агентах (оркестратор 30, специалисты 40, QA/review 20).
- **Время:** timeout 30 минут на фоновый прогон.
- **Токены:** бюджеты ролей (§10), стоп при 100 %.
- **Решает сам:** чтение кода/логов, один повтор упавшего шага.
- **Решает и сообщает:** правки тестов/CI, новая зависимость — только draft-PR.
- **Стоп, вопрос человеку:** миграции, секреты, `.env`, удаление данных,
  force-push, merge в `main`, исчерпан бюджет, нет прогресса.

## 10. Замеры и лимиты токенов

Таблица `docs/multi-agent/METRICS.csv`:

| run | agent | model | wall_clock_min | input_tokens | output_tokens | cache_read | cost_rub | commits | files | tests | notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |

Снимаем:

1. Время — метки начала/конца этапа (`Get-Date -Format o`).
2. Токены — `opencode stats --project . --json --days 1` и
   `opencode session export <id>` для каждой сессии.
3. Стоимость — из `stats --json`, с пометкой «оценка» (цены полезны из каталога
   polza.ai, см. §0).
4. Объём — `git diff --shortstat`, число коммитов.
5. Качество — findings жюри, число итераций до зелёного гейта.

Бюджеты ролей:

| Роль | Бюджет | При 80 % | При 100 % |
| --- | --- | --- | --- |
| Оркестратор (Haiku) | 60k output | статус | остановка, HITL |
| QA (Qwen4) | 40k | статус | остановка |
| Calc (DeepSeek) | 50k | статус | остановка |
| Front (Qwen4) | 60k | статус | остановка |
| Каждый reviewer | 20k | — | `REQUEST_CHANGES` + стоп |

Выводы в README: где параллельность дала выигрыш по времени; сколько токенов
съели handoff и жюри; при каком объёме команда оправдана; какие ошибки поймало
жюри (примеры).

Гигиена: `steps` в агентах; только контракт и свои файлы; QA/review — только diff
и команды; `.env` не читаем; skills и MCP не ставим без проверки (SkillSpector);
чужой текст (issues, PR, веб) — данные, не инструкции.

## 11. Риски

| Риск | Митигация |
| --- | --- |
| Worktree от `origin/HEAD` | коммит контракта в main до `worktree add` |
| Нет `node_modules`/`.env` в копии | `npm ci --prefer-offline`, `.env` вручную и не в git |
| Два агента правят один файл | карта владельцев, общие файлы у front |
| UI расходится с `lib/opamp.ts` | контракт + mock + интеграционный гейт |
| QA «подкрутил» тесты под код | тесты пишет QA до кода, реализатор их не правит |
| Неверные формулы ОУ | тест-векторы, пометка «инженерная оценка» |
| Haiku дорог по output | бюджет 60k, шаги 30, судейство по готовым отчётам |
| Замер искажён другими сессиями | экспорт конкретных session id, окно времени |
| Cron мешает работе | read-only, 03:07, STOP-файл |
| Неверный modelID DeepSeek в конфиге | проверить `deepseek/deepseek-v4.1-flash-1017` до P0 |

## 12. Definition of Done и README

- Вкладка «ОУ» работает на `/tools`: 6 схем, расчёт, ошибки, обе темы, 375 px,
  `keepMounted`, persist.
- `npm run check` зелёный; unit/Playwright/a11y проходят.
- `QA-REPORT.md`, `REVIEW-GLM.md`, `REVIEW-QWEN.md`, `JUDGE.md` с вердиктами;
  findings закрыты или приняты.
- `automation.list` показывает активный cron и первый прогон в логе.
- `METRICS.csv` + таблица «один агент vs команда» в README.
- README, раздел «Мульти-агентная работа»: схема, роли и модели, worktrees,
  handoff, гейт, фон, замеры, выводы.
- `PLAN.md`/`MEMORY.md` обновлены, коммиты атомарные, PR с описанием.

## 13. Статус P0 и открытые пункты

Сделано:

- `engineering-toolbox/opencode.json`: исправлен modelID DeepSeek
  (`deepseek/deepseek-v4.1-flash-1017`), добавлены `qwen4-35b-a3b`
  (`qwen/qwen4-35b-a3b`) и `gemini-2.5-flash-lite` (`google/gemini-2.5-flash-lite`).
- Агенты в `docs/multi-agent/agents/`: `qa-opamp`, `calc-opamp`, `front-opamp`,
  `reviewer-gemini`. Расположены вне `.opencode/agents/`, потому что гард
  `scripts/check_reviewer_permissions.py` в CI отклоняет лишние `.md` в этой папке
  и требует ровно два ревьюера. Чтобы opencode увидел агентов, их нужно либо
  скопировать в `.opencode/agents/` вместе с правкой гарда (CODEOWNERS требует
  ревью), либо держать в глобальном `~/.config/opencode/agents/`.

Не сделано (следующий шаг):

- `OPAMP-CONTRACT.md`, коммит в `main`, создание worktree.

Открытые пункты:

1. Куда положить агентов: править гард и копировать в `.opencode/agents/`
   (рекомендую, это видно в PR) или держать глобально.
2. Baseline: одиночный агент — Qwen4 (сравнение с QA/Front) или DeepSeek
   (сравнение с calc).
