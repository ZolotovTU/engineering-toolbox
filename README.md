# PROBE: веб-помощник для embedded-разработчиков и электронщиков

PROBE — веб-приложение для ежедневной работы с протоколами и расчётами:
офлайн-инструменты для protobuf, CRC и Modbus RTU, электронные калькуляторы,
расчёт цепей на операционных усилителях и AI-проверка электрических схем
после входа.

**Production:** <https://engineering-toolbox-livid.vercel.app>

![Лендинг PROBE](docs/screenshots/landing.png)

## Возможности

### Офлайн-инструменты `/tools`

Работают без сервера и регистрации; состояние вкладок сохраняется в
`localStorage`, ссылкой можно поделиться (`?tab=crc&input=…`).

| Вкладка | Что делает |
|---|---|
| **Protobuf** | разбор wire format без `.proto`: wire types 0/1/2/5, legacy-группы, 64-битные значения через `BigInt`, ошибки со смещением |
| **CRC** | 9 алгоритмов (CRC-16/Modbus, ARC, CCITT-FALSE, XMODEM, CRC-32, sum8, sum16, xor8, LRC), вывод LE/BE, self-test по эталонным векторам |
| **Modbus RTU** | парсер кадров функций 0x01–0x06 с проверкой CRC, кодировщик запросов, человекочитаемая расшифровка |
| **Калькуляторы** | закон Ома, делитель напряжения, резистор для светодиода (+E24), RC-фильтр, цветовая маркировка резисторов 4/5 полос, SMD-маркировка: EIA-96, 3/4-значные коды, R/K-нотация, конденсаторы, обратный поиск кода |
| **ОУ** | 6 схем на операционных усилителях: расчёт усиления, обратной связи, полосы, порогов; SVG-схемы |

### Лендинг и обратная связь

- `/` — лендинг с 3D-платой, описанием инструментов, ценами и FAQ.
- `/feedback` — форма обратной связи (баг / идея / вопрос) через Web3Forms:
  состояния отправки, ошибка с сохранением текста, honeypot против ботов.

### AI-проверка схем `/schematic`

- `/login` — вход через Supabase Auth.
- `/schematic` — загрузка одной схемы PNG/JPG/WebP (≤3 МБ, ≤4096 px,
  ≤12 Мп), необязательный фокус проверки и структурированный отчёт:
  summary, замечания (severity/category/confidence), вопросы и нечитаемые
  области.
- Лимиты: 3 проверки в день и дневной бюджет 25 000 токенов на пользователя;
  изображения не сохраняются — в журнале `schematic_checks` только метаданные.
- Модель: vision-модель через polza.ai (strict JSON schema, primary + fallback);
  ключ провайдера хранится только на сервере.
- План и ограничения: [docs/schematic-check/PLAN.md](docs/schematic-check/PLAN.md).

### Интерфейс

- Светлая и тёмная темы, адаптив от 375 px.
- Шрифты Roboto и JetBrains Mono подключены локально, без Google Fonts.
- `prefers-reduced-motion`: контент виден сразу, 3D заменено PNG.
- PWA: манифест, service worker, офлайн-оболочка для основных страниц.

## Стек

- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4,
  shadcn/ui (Base UI), Motion, GSAP, three + `@react-three/fiber`,
  `@supabase/supabase-js`.
- **Backend:** FastAPI (Python), Supabase Auth, Postgres + RLS, pgvector,
  PostgREST RPC.
- **AI:** polza.ai (OpenAI-совместимый API), strict JSON schema, эмбеддинги
  `openai/text-embedding-3-small` (1536).

## Быстрый старт

Требования: Node.js ≥ 22.18, Python 3.12+ (для backend), проект Supabase
(для `/schematic` и AI-проверки). Инструменты `/tools` работают без backend.

### Frontend

```bash
npm install
cp .env.example .env.local      # Windows: copy .env.example .env.local
npm run dev                     # http://localhost:3000
```

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate          # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env            # заполнить SUPABASE_URL, publishable key, POLZA_API_KEY
uvicorn main:app --reload --port 8000
```

Миграции Supabase (`supabase/migrations/0001_init.sql` … `0005_schematic_checks.sql`)
применяются по порядку в SQL Editor; подробности — [backend/README.md](backend/README.md).

### Команды

```bash
npm run dev        # dev-сервер
npm run build      # production-сборка
npm run lint
npm run typecheck
npm run format
npm run check      # lint + typecheck + unit + build
```

Пересборка 3D-модели (нужен исходник `resourse/Plate.stp`, в git не хранится):

```bash
npm run model:pcb      # STEP → оптимизированный GLB
npm run model:pcb:stl  # резервный путь из STL
```

## Конфигурация

Публичные переменные фронтенда (`.env.local`, шаблон — `.env.example`):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` — проект Supabase;
- `NEXT_PUBLIC_API_URL` — адрес API (`http://127.0.0.1:8000` локально, `/api` в production).

