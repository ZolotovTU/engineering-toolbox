# PROBE

Локальный веб-инструмент для embedded-разработчиков и электронщиков:
protobuf wire decoder, CRC/контрольные суммы, разбор и сборка кадров Modbus RTU,
электронные калькуляторы. Плюс лендинг и форма обратной связи — MVP по
программе курса UX/UI.

**Стек:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4,
shadcn/ui (Base UI, `base-mira`), Motion, GSAP, three + `@react-three/fiber`,
`@supabase/supabase-js` (библиотека).

## Возможности

| Маршрут     | Что делает                                                            |
| ----------- | --------------------------------------------------------------------- |
| `/`         | Лендинг: hero с 3D-платой → инструменты → доверие → цены/FAQ → заявка |
| `/tools`    | Инструмент: 4 вкладки, share-link, состояние в `localStorage`         |
| `/feedback` | Форма обратной связи (баг / идея / вопрос) через Web3Forms            |
| `/login`    | Вход в библиотеку через Supabase Auth                                 |
| `/library`  | Справочник электронщика и карты регистров на живых данных             |
| `/library/[mapId]` | Карта: версии, редактор регистров, публикация, экспорт `.h`     |
| `/library/assist`  | Ответы по документации с цитатами и источниками                |

- **Protobuf:** wire types 0/1/2/5, legacy-группы, 64-битные значения через
  `BigInt`, ошибки со смещением.
- **CRC:** 9 алгоритмов (CRC-16/Modbus, ARC, CCITT-FALSE, XMODEM, CRC-32, sum8,
  sum16, xor8, LRC), вывод LE/BE, self-test по эталонным векторам.
- **Modbus RTU:** парсер кадров 0x01–0x06 с проверкой CRC, кодировщик запросов.
- **Калькуляторы:** закон Ома, делитель напряжения, резистор для светодиода
  (+E24), RC-фильтр, цветовая маркировка 4/5 полос.
- **Share-link:** `?tab=crc&input=…` восстанавливает вкладку и ввод; кнопка
  «поделиться» копирует ссылку.

## Команды

Все команды выполняются из этой папки:

```bash
npm run dev        # http://localhost:3000
npm run build
npm run lint
npm run typecheck
npm run format     # prettier для **/*.{ts,tsx}
```

Пересборка 3D-модели (нужен исходник `resourse/Plate.stp`, в git не хранится):

```bash
npm run model:pcb      # STEP → оптимизированный GLB
npm run model:pcb:stl  # резервный путь из STL
```

## Отправка формы

