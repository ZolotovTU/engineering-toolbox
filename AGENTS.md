# AGENTS.md

Scratch-репозиторий: песочница для экспериментов, не продуктовый код.

Текущее содержимое: PROBE — локальный веб-инструмент для
разработчиков/электронщиков (protobuf wire decoder, CRC, Modbus RTU,
электронные калькуляторы) — см. `TZ.md`. Плюс лендинг, дизайн-система и
подключённые UI-скиллы.

Продукт доводится до MVP по программе курса UX/UI (прототип → MVP →
production UI): лендинг из пяти экранов, форма обратной связи, share-link,
автодеплой. Границы — `TZ.md`, раздел «MVP и сдача курса»; этапы — `PLAN.md`
(6–9).

## Что где лежит

- `engineering-toolbox/` — приложение Next.js 16 (App Router) + React 19 +
  TypeScript, Tailwind v4, shadcn/ui (`base-mira`, baseColor `mist`, Base UI,
  lucide).
- `/` — лендинг (`components/landing/`), `/tools` — инструмент (`ToolHub`),
  `/feedback` — форма обратной связи (MVP).
- `DESIGN.md` — краткий обзор дизайн-системы.
- `engineering-toolbox/design-system/` — детальная система: `MASTER.md`,
  `pages/landing.md`, `pages/tools.md`, `tokens.json`.
- `.opencode/skills/` — UI/UX-скиллы (`ui-ux-pro-max` и связанные).
- `engineering-toolbox/public/models/` — оптимизированные 3D-ассеты:
  `pcb.glb` (meshopt) и `pcb-color.png` (fallback).

## Команды

Все npm-команды — из `engineering-toolbox/`:

- `npm run dev` — http://localhost:3000
- `npm run build`
- `npm run lint`
- `npm run typecheck`
- `npm run format` — Prettier для `**/*.{ts,tsx}`

## Дизайн-система

- Перед правкой UI читать `DESIGN.md`, затем
  `engineering-toolbox/design-system/MASTER.md` и page-файл страницы.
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
- Цвета компонентов берутся из STEP AP242; бесцветные оболочки
  классифицируются как медь, шелкография и графит. Материалы заданы в GLB,
  рантайм их не переопределяет.
- Пересборка: `npm run model:pcb` (STEP, основной) или
  `npm run model:pcb:stl` (монохромный STL).
- Один canvas, `dpr ≤ 1.5`, ACES tone mapping, пауза через
  `IntersectionObserver`, без теней, текстур и постобработки.
- Исходники `resourse/Plate.stp` (34 МБ) и `Plate.stl` (37 МБ) в
  `.gitignore`; коммитить только оптимизированные GLB/PNG.

## MVP, движение и деплой

- MVP-петля: `/` → CTA → `/tools` → `/feedback` → заявка доходит до владельца.
  Форма — клиентский POST в Web3Forms (`WEB3FORMS_KEY` в
  `components/feedback-form.tsx`, ключ публичный по дизайну сервиса),
  состояния `idle/sending/ok/error`, `role="alert"`, honeypot → `botcheck`.
  Серверного роута и переменных окружения нет.
- Share-link: `/tools?tab=<crc|modbus|protobuf|calc>&input=…` — чтение при
  монтировании, запись через `replaceState` (без reload), `localStorage`
  для persist вкладок.
- Движение: `motion` для reveal секций (`once`, `y ≤ 16 px`, 300–500 мс,
  `MotionConfig reducedMotion="user"`); `gsap` + `@gsap/react` только в hero
  (`SplitText`, `ScrollTrigger`) внутри
  `gsap.matchMedia("(prefers-reduced-motion: no-preference)")`.
  Не анимировать layout/размеры, не блокировать CTA, не оставлять SSR
  с постоянным `opacity: 0`. Второй motion-пакет не добавлять.
