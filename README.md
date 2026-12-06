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

## Production Ready

[![CI](https://github.com/ZolotovTU/engineering-toolbox/actions/workflows/ci.yml/badge.svg)](https://github.com/ZolotovTU/engineering-toolbox/actions/workflows/ci.yml)

- **Production:** <https://engineering-toolbox-livid.vercel.app>
- **GitHub:** <https://github.com/ZolotovTU/engineering-toolbox> (GitLab —
  зеркало: <https://gitlab.com/ztu-group924042/engineering-toolbox>)
- **Health:** `/api/health` (liveness), `/api/readyz` (Supabase readiness)
- **Мониторинг:** `.github/workflows/uptime.yml` проверяет `/api/readyz`
  каждые 15 минут; UptimeRobot — опционально.
- **Security-аудит:** [docs/security-audit.md](docs/security-audit.md) —
  gitleaks, pip-audit, npm audit и semgrep: 0 находок; OWASP Top 10 разобран.
- **E2E:** [docs/e2e-report.md](docs/e2e-report.md) — три golden-сценария
  (инструменты/share-link, форма, библиотека) + скриншоты.
- **Runbook:** [docs/RUNBOOK.md](docs/RUNBOOK.md) — деплой, откат, логи,
  инциденты и ротация ключей.
- **Гейт merge:** branch protection на `main` требует PR и зелёный `ci-gate`
  (strict, `enforce_admins`, без force-push и удаления ветки). Красный CI
  блокирует merge; production-деплой запускается только после зелёного CI на
  `main`.
- **Production smoke:** `python scripts/smoke_prod.py --production` — 21/21
  (страницы, security-заголовки, health, readyz, 401 на `/me`, 404 на openapi).
- **AI-ревью:** `.github/workflows/review.yml`; QA-ревью — Claude Haiku 5.5,
  code review — GLM-5.3 Flash, оба read-only и оба комментария остаются в PR.

![Зелёный CI](docs/screenshots/ci-green.png)

![Зелёные проверки PR](docs/screenshots/checks.png)

Зелёные проверки PR: `ci-gate`, `e2e`, `node`, `python`, `security`,
`tests-guard` и `AI Review` — merge разрешён только после них.

Внешний шаг, который остаётся за владельцем: опциональный монитор UptimeRobot
на `/api/readyz` (GitHub-воркфлоу `Uptime` уже проверяет его каждые 15 минут).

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
npm run check             # lint + typecheck + unit + build — локальный гейт
npm run test:unit         # node:test: расчёты, CRC, Modbus, protobuf, hex, SI
npm run test:unit:coverage
npm run test:ui           # Playwright: вкладки, форма, a11y (нужен dev-сервер)
cd backend && python -m pytest -q          # 184 тестов
python -m pytest tests/e2e -q              # G1/G2 (dev-сервер)
python scripts/run_live_e2e.py             # G3 (backend + Supabase)
```

Подробности — `tests/README.md`.

**CI (GitHub Actions):** `ci.yml` гоняет на каждый PR lint, typecheck, unit +
coverage, build, backend pytest + coverage, offline e2e и security-сканеры.
Обязательная проверка branch protection — `ci-gate`. GitLab остаётся зеркалом;
его пайплайны не запускаются (верификация личности и ограничения РФ).

## Шрифты

Roboto и JetBrains Mono лежат в `app/fonts/*.woff2` (latin + cyrillic),
подключены через `app/fonts.css`. Сборка не обращается к Google Fonts, поэтому
работает и на российском хостинге.

- **PWA**: `app/manifest.ts` + `public/sw.js` + `components/pwa-register.tsx`.
  Воркер кэширует оболочку (`/`, `/tools`, `/feedback`, `/icon.svg`,
  `/manifest.webmanifest`) и хешированные чанки `/_next/static/`; навигация —
  network-first с офлайн-фолбэком. Регистрация только в production.

## Деплой

GitHub: <https://github.com/ZolotovTU/engineering-toolbox> (основной).
GitLab: <https://gitlab.com/ztu-group924042/engineering-toolbox> (зеркало).
Production: <https://engineering-toolbox-livid.vercel.app>. Vercel: проект
`engineering-toolbox` (team ZTU_team), root directory `./` — в этом репозитории
корень и есть приложение.

Деплой — `.github/workflows/deploy.yml`: после успешного CI на `main`
(`workflow_run`) GitHub Actions выполняет `vercel pull → vercel build --prod →
vercel deploy --prebuilt --prod`, затем `scripts/smoke_prod.py --production`;
при падении smoke — `vercel rollback`. Тот же workflow можно запустить вручную
(`workflow_dispatch`) для повторного деплоя `main`. Vercel собирает
Python-функцию `api/index.py`, поэтому в runner ставится `uv`. Секреты:
`VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`; переменная `PROD_URL`.

**Важно:** адреса вида `engineering-toolbox-<hash>-ztu-team.vercel.app` —
immutable deployment URL; после передеплоя они отдают `DEPLOYMENT_NOT_FOUND`.
Публичная ссылка — только production-алиас `engineering-toolbox-livid.vercel.app`.

### Vercel (основной)

1. Проект уже создан; Git-интеграция не используется — сборку и деплой делает
   GitHub Actions (см. выше). Root directory — `./`.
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
4. Прод обновляется только workflow `Deploy` после зелёного CI на `main`;
   preview-деплои из Git не используются.
5. **Settings → Deployment Protection → Vercel Authentication = Disabled**,
   иначе публичная ссылка просит логин Vercel.

CLI-вариант:

```bash
npm i -g vercel
vercel login
vercel          # preview
vercel --prod   # production
```

### Health и мониторинг

- `GET /api/health` — liveness, без авторизации.
- `GET /api/readyz` — readiness: `/auth/v1/settings` валидирует publishable-ключ,
  `/rest/v1/` проверяет PostgREST; таймаут 2 с, кэш 10 с. `401` PostgREST на
  publishable-ключ — это доступность сервиса; неверный ключ ловит Auth.
- `GET /api/ai/health` — диагностика AI (нужен токен).
- Каждый ответ API содержит `X-Request-ID`; Vercel logs пишут JSON
  `request_id / method / path / status / duration_ms` без тел и токенов.
- GitHub `uptime.yml` — проверка каждые 15 минут; падение видно в GitHub
  Actions и в уведомлениях watchеров репозитория.
- `python scripts/smoke_prod.py --production` — 21 проверка прода.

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
| БД и доступ агента | Supabase Cloud, миграции `0001–0004`; read-only MCP-сервер `supabase` в `opencode.json` |
| Auth, RLS, негативные тесты | Supabase Auth; `backend/tests/test_access_rls.py` — 8/8 на живом проекте; `scripts/check_supabase.py` — у `anon` нет доступа |
| API по спеке через TDD | `docs/api.md` → FastAPI; 184 контрактных тестов, Swagger `/docs` |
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
python -m pytest -q                                  # 184 контрактных
python -m pytest -m integration tests/test_access_rls.py -q   # 8 RLS
python scripts/check_supabase.py                     # схема и права anon
python scripts/smoke_api.py                          # сквозной сценарий

# frontend (в корне)
npm run check                                        # lint, types, unit, build
python tests/ui/library.py                           # вход, каталог, карта, AI
python tests/ui/a11y.py                              # axe: 0 нарушений
```

### Публичная ссылка

Публичная ссылка уже работает: <https://engineering-toolbox-livid.vercel.app>.
Прод обновляется автоматически после зелёного CI; проверка —
`python scripts/smoke_prod.py --production` (21/21).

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