Переменные backend (`backend/.env`, шаблон — `backend/.env.example`):

- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `CORS_ORIGINS`;
- `SUPABASE_SERVICE_KEY` — только для локального CLI (ingestion, seeds), не для API;
- `POLZA_API_KEY`, `POLZA_BASE_URL`, `LLM_MODEL`, `LLM_FALLBACK_MODEL`,
  `LLM_MAX_TOKENS`, `AI_TOTAL_TIMEOUT_SECONDS`, `AI_MAX_ATTEMPTS`;
- `EMBEDDING_MODEL`, `EMBEDDING_DIMENSIONS`, `RAG_TOP_K`;
- `CONTEXT7_API_KEY` — только для подготовки корпуса документации.

Секреты не коммитятся; `.env*` в `.gitignore`.

## AI-проверка схем

`/schematic` принимает одно изображение PNG/JPG/WebP (≤3 МБ, ≤4096 px,
≤12 Мп) и возвращает структурированный отчёт по strict JSON schema
(`summary`, `verdict`, `findings`, `questions`, `unreadable`). Сервер
валидирует ответ и пишет в журнал `schematic_checks` только метаданные:
хэш, размеры, модель, токены, стоимость и latency; само изображение не
сохраняется.

- Лимиты: 3 проверки в день, 25 000 токенов в день на пользователя,
  глобальный дневной бюджет токенов/стоимости; квота — `GET /schematic/quota`.
- Модель по умолчанию: `deepseek/deepseek-v4.1-flash-1214` (primary,
  `reasoning_effort=none`) + `qwen/qwen4-35b-a3b` (fallback); ключ провайдера
  хранится только на backend.
- Настройки — в `backend/.env.example` (`SCHEMATIC_*`), план —
  [docs/schematic-check/PLAN.md](docs/schematic-check/PLAN.md).

## Отправка формы

Форма `/feedback` отправляет сообщения через [Web3Forms](https://web3forms.com)
— статический сервис без своего бэкенда. Ключ лежит в
`components/feedback-form.tsx` (`WEB3FORMS_KEY`): он публичный по дизайну
сервиса, ограничение по домену настраивается в панели Web3Forms.

- Переменные окружения не нужны.
- Запрос идёт с клиента напрямую на `https://api.web3forms.com/submit`.
- При недоступности сервиса форма показывает ошибку и сохраняет введённый
  текст; honeypot (`botcheck`) отсекает ботов.

## Production

Приложение доступно онлайн: <https://engineering-toolbox-livid.vercel.app>.
Деплой, health-эндпоинты и мониторинг описаны в
[docs/OPERATIONS.md](docs/OPERATIONS.md); деплой и откат —
[docs/RUNBOOK.md](docs/RUNBOOK.md).

## Документация

- [architecture.md](architecture.md) — схема данных, RLS, AI-функция backend.
- [docs/api.md](docs/api.md) — контракт API.
- [DESIGN.md](DESIGN.md) и [design-system/MASTER.md](design-system/MASTER.md) — дизайн-система.
- [docs/research/PROBLEM-RESEARCH.md](docs/research/PROBLEM-RESEARCH.md) — исследование проблем и обоснование фич.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) — тесты, CI и гейты качества.
- [docs/OPERATIONS.md](docs/OPERATIONS.md) — production, деплой, health, мониторинг.
- [docs/PROCESS.md](docs/PROCESS.md) — агентный процесс, GSD и метрики.
- [docs/security-audit.md](docs/security-audit.md) — security-аудит.
- [docs/e2e-report.md](docs/e2e-report.md) — e2e-сценарии.
- [docs/COURSE-REPORT.md](docs/COURSE-REPORT.md) — отчёт по этапам.
- [backend/README.md](backend/README.md) — запуск API, миграции, тесты доступа.
- [MEMORY.md](MEMORY.md) — решения, проверенные факты, ограничения.
