# AGENTS.md

PROBE — веб-помощник для embedded-разработчиков и электронщиков: офлайн-инструменты
(protobuf wire decoder, CRC, Modbus RTU, электронные калькуляторы, ОУ, SMD-маркировка)
и AI-проверка электрических схем после входа. Production:
<https://engineering-toolbox-livid.vercel.app>. Репозиторий:
<https://github.com/ZolotovTU/engineering-toolbox> (GitLab — зеркало).

## Что где лежит

- `app/` — маршруты Next.js 16 (App Router): `/` (лендинг), `/tools` (ToolHub),
  `/feedback`, `/login`, `/schematic`, `not-found`.
- `components/` — лендинг, вкладки инструментов (`components/tabs/`), форма
  обратной связи, проверка схем (`components/schematic/`), UI (shadcn/Base UI).
- `lib/` — чистые функции без сети: `protobuf`, `crc`, `modbus`, `calc`,
  `opamp`, `smd`, `schematic-image`, `api`, `supabase`.
- `backend/` — FastAPI (`main.py`, `schematic.py`, `llm.py`, `deps.py`,
  `settings.py`, `supabase_clients.py`), тесты `backend/tests/`.
- `supabase/migrations/` — `0001–0006`: таблицы, RLS, `schematic_checks`,
  атомарные RPC квот `reserve_schematic_check` / `finalize_schematic_check`.
- `tests/` — unit (`node:test`), e2e (`tests/e2e/`, pytest + Playwright),
  UI/axe-скрипты (`tests/ui/`).
- `docs/` — [PRD.md](docs/PRD.md), [USER-STORIES.md](docs/USER-STORIES.md),
  [PROCESS.md](docs/PROCESS.md), [security-audit.md](docs/security-audit.md),
  [schematic-check/PLAN.md](docs/schematic-check/PLAN.md),
  [smd-marking/CONTRACT.md](docs/smd-marking/CONTRACT.md),
  [OPERATIONS.md](docs/OPERATIONS.md), [RUNBOOK.md](docs/RUNBOOK.md).
- `.opencode/agents/` — агенты-ревьюеры и специалисты (права deny-first).
- `.opencode/plugins/probe-guard/index.ts` — hook `permission.evaluate`:
  запрещает агенту читать/редактировать `.env` (кроме `.env.example`) и
  упоминать секретные env-файлы в shell-командах.