- Хостинг: GitHub
  (`https://github.com/ZolotovTU/engineering-toolbox`) — CI/PR-витрина и
  автодеплой на Vercel через GitHub Actions; GitLab
  (`https://gitlab.com/ztu-group924042/engineering-toolbox`) — зеркало,
  TimeWeb Cloud — резерв. Git-автодеплой в Vercel отключён.
  Секретов в репозитории нет; `.env*` в `.gitignore`.

## Tailark

- Бесплатный OSS-реестр подключён как `@tailark-oss` в
  `engineering-toolbox/components.json`:
  `https://oss.tailark.com/r/{name}.json`.
- Установка блоков: `npx shadcn@latest add @tailark-oss/<block>`;
  поиск: `npx shadcn@latest search @tailark-oss -q hero`.
- Сначала `--dry-run`: блоки могут тянуть зависимость с
  `target: @ui/button.tsx` и перезаписывать глобальную кнопку. При конфликте
  ставить зависимость отдельным файлом (например `ui/tailark-button.tsx`) и
  менять импорт в блоке.
- `@tailark` (Quartz) требует платный план и `TAILARK_API_KEY`; без него — 401.

## UI/UX-скиллы

- Установлены проектно в `.opencode/skills/`; глобальный путь OpenCode —
  `~/.config/opencode/skills`.
- В Windows запускать скрипты через `python`, не `python3`:
  `python .opencode/skills/ui-ux-pro-max/scripts/search.py "<query>" --design-system`.
- Скилл — источник рекомендаций, а не готовых решений: проверять результат
  на соответствие проекту и фиксировать отклонения в `design-system/MASTER.md`.

## Next.js 16

- Версия отличается от привычной: перед кодом читать встроенные доки
  `engineering-toolbox/node_modules/next/dist/docs/`.
- `engineering-toolbox/AGENTS.md` автогенерируется `next dev` — не править
  руками (отключается `agentRules: false` в `next.config.ts`).

## Контекст проекта

- `TZ.md` — требования и чек-лист приёмки.
- `PLAN.md` — план этапов.
- `DESIGN.md` — обзор дизайн-системы.
- `engineering-toolbox/design-system/` — контракт по токенам и компонентам.
- `MEMORY.md` — статус, решения, проверенные факты. **Обновлять после каждой
  рабочей сессии**; при смене курса — также `PLAN.md`.

## IDE

- VS Code: открыть корень (`code .`) — конфиг в `.vscode/` (Prettier по
  сохранению, ESLint для `engineering-toolbox/`, TS из
  `engineering-toolbox/node_modules`, расширения в `.vscode/extensions.json`).

## Структура и git

- Корень — документы, `.vscode/` и `.opencode/`; git-репозиторий создан
  шаблоном внутри `engineering-toolbox/` (корень `Test_proto` вне git).
- Коммиты — из `engineering-toolbox/`, атомарные, с осмысленным сообщением.
- Незнакомые файлы могут быть текущей работой — перед перезаписью/удалением
  разберитесь. Удаление через shell может быть заблокировано правами —
  предлагайте безопасную альтернативу, не обходите запрет.

## Проверки перед сдачей

- `npm run check` — lint + typecheck + unit + build одной командой.
- `npm run test:ui` при запущенном dev-сервере (Playwright + axe).
- `/`, `/tools`, `/feedback` в light и dark; 375 / 768 / 1024 / 1440 px.
- Клавиатурная навигация и `focus-visible`; контраст ≥ 4.5:1.
- `prefers-reduced-motion`: секции видны сразу, 3D заменено PNG.
- Share-link открывается в чистой вкладке; форма доходит до «спасибо».
- Публичная ссылка проверяется в инкогнито и с телефона.

## Известные ограничения

- `@tailark-oss`-блоки ставятся только через `--dry-run`: возможна перезапись
  `ui/button.tsx`.
- Vercel Hobby — только некоммерческое использование.
- В корне `engineering-toolbox/` может остаться временный `check-crc-tmp.mjs`;
  он в `.git/info/exclude` и в коммиты не попадает.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