Форма `/feedback` отправляет сообщения через [Web3Forms](https://web3forms.com)
— статический сервис без своего бэкенда. Ключ лежит в
`components/feedback-form.tsx` (`WEB3FORMS_KEY`): он публичный по дизайну
сервиса, а ограничение по домену настраивается в панели Web3Forms.

- Переменные окружения не нужны.
- Получатель писем — адрес, указанный при регистрации формы.
- Серверный роут не используется: запрос идёт с клиента напрямую на
  `https://api.web3forms.com/submit`.
- При недоступности сервиса форма показывает ошибку и сохраняет введённый
  текст; honeypot (`botcheck`) отсекает ботов.

## Библиотека (Supabase)

`/login` и `/library` работают с API и Supabase, поэтому нужны переменные
из `.env.example` в `.env.local`: URL проекта, publishable key и адрес API.
Backend запускается отдельно:

```bash
cd backend
uvicorn main:app --port 8000
```

Без входа `/library` показывает приглашение войти, `/tools` остаётся
полностью офлайн. Проверка живого сценария: `python tests/ui/library.py`
(вход, 46 записей справочника, поиск E24, создание карты, регистр, публикация
v1, экспорт `.h`, новая версия и публикация v2, вопрос ассистенту, очистка).

## AI-помощник

`/library/assist` отвечает только по выжимкам из `docs/knowledge/` и записям
справочника, всегда показывая источник. Провайдер — polza.ai (OpenAI-совместимый):
`google/gemma-3-27b-it`, резерв `mistralai/mistral-small-24b-instruct-2501`,
эмбеддинги `openai/text-embedding-3-small` (1536). Ключ — `POLZA_API_KEY`
в `backend/.env` (только сервер).

```bash
cd backend
python cli.py ingest-docs          # выжимки -> chunks -> embeddings
python cli.py search-docs "GPIO"   # поиск без LLM
python cli.py embed-one "GPIO"     # один эмбеддинг: модель, длина, usage
python cli.py evals --base http://127.0.0.1:8000   # 10 кейсов в CSV
```

Лимит — 20 вопросов в час на пользователя, журнал в `qa_runs`; невалидный
ответ (чужая цитата, число не из источника) не показывается как успех.

**Редактор справочника:** пользователь с ролью `editor` видит кнопки «Новая
запись» и «править», может создавать и изменять записи, включая черновики;
удаление доступно только роли `admin`. Черновики помечены бейджем `draft`.

## Тесты

```bash
npm run check       # lint + typecheck + unit + build — гейт перед push
npm run test        # unit: расчёты и protobuf-векторы
npm run test:ui     # Playwright: вкладки, форма, a11y (нужен dev-сервер)
```

Подробности — `tests/README.md`.

**Про CI:** GitLab требует подтверждения личности для запуска пайплайнов на
своих раннерах, а Россия в списке поддерживаемых стран отсутствует. Поэтому
гейт качества — `npm run check` локально плюс сборка на Vercel при каждом push:
красный билд блокирует деплой. Конфиг GitLab CI из репозитория убран, чтобы не
показывать заведомо красный пайплайн.

## Шрифты

Roboto и JetBrains Mono лежат в `app/fonts/*.woff2` (latin + cyrillic),
подключены через `app/fonts.css`. Сборка не обращается к Google Fonts, поэтому
работает и на российском хостинге.

- **PWA**: `app/manifest.ts` + `public/sw.js` + `components/pwa-register.tsx`.
  Воркер кэширует оболочку (`/`, `/tools`, `/feedback`, `/icon.svg`,
  `/manifest.webmanifest`) и хешированные чанки `/_next/static/`; навигация —
  network-first с офлайн-фолбэком. Регистрация только в production.

## Деплой

Репозиторий: <https://gitlab.com/ztu-group924042/engineering-toolbox>.
Production: <https://engineering-toolbox-livid.vercel.app>. Vercel: проект
`engineering-toolbox` (team ZTU_team), root directory `./` — в этом репозитории
корень и есть приложение.

**Важно:** адреса вида `engineering-toolbox-<hash>-ztu-team.vercel.app` —
immutable deployment URL; после передеплоя они отдают `DEPLOYMENT_NOT_FOUND`.
Публичная ссылка — только production-алиас `engineering-toolbox-livid.vercel.app`.

### Vercel (основной)

1. Импорт GitLab-репозитория: `vercel.com/new` → «Continue with GitLab» →
   проект `engineering-toolbox` → **root directory `./`**.
2. Переменные окружения (Project → Settings → Environment Variables):
   - фронт: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
     `NEXT_PUBLIC_API_URL=/api` (если не задать, production-сборка сама
     использует `/api`; локально в `.env.local` — `http://127.0.0.1:8000`);
   - API-функция: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
     `POLZA_API_KEY`, `LLM_MODEL`, `LLM_FALLBACK_MODEL`, `LLM_MAX_TOKENS`,
     `AI_TOTAL_TIMEOUT_SECONDS`, `AI_MAX_ATTEMPTS`, `EMBEDDING_MODEL`,
     `EMBEDDING_DIMENSIONS`, `RAG_TOP_K`.
3. API — одна Python-функция `api/index.py`: `vercel.json` переписывает
   `/api/*` на неё (`maxDuration` 60 с, `includeFiles: backend/**`). Локально
   тот же код запускается через `uvicorn` из `backend/`.
4. `main` — production, ветки и MR — preview. Проверить на preview вход,
   каталог, карту, публикацию и вопрос ассистенту.
5. **Settings → Deployment Protection → Vercel Authentication = Disabled**,
   иначе публичная ссылка просит логин Vercel.

CLI-вариант:

```bash
npm i -g vercel
vercel login
vercel          # preview
vercel --prod   # production
```

### TimeWeb Cloud (резерв для РФ)

App Platform → приложение из GitLab → Framework `Next.js`, **включить SSR**,
сборка `npm run build`, запуск `npm start`. API при таком варианте нужен
отдельный Python-хостинг (`uvicorn main:app`), а `NEXT_PUBLIC_API_URL`
указывает на его адрес.

## Проверки перед сдачей

- `npm run lint`, `npm run typecheck`, `npm run build`.
- `/`, `/tools`, `/feedback`, `/library`, `/library/[mapId]`, `/library/assist`
  в light и dark; 375 / 768 / 1024 / 1440 px.
- `prefers-reduced-motion`: контент виден сразу, 3D заменено PNG.
- Share-link открывается в чистой вкладке; форма доходит до «спасибо».
- Публичная ссылка проверяется в инкогнито и с телефона.

## Сдача ДЗ по backend

| Требование курса | Что сдаётся |
| --- | --- |
| Схема данных из PRD | `architecture.md`: 8 таблиц, связи, RLS, бизнес-сценарий публикации |
| БД и доступ агента | Supabase Cloud, миграции `0001–0004`; MCP-серверы `supabase` и `supabase-admin` в `opencode.json` |
| Auth, RLS, негативные тесты | Supabase Auth; `backend/tests/test_access_rls.py` — 8/8 на живом проекте; `scripts/check_supabase.py` — у `anon` нет доступа |
| API по спеке через TDD | `docs/api.md` → FastAPI; 47 контрактных тестов, Swagger `/docs` |
| Фронт на живых данных | `/login`, `/library`, `/library/[mapId]`, `/library/assist` |
| AI-фича | ответы по документации и справочнику с цитатами, лимит 20/час, evals 10/10 |

Скриншоты живого сценария:

![Лендинг и переход в библиотеку](docs/screenshots/landing.png)

![Карта регистров: версии и публикация](docs/screenshots/register-map.png)

![Ответ ассистента со ссылкой на источник](docs/screenshots/assist.png)

![Редактор справочника для роли editor](docs/screenshots/catalog-editor.png)

### Как проверить

```bash
# backend
cd backend
python -m pytest -q                                  # 47 контрактных
python -m pytest -m integration tests/test_access_rls.py -q   # 8 RLS
python scripts/check_supabase.py                     # схема и права anon
python scripts/smoke_api.py                          # сквозной сценарий

# frontend (в корне)
npm run check                                        # lint, types, unit, build
python tests/ui/library.py                           # вход, каталог, карта, AI
python tests/ui/a11y.py                              # axe: 0 нарушений
```

### Что осталось до публичной ссылки

- push ветки `beckend` и merge в `main`;
- переменные Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
  `NEXT_PUBLIC_API_URL=/api`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `POLZA_API_KEY`, `LLM_MODEL`, `LLM_FALLBACK_MODEL`, `EMBEDDING_MODEL`,
  `EMBEDDING_DIMENSIONS`, `RAG_TOP_K`;
- проверка `https://<домен>/api/health` и `GET /api/ai/health` с токеном.

## Документация проекта

- `TZ.md` — требования и чек-лист приёмки.
- `PLAN.md` — этапы работ.
- `DESIGN.md` — обзор дизайн-системы.
- `architecture.md` — схема данных, RLS и AI-функция backend-этапа.
- `docs/api.md` — контракт API (до кода).
- `backend/README.md` — запуск API, миграция, тесты доступа.
- `design-system/MASTER.md`, `design-system/pages/*` — контракт по токенам,
  страницам и состояниям.
- `../MEMORY.md` — решения, проверенные факты, известные ограничения.