- `.planning/` — GSD-артефакты PROBE-01 и PROBE-02. AI-проверка схем (PR #32)
  велась по `docs/schematic-check/PLAN.md`, отдельной GSD-фазы нет.

## Команды

Все npm-команды — из корня репозитория (`engineering-toolbox/`):

- `npm run dev` — http://localhost:3000
- `npm run build`
- `npm run lint`
- `npm run typecheck`
- `npm run format` — Prettier для `**/*.{ts,tsx}`
- `npm run test:unit` / `npm run test:unit:coverage`
- `npm run test:ui` — Playwright + axe при запущенном dev-сервере
- `npm run check` — lint + typecheck + unit + build

Backend (Python 3.12+; в Windows запускать через `python`):

```bash
cd backend
python -m venv .venv && .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
python -m pytest -q
```

## Дизайн-система

- Перед правкой UI читать `DESIGN.md`, затем `design-system/MASTER.md` и
  page-файл страницы.
- При расхождении приоритет у `design-system/`, не у `DESIGN.md`.
- Использовать только semantic-токены (`bg-background`, `text-muted-foreground`,
  `border-border`, `text-primary`); hex и произвольные px не добавлять.
- Моно — для данных, меток и контролов; Roboto — для длинных описаний.
- Изумруд — только CTA и статусы `OK`; ошибки — `destructive`.
- Карточки и панели — `rounded-xl border bg-card`; контролы — `rounded-md`.
- Новые секции инструментов оборачивать в `ToolPanel` с номером `01/02`.
- Обе темы обязательны; проверять `focus-visible`, контраст и `role="alert"`.

## 3D

- Стек: `three` + `@react-three/fiber`; компоненты
  `components/landing/pcb-visual.tsx` / `pcb-model.tsx`.
- 3D используется только в hero лендинга и только на `≥ 1024 px`; на `/tools`
  и на мобильном — нет.
- Модель: `public/models/pcb.glb` (1.14 МБ, 75 678 трис, 14 материалов,
  meshopt); fallback `public/models/pcb-color.png` (146 КБ) для reduced-motion
  и отсутствия WebGL.
- Один canvas, `dpr ≤ 1.5`, ACES tone mapping, пауза через
  `IntersectionObserver`, без теней, текстур и постобработки.
- Пересборка: `npm run model:pcb` (STEP) или `npm run model:pcb:stl` (STL).
  Исходники `resourse/Plate.stp` и `Plate.stl` в `.gitignore`.

## Ключевые продуктовые правила

- Офлайн-инструменты `/tools` работают без backend и регистрации; состояние
  вкладок — `localStorage`, share-link
  `/tools?tab=<crc|modbus|protobuf|calc|opamp>&input=…` через `replaceState`.
- `/feedback` отправляет форму клиентским POST в Web3Forms (`WEB3FORMS_KEY`
  публичный по дизайну сервиса): состояния `idle/sending/ok/error`,
  `role="alert"`, honeypot → `botcheck`.
- `/schematic` доступен только после входа через Supabase Auth. Одно
  изображение PNG/JPG/WebP (≤3 МБ, ≤4096 px, ≤12 Мп), необязательный фокус
  ≤500 символов, strict JSON schema, primary + fallback через polza.ai.
  Ключ провайдера — только на backend.
- Лимиты AI-проверки: 3 проверки/день, 25 000 токенов/день на пользователя,
  rate-limit 20 с, глобальный бюджет токенов/₽; квота — `GET /schematic/quota`.
  Изображения не сохраняются — в журнале `schematic_checks` только метаданные.
- Legacy backend-эндпоинты библиотеки (`/register-maps`, `/catalog`,
  `/doc-sources`, `/assist`) и таблицы остаются до отдельной миграции; UI
  `/library` удалён — не возвращать его в навигацию и лендинг.
- Движение: `motion` для reveal секций (`once`, `y ≤ 16 px`, 300–500 мс,
  `MotionConfig reducedMotion="user"`); `gsap` + `@gsap/react` только в hero
  внутри `gsap.matchMedia("(prefers-reduced-motion: no-preference)")`.
- Хостинг: GitHub Actions (`ci.yml` → `deploy.yml`) — единственный путь в
  production Vercel; Git-автодеплой в Vercel отключён. GitLab — зеркало.

## Безопасность и контроль агентов

- Секреты — только в GitHub Secrets и локальных `.env`; `.env*` в
  `.gitignore`. Не выводить содержимое `.env` и не коммитить его.
- Hook `.opencode/plugins/probe-guard/index.ts` — запрет доступа к `.env`
  (`.env.example` разрешён).
- `.opencode/agents/*` — права deny-first; `scripts/check_reviewer_permissions.py`
  проверяет их в CI. MCP Supabase — только read-only.
- Security-контур: `docs/security-audit.md`, сканеры gitleaks / pip-audit /
  npm audit / semgrep в CI-job `security`.
- Handoff-пакет: `docs/PRD.md`, `docs/USER-STORIES.md`, `DESIGN.md`,
  `TZ.md`, `docs/schematic-check/PLAN.md`.
- Процесс и метрики: `docs/PROCESS.md`, `docs/reviews/REVIEW-01.md`,
  `docs/multi-agent/`; память проекта — `MEMORY.md`.

## Проверки перед сдачей

- `npm run check` — lint + typecheck + unit + build.
- `python -m pytest -q` в `backend/` (integration-тесты требуют live Supabase).
- `npm run test:ui` при запущенном dev-сервере (Playwright + axe).
- `/`, `/tools`, `/feedback`, `/login`, `/schematic` в light и dark;
  375 / 768 / 1024 / 1440 px.
- Клавиатурная навигация и `focus-visible`; контраст ≥ 4.5:1.
- `prefers-reduced-motion`: секции видны сразу, 3D заменено PNG.
- Share-link открывается в чистой вкладке; форма доходит до «спасибо».
- Публичная ссылка проверяется в инкогнито и с телефона.

## Известные ограничения

- Vercel Hobby — только некоммерческое использование; Supabase Free — нет
  leaked password protection.
- SOT-23/диоды/транзисторы/предохранители в SMD-декодере не декодируются
  (нужен курируемый справочник).
- Legacy backend библиотеки и таблицы не удалены (UI удалён).
- `@tailark-oss`-блоки ставятся только через `--dry-run`: возможна перезапись
  `ui/button.tsx`.
- Временные файлы в корне репозитория не коммитить.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
