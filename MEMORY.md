# MEMORY.md — память проекта

Накопленный контекст для будущих сессий: решения, проверенные факты, статус.
Обновлять по итогам каждой рабочей сессии (см. «Как обновлять» в конце).

## Статус

- 2026-12-16: **AI-проверка схем реализована** — `/library` удалён из
  фронтенда, добавлена `/schematic` (auth gate, drag-and-drop/вставка,
  клиентское сжатие до ≤4096 px / ≤12 Мп / ≤3 МБ, отчёт с findings и
  confidence). Backend: `POST /schematic-check`, `GET /schematic/quota`,
  `backend/schematic.py` (валидация PNG/JPEG/WebP, strict JSON schema),
  vision-адаптер polza.ai, квоты 3/день + 25 000 токенов/день + глобальный
  бюджет, журнал `schematic_checks` без изображений (миграция `0005`
  применена через Supabase MCP). Live-пробы на реальной схеме: primary
  `deepseek/deepseek-v4.1-flash-1214` с `reasoning_effort=none` (5.3 с,
  2211 токенов, валидный JSON, 0.023 ₽, увидел C19/C20, VD10–VD12, J3/J5),
  fallback `qwen/qwen4-35b-a3b` (~10 с, валидный JSON, 0.018–0.032 ₽);
  `gemma-4-26b-a4b-it` (~13 с, ~0.038 ₽); `mistral-small-3.2` быстрый, но
  вывод общий (`unreadable`); `qwen3-vl-30b` подробнее, но 23–44 с;
  reasoning-модели без `reasoning_effort=none` (`qwen4`, `glm-5.3-flash`,
  `claude-haiku-5.5`) вернули пустой `content`. Тесты: 124 frontend unit,
  222 backend, e2e 5/5, a11y 0 нарушений.
- 2026-12-15: **PROBE-02 SMD-декодер реализован** — `lib/smd.ts` (EIA-96,
  3/4-значные, R/K, поворот, конденсаторы, обратный поиск), панель
  `SMD-маркировка` внутри вкладки «Калькуляторы» (не отдельная вкладка),
  `tests/unit/smd.test.mjs` (118 unit всего) и `tests/ui/smd.py`; a11y —
  0 нарушений на публичных страницах. Контракт — `docs/smd-marking/CONTRACT.md`.
- 2026-12-15: **P0 документации выполнен** — README очищен до продуктового
  описания; добавлены `docs/research/PROBLEM-RESEARCH.md`,
  `docs/DEVELOPMENT.md`, `docs/OPERATIONS.md`, `docs/PROCESS.md`,
  `docs/COURSE-REPORT.md`. Исследование зафиксировало выбор EIA-96/passive
  SMD decoder; SOT-23/fuse lookup отложен (нужен курируемый справочник с
  источниками). Следующий шаг — PROBE-02: контракт и красные тесты SMD-декодера.
- 2026-11-03: каркас инициализирован — Next.js 16.4.3 + React 19.3.1 +
  TypeScript + Tailwind v4 + shadcn/ui в `engineering-toolbox/` (переименован
  из `next-app`); lint/typecheck чистые, dev-сервер проверен. Проект привязан
  к VS Code (`.vscode/` в корне).
- 2026-11-03: **этап 0 завершён** — хаб с вкладками (keepMounted), утилиты
  hex/SI в `lib/`, чекпоинт пройден.
- 2026-11-03: **этап 2 завершён** — вкладка Modbus RTU: `lib/modbus.ts`
  (парсер 0x01–0x06 с CRC и исключениями, кодировщик запросов), UI с
  векторами и формой. Следующий: этап 3 — калькуляторы.
- 2026-11-05: подключён бесплатный реестр **Tailark OSS** — namespace
  `@tailark-oss` в `engineering-toolbox/components.json`; CLI видит 259
  элементов (Mist, Dusk, Veil), API-ключ не нужен.
- 2026-11-05: установлена **Veil hero-section-5** — `components/hero-section-5.tsx`,
  `components/logo.tsx`, отдельный `components/ui/veil-button.tsx` (глобальная
  кнопка не перезаписана), превью `/veil-preview`. В `next.config.ts` добавлен
  `images.remotePatterns` для `images.unsplash.com`. `@tailark/header-1`
  недоступен без платного плана (401), но у hero-section-5 свой header.
- 2026-11-05: **сделан лендинг на `/`**, инструмент перенесён на `/tools`
  (`app/tools/page.tsx`). Лендинг — `components/landing/` (hero, features,
  footer, декоративный мокап окна вместо скриншота), проектная изумрудная
  тема и кнопки. `lang="ru"`, метаданные в `app/layout.tsx`. Исходный
  Veil-блок оставлен на `/veil-preview` как референс.
- 2026-11-10: установлен скилл **ui-ux-pro-max** (+ design, design-system,
  ui-styling, brand, banner-design, slides) в `.opencode/skills/`; Python
  3.13 работает через `python`. По его рекомендациям применён вариант
  **Terminal Precision + Bento**: JetBrains Mono (latin+cyrillic) вместо
  Geist Mono, mono-заголовки и метки, сетка вместо blur, bento-сетка фич
  с мини-превью, изумруд только для CTA и статусов OK.
- 2026-11-10: **стиль унифицирован** — `components/tool-panel.tsx` (нумерованные
  секции во всех вкладках), mono-база у Button/Badge/Input/Textarea,
  mono-меню вкладок, статус-чип `local · no server`, `role="alert"` у ошибок.
  Создан `DESIGN.md` — единый источник правды по токенам, типографике и
  паттернам страниц.
- 2026-11-10: **сформирована дизайн-система** в
  `engineering-toolbox/design-system/` — `MASTER.md`, `pages/landing.md`,
  `pages/tools.md`, `tokens.json`; вкладки на <768 px переключаются на
  горизонтальное меню с прокруткой (`useSyncExternalStore`).
- 2026-11-10: проведена ревизия `AGENTS.md`: актуализированы маршруты,
  дизайн-система, Tailark, UI-скиллы и обязательные проверки; `MEMORY.md`
  синхронизирован с текущим состоянием.
- 2026-11-10: в hero добавлена **3D-модель платы** (`Plate.stp` → цветной
  GLB): two-column hero, `PcbVisual`/`PcbModel`, 1.14 МБ / 75 678 трис /
  14 материалов, PNG-fallback 146 КБ; только desktop, пауза вне экрана.
  Добавлены `occt-import-js`, `scripts/step-to-glb.mjs`, `model:pcb` и
  токен `--success` для статусов OK.
- 2026-11-14: **курс UX/UI → MVP.** Проведён аудит трёх уроков
  (`C:\GitLocal\docs_course\ux_ui`) и ДЗ. Зафиксированы границы: MVP =
  инструмент v1 (CRC + Modbus + калькуляторы + protobuf) + лендинг 5 экранов +
  форма обратной связи + share-link + публичная ссылка. Обновлены `TZ.md`
  (раздел «MVP и сдача курса», адаптив и деплой переведены из «не целей» в
  цели), `PLAN.md` (этапы 6–9, этапы 3–4 помечены блокерами MVP), `AGENTS.md`.
  Решения: хостинг — **Vercel** (резерв TimeWeb), анимации — **Motion для
  секций + GSAP в hero** (Spline не берём — свой STEP→GLB сильнее).
- 2026-11-14: **MVP собран.** Вкладки 3 и 4 закрыты: `lib/calc.ts`
  (Ом/делитель/LED+E24/RC/цветовые полосы, SI-ввод) и `lib/protobuf.ts`
  (wire types 0/1/2/5, группы, BigInt, ошибки со смещением). Share-link и
  persist — `hooks/use-persisted.ts` на `useSyncExternalStore` (React
  Compiler в Next 16 запрещает `setState` в эффекте). Лендинг расширен до
  пяти экранов (`trust`, `pricing`, `cta`), добавлены `/feedback` и
  `app/api/feedback/route.ts` (Telegram, honeypot, rate limit 5/10 мин).
  Моушн: `Reveal` на Motion, GSAP `SplitText` + `ScrollTrigger` в hero,
  reduced-motion и no-JS закрыты CSS/noscript. Обновлены README,
  `.env.example`, `design-system/pages/feedback.md`.
- 2026-11-14: **проверки и коммиты.** `lint` / `typecheck` / `build` чистые;
  Playwright-прогон (Python) — 60+ проверок: share-link, persist, 4 вкладки,
  лендинг, FAQ, форма (валидация, honeypot, 400/503), 375 px, обе темы,
  reduced-motion, no-JS. Коммиты: `0c39036` (MVP-код), `ddc4a45` (документы).
  На тот момент оставалось: репозиторий GitHub + Vercel (нужны аккаунт и `gh`/`vercel`).
- 2026-11-14: **production live** — `https://engineering-toolbox-livid.vercel.app`
  (GitLab → Vercel, root `./`); 23/23 браузерных проверок на проде.
  Форма переведена на **Web3Forms** (ключ `66f10bef-…` в компоненте),
  серверный роут удалён. Документы проекта (`TZ`, `PLAN`, `DESIGN`, `MEMORY`,
  `AGENTS`) перенесены из корня воркспейса внутрь репозитория и попадают в
  сдачу. Ветка `main` = production.
- 2026-11-14: **переименование в PROBE** и чистка текста. Название
  «Инженерный комбайн» заменено на **PROBE** (метаданные, hero, README, форма,
  документы). Исправлена грамматика (`4 байтов`, `счётчик байтов`, `должна
быть цифровой`, `физически корректного`), убраны ложные обещания
  («данные не покидают браузер», «0 серверных вызовов»), унифицированы CTA и
  термины (светодиод/E24). Удалён демо-мусор: `/veil-preview`,
  `hero-section-5`, `logo`, `veil-button`, `hex-probe`, `si-probe`,
  хук-реэкспорты; `next.config.ts` очищен от unsplash-паттерна.
- 2026-11-14: **схемы калькуляторов** — `components/calc-schemas.tsx`:
  пять SVG в стиле ГОСТ/IEC (источник, резистор, делитель, светодиод,
  RC-фильтр, цветные полосы). Рисуются `currentColor`, кроме физических
  цветов полос из `BAND_COLORS`; на мобильном уходят под поля.
  `design-system/pages/tools.md` дополнен разделом «5a. Схемы».
- 2026-11-14: **подсветка и схемы кадра.** Вычисленные величины на схемах
  выделены `text-primary`, введённые остаются нейтральными; добавлена схема
  кадра Modbus RTU с реальными байтами и подсветкой CRC. Активный инструмент
  в меню — `bg-primary` + `text-primary-foreground`. Исправлен белый список
  нативного `select` в тёмной теме: `color-scheme` + токены `--popover`
  для `option` (баг из скриншота пользователя).
- 2026-11-14: блок доверия переименован в «Как устроен PROBE», иконки
  `ShieldCheck` / `WifiOff` / `Cpu`; во вкладки добавлены `Binary`, `Hash`,
  `Cable`, `Calculator` (те же, что на карточках лендинга).
- 2026-11-14: тип обращения на `/feedback` переведён с нативного `select`
  на Base UI `Select`: выбранный пункт — изумрудный (`bg-primary` +
  `text-primary-foreground`), список в `bg-popover` без blur; значения
  маппятся через `items`, чтобы в триггере показывалась метка, а не `idea`.
- 2026-11-14: **все `select` переведены на Base UI**: тип обращения, функция
  Modbus и цветные полосы резистора. Подсветка пункта изумрудная, у полос —
  кружок цвета в списке и в триггере; CSS-костыль для `option` удалён.
- 2026-11-14: **единицы измерения списком** — `lib/units.ts` + `UnitField`:
  R (Ом/кОм/МОм), C (пФ…Ф), fc (Гц/кГц/МГц). Старые значения с SI-суффиксом
  совместимы (суффикс важнее выбранной единицы), состояние хранится с ключами
  `rUnit`/`cUnit`/`fcUnit`.
- 2026-11-14: **фильтр ввода и порядок вкладок.** Числовые поля не принимают
  буквы (`sanitizeDecimal` / `sanitizeInteger`), «Калькуляторы» перенесены
  первой и стали вкладкой по умолчанию. A11y-аудит axe-core: 0 нарушений на
  `/`, `/tools`, `/feedback` в обеих темах (исправлены 6 полей без label
  в `UnitField` и контраст подписи в мокапе).
- 2026-11-14: **P1: тесты, CI, шрифты, Lighthouse.** Тесты перенесены в
  `tests/` (`npm test`, `npm run test:ui`), добавлен `.gitlab-ci.yml`
  (lint/typecheck/unit/build). `npm audit fix` обновил 12 пакетов; остались
  12 moderate в dev-инструментах shadcn/typescript-eslint (fix только через
  ломающий downgrade). Шрифты self-hosted: `app/fonts/*.woff2` + `fonts.css`,
  8 файлов ~209 КБ, запросов к Google при загрузке — 0. Lighthouse mobile на
  локальном prod: 80 / 100 / 100 / 100 (TBT 890 мс на 4× CPU), добавлен
  `<main>` на лендинг.
- 2026-11-14: **P2: единицы U/I/P, схема ответа Modbus, PWA.** `UnitField`
  теперь и для напряжения (В/мВ/кВ), тока (А/мА/мкА) и мощности (Вт/мВт/мкВт);
  If пересчитывается в мА для `ledResistor`. Схема кадра Modbus показывает
  раскладку ответа (счётчик + данные) с реальными байтами. Добавлены
  `app/manifest.ts`, `public/sw.js`, `public/icon.svg` и `PwaRegister`:
  офлайн-оболочка и кэш `/_next/static/`, проверено перезагрузкой offline.
  Тесты: `units_all.py`, `modbus_response.py`, `pwa.py`.
- 2026-11-14: **CI отключён по политике GitLab.** Пайплайн не запускается без
  подтверждения личности, Россия в списке стран отсутствует. `.gitlab-ci.yml`
  удалён, добавлен `npm run check` (lint → typecheck → unit → build); гейт —
  локальные проверки + сборка Vercel на каждый push.
- 2026-11-14: **прод обновлён до PROBE** (merge `c094c83`): на
  `https://engineering-toolbox-livid.vercel.app` — новое имя, схемы
  калькуляторов, подсветка вычисленного, схема кадра/ответа Modbus, единицы
  U/I/R/C/P/fc, PWA (`/manifest.webmanifest` — 200), «Калькуляторы» первыми.
  Production-набор `tests/ui/production.py --anycast`: 27/27 проверок. Форма
  на этой сети отдаёт mailto-фолбэк (Web3Forms заблокирован), доставку нужно
  подтвердить из сети пользователя.
- 2026-11-14: **перед сдачей.** Полный прогон: `npm run check` (36 unit),
  100+ UI-проверок, axe 0 нарушений, production 27/27. Найден и исправлен
  баг раскладки: ориентация вкладок зависела от JS-гидратации, из-за чего
  при смене ширины на мгновение появлялся горизонтальный скролл (+97 px).
  Раскладка `Tabs`/`TabsList` переведена на CSS-медиазапросы
  (`flex-col md:flex-row`, `w-full overflow-x-auto md:w-44`), ARIA-ориентация
  по-прежнему из `matchMedia`.
- 2026-11-26: **начат backend-этап (курс OTUS).** Спроектированы
  `architecture.md` (сущности, RLS, бизнес-сценарий, AI-функция) и
  `docs/api.md` (контракт до кода). Решения: API — **FastAPI + Supabase**
  (совпадает с примером курса, pytest/TestClient, Swagger, MCP); домен —
  **карты регистров Modbus + справочник электронщика**; AI-фича — **ответы по
  документации**, источник — **Context7-снапшот** (свои выжимки + ссылки в
  `doc_chunks`, pgvector обязателен для retrieval, PDF не хранятся).
  Проверено в Context7: `/xywml/stm32f1_hal_doc` (53 837 сниппетов, Medium),
  `/xywml/stm32f4_hal_doc` (68 797), `/platformio/platform-ststm32` (280,
  High); официального RM0008 нет, поэтому цитата — `library_id` +
  `source_url` + тема, без страниц. `TZ.md` и `PLAN.md` дополнены этапами
  10–16; «Не цели» больше не запрещают БД.
- 2026-11-26: **собран каркас backend (этапы 10–11).**
  `supabase/migrations/0001_init.sql` — 8 таблиц, RLS, триггеры (профиль,
  первая версия карты, `updated_at`, версия каталога), RPC `publish_register_map_version`,
  `create_register_map_version`, `match_doc_chunks`; синтаксис проверен
  `pglast` (100 инструкций). `backend/` — FastAPI: `/health`, `/me`,
  карты регистров (CRUD, версии, публикация, экспорт C-заголовка), каталог,
  `doc-sources`; httpx-клиенты Supabase, протоколы + фейки, 30 контрактных
  тестов зелёные без сети, 4 RLS-теста пропускаются без живого проекта.
  Решение: версии карт не получают `UPDATE` для `authenticated` — публикация
  и создание версий идут через `security definer` RPC с проверкой владельца,
  поэтому опубликованная версия иммутабельна по построению; пересечения
  битовых полей проверяются при публикации, а не при сохранении черновика.
- 2026-11-26: **миграции применены на живом проекте Supabase.** `0001` +
  `0002_harden_grants.sql`; `scripts/check_supabase.py` подтверждает: все
  8 таблиц и 3 RPC для `anon` дают `401 42501`. Найдено и закрыто по ходу:
  `match_doc_chunks` падал без `extensions` в `search_path` (pgvector живёт в
  схеме `extensions`, а не в `public`); Supabase выдаёт `EXECUTE` новым
  функциям ролям `anon`/`authenticated` через default privileges, поэтому
  `revoke ... from public` не помогает — нужен явный `revoke ... from anon`;
  `register_maps` переведён на поколоночные гранты, чтобы владелец не мог
  подделать `published_version`/`owner_id` в обход публикации.
- 2026-11-29: **этапы 10–12 подтверждены на живом проекте.** Аккаунты
  `anna` (editor) и `boris` (user) созданы `scripts/seed_users.py`;
  RLS-тесты — 4/4; `scripts/smoke_api.py` прошёл весь сценарий через API и
  настоящий PostgREST: create → 3 регистра → экспорт C-заголовка → publish →
  v2 draft → `superseded` → блокировка удаления (409) → изоляция Бориса
  (404) → cleanup сервисным ключом (204). Найден и исправлен баг тестов:
  `conftest.py` выставлял `SUPABASE_URL=http://supabase.test` через
  `os.environ.setdefault`, из-за чего `load_dotenv` не перезаписывал значение
  и интеграционные тесты падали на DNS. `pytest` по умолчанию идёт с
  `-m "not integration"` (30 тестов, без сети), интеграционные — явно.
- 2026-11-29: **этап 13 завершён — справочник.** `seeds/catalog.json` (46
  записей: 5 рядов IEC 60063, 13 корпусов, AWG 10–30, 4 материала, 3
  заметки) залит `scripts/seed_catalog.py` (upsert по `kind,code`).
  Найдена и исправлена ошибка политики: `catalog_items_read` пускал только
  `published`, из-за чего `INSERT ... RETURNING` редактора падал с 42501 —
  миграция `0003` добавляет `or public.is_editor()`. Проверено: редактор
  создаёт черновик (201), обычный пользователь — 403, Борис не видит чужой
  черновик; 5/5 интеграционных тестов. MCP Supabase настроен проектно
  (`opencode.json`, `read_only=true`), ждёт OAuth-входа через `/mcps`.
- 2026-11-29: **MCP подключён и проверен; security hardening применён агентом.**
  `supabase` (read-only) и `supabase-admin` (write) в `Test_proto/opencode.json`.
  Через MCP: 8 таблиц с RLS, 19 политик, 0 грантов у `anon`;
  `get_advisors` нашёл 3 предупреждения → миграция `0004_security_hardening`
  (24 инструкции) применена через `apply_migration`; остались 2 намеренных
  SECURITY DEFINER RPC (`publish_register_map_version`,
  `create_register_map_version`) и настройка Auth «leaked password protection».
- 2026-11-29: **независимое ревью GLM Flash (`PASS_WITH_NOTES`) и исправления.**
  Закрыто: `DELETE /catalog/{id}` больше не отдаёт 204 на несуществующую
  запись и на запрет (404/403, проверка до и после запроса); `PATCH` чужой
  роли отдаёт 403, а не 404; `GET /catalog` больше не фильтрует `published`
  вручную — черновики видит editor через RLS; фейки повторяют семантику
  PostgREST (поэтому баги ловятся юнит-тестами); `GET /me` отдаёт
  `display_name`/`role`; дубликат `code` → 409 `catalog_item_exists`;
  поисковый запрос санитизируется от символов грамматики PostgREST; конверт
  ошибок унифицирован на `details`; экспорт C-заголовка дедуплицирует имена.
  Тесты: 38 контрактных + 8 интеграционных (добавлены иммутабельность
  published-версии, невидимость неопубликованного источника, изоляция
  `qa_runs`).
- 2026-11-29: **этап 14, вертикальный срез фронта.** `@supabase/supabase-js`,
  `lib/supabase.ts` (ленивый клиент, без env сборка не падает),
  `lib/api.ts` (Bearer + конверт `detail.code`, `describeApiError`),
  `hooks/use-session.ts`, `/login` и `/library`. Справочник: фильтр по виду,
  поиск с debounce 250 мс, карточки с тегами и источником. Карты: список,
  форма создания, статусы `draft`/`pub vN`. `.env.local` собран из
  `backend/.env` скриптом (значения не печатались), в `.gitignore` добавлено
  исключение `!.env.example`. Проверки: lint/typecheck/build чистые;
  `tests/ui/library.py` (Playwright) — вход Анной, 46 записей, поиск E24,
  создание карты и cleanup через service key; консоль без ошибок.
  Next.js 16.4.3 сообщает о security advisory — апгрейд не выполнялся.
- 2026-11-29: **security-апгрейд Next.js 16.4.3 → 16.4.6.** Выполнен
  `next upgrade --agent=security`; в `next.config.ts` добавлено
  `experimental.agentUpgrade: "security"`. Проверки после апгрейда:
  `next --version` = 16.4.6, lint/typecheck чистые, 36 unit, `next build` без
  advisory, `tests/ui/library.py` и `tests/ui/tools.py` зелёные, dev-сервер
  перезапущен. Изменения не коммитились — в рабочем дереве вся работа
  этапов 10–14.
- 2026-11-29: **этап 14 завершён — экран карты.** `/library/[mapId]`: версии
  со статусами, редактор регистров (тип, функция, адрес, масштаб, единица,
  доступ, битовые поля), сохранение черновика, новая версия, публикация с
  `superseded`, экспорт C-заголовка в файл; опубликованные и заменённые
  версии только для чтения. Найден и исправлен баг: `PUT registers` отправлял
  `id` регистра, а `RegisterIn` с `extra="forbid"` отклонял его при правке
  скопированной версии — теперь клиент собирает только поля регистра.
  Playwright-сценарий покрывает весь путь: вход → каталог → карта → регистр →
  публикация v1 → экспорт → новая версия → публикация v2; скриншоты
  `tests/ui/artifacts/library.png` и `library-map.png`.
- 2026-11-29: **этап 15 завершён — AI-ответы по документации.** Провайдер
  polza.ai (OpenAI-совместимый): `google/gemma-3-27b-it` + fallback
  `mistralai/mistral-small-24b-instruct-2501`, эмбеддинги
  `openai/text-embedding-3-small` (1536). Корпус — 5 выжимок STM32F1
  (GPIO, RCC, USART BRR, USART кадр, DMA), ingest через `cli.py`, векторный
  поиск `match_doc_chunks` top-5. `POST /assist` проверяет цитаты и числа,
  пишет журнал в `qa_runs`, лимит 20/час. Evals: 10 кейсов, facts 10/10,
  citations 10/10, hit@5 9/10. UI — `/library/assist` со ссылками на
  источники. Найдено по ходу: reasoning-модели (GLM-5.3-flash, gpt-oss-20b)
  при 500 токенах отдают пустой `content`; модель возвращает цитаты в
  скобках `[id]` — нормализуются; одиночный запрос на 25 с съедал дедлайн —
  попытка ограничена 12 с, чтобы успевал fallback.
- 2026-11-29: **лендинг, инструменты и библиотека связаны в один продукт.**
  В шапке лендинга и в hero добавлена ссылка «Библиотека», в сетку фич —
  карточка «Справочник и AI»; `/tools` ведёт в `/library`, библиотека — назад
  в инструменты. Текст hero разделяет офлайн-инструменты и облачную
  библиотеку. Проверка: `tests/ui/navigation.py` (landing → library → tools,
  консоль чистая), скриншот `tests/ui/artifacts/landing.png`.
- 2026-11-29: **тексты лендинга приведены в соответствие с продуктом.**
  Убраны противоречия «без регистрации» и «на сервер ничего не уходит»:
  инструменты — офлайн и без входа, библиотека и AI — после входа; в доверии
  три правила (браузер / облако / источники), в ценах — что реально входит
  (46 записей, карты, 20 вопросов/час) и чего нет; FAQ отвечает, какие данные
  и куда уходят. Названия инфраструктуры (Supabase, провайдер модели) с
  публичных текстов убраны. Карточка библиотеки в bento — на всю ширину.
- 2026-11-29: **AI отвечает и по справочнику.** `/assist` перед векторным
  поиском ищет точные совпадения в `catalog_items`; приоритет у токенов с
  цифрами (`0805`, `E24`), поэтому общее слово `SMD` не забивает выдачу.
  Цитаты справочника приходят с `library_id = "/probe/catalog"`. Номиналы в
  контексте нормализованы к `1.0…9.1 × 10^n`, проверка чисел сравнивает
  значения с учётом приставок (`4.7k` ↔ `4700`). Проверено: «SMD 0805 размер
  в мм» → 2.0 × 1.25 мм, «0603» → 1.6 × 0.8 мм, «E24 4.7к» → 4.7.
  Тесты: 46 unit.
- 2026-11-29: **редактор справочника в UI.** У `editor`/`admin` появились
  «Новая запись» и «править», у `admin` — удаление; черновики помечены
  `draft`, роль берётся из `/me`. До этого RLS и API умели писать в каталог,
  а интерфейс был только для чтения — роль `editor` ничем не проявлялась.
  Playwright создаёт черновик, проверяет его видимость и удаляет сервисным
  ключом.
- 2026-11-29: **preview проверен end-to-end.** `/api/ai/health` → `ok: true`,
  1536 измерений; `/api/assist` → 200 с цитатой `SMD 0805`; вход, `/library` и
  `/library/assist` работают в браузере. Зафиксирован один плавающий таймаут
  провайдера: UI теперь один раз повторяет запрос при `503 ai_unavailable`.
  Прод-алиас (`main`) ещё на старом коде — `/api/ai/health` там 404 до merge.- 2026-11-29: **API подготовлен к Vercel.** `api/index.py` — ASGI-обёртка,
  снимающая префикс `/api`; `vercel.json` переписывает `/api/:path*` на
  функцию (`maxDuration` 60 с, `includeFiles: backend/**`); корневой
  `requirements.txt` — только runtime-зависимости. Проверено локально
  `uvicorn api.index:app`: `/health`, `/api/health`, `/api/openapi.json` → 200.
  Для Vercel `NEXT_PUBLIC_API_URL=/api` (относительный путь работает на
  preview и production); локально — `http://127.0.0.1:8000`. На тот момент
  оставалось: env-переменные в Vercel и merge/push `beckend` в `main`.

- 2026-12-05: **Production Ready: QA/CI/CD/security contour.** Ветка
  `feature/production-ready` от `origin/main`. Собраны: 120 backend-тестов
  (error paths, границы, CORS, request id, readyz), 46 unit-тестов
  (`node:test`, coverage 96% lines), 3 e2e-сценария (tools/share-link,
  feedback, live library), `docs/security-audit.md` (gitleaks/pip-audit/
  npm audit/semgrep — 0), `docs/e2e-report.md`, `docs/RUNBOOK.md`,
  `.github/workflows/{ci,review,deploy,uptime}.yml`. Security: CSP и заголовки
  в `next.config.ts`, `/readyz`, `X-Request-ID`-логи, отключение `/docs` в
  production, валидация `source_url`/`data`, `shadcn` перенесён в
  devDependencies (устранён critical cross-spawn). GSD: `.planning/` с
  PROJECT/REQUIREMENTS/ROADMAP/STATE и 4 планами фазы `PROBE-01`.
  Локально: `npm run check` зелёный, backend pytest 120, e2e 2+1, smoke 19/19.
- 2026-12-05: **GitHub — витрина CI/PR, GitLab — зеркало.** Репозиторий
  `ZolotovTU/engineering-toolbox` (public). `origin` → GitHub, `gitlab` →
  GitLab. Branch protection: required `ci-gate`. Vercel deploy — CLI из
  GitHub Actions после зелёного CI. Секреты: `POLZA_API_KEY`, `VERCEL_*`,
  `E2E_USER_*`; `PROD_URL` — переменная.
- 2026-12-06: **PROBE в production, автодеплой проверен.** PR #1 (`fab274a`)
  и PR #13 (`cd49483`) смержены. CI на `main` (run 47627729378) зелёный;
  `deploy.yml` по `workflow_run` сам задеплоил `cd49483`
  (run 47627853826, 59 с). Vercel: `uv` ставится перед `vercel build`,
  зависимости — из `[project]` в `pyproject.toml` (иначе функция падала с
  `ModuleNotFoundError: httpx`). Smoke прода 21/21, `/api/readyz` → 200.
  Readiness: `/auth/v1/settings` валидирует ключ (bogus/revoked → 401 →
  `config_error` → 503), PostgREST `401` на publishable-ключ — «сервис жив»,
  поэтому `ok`; неверный ключ всё равно ловится проверкой Auth.
  Живьём: bogus-ключ → Auth 401, `/readyz` → 503 (`test_readyz_live.py`,
  2 passed; `-m integration`, только локально/вручную — в PR CI не входит).
  Uptime workflow вручную зелёный. Backend 184, unit 47, e2e 2+1.
  Branch protection: required `ci-gate`, strict, enforce_admins.
  GitLab-автодеплой в Vercel отключён (attestation владельца) — прод обновляет
  только GitHub Actions.
- 2026-12-06: **Code review — GLM-5.3 Flash.** `z-ai/glm-5.4` заменён на
  `z-ai/glm-5.3-flash` в `.github/workflows/review.yml`, `opencode.json` и
  `.opencode/agents/reviewer-glm.md`. Проверено на PR #15: review-job
  (run 47643252702) прошёл за 1м38с, `out-glm.md` не пустой и содержит
  `VERDICT:`. В workflow последняя непустая строка должна быть
  `VERDICT: APPROVE|REQUEST_CHANGES`, иначе review-job падает.
- 2026-12-06: **Пятый/шестой проходы — усилен CI-контроль ревьюеров.**
  Скрипт `scripts/check_reviewer_permissions.py` проверяет frontmatter всех
  reviewer-агентов (только `description/mode/model/permissions`), root
  `permissions`/`permission`, tools (fail-closed), inline `agents` и MCP
  allow-list (только `supabase` remote на `mcp.supabase.com` с
  `read_only=true`); 46 тестов в `backend/tests/test_reviewer_permissions.py`.
  Для PR guard запускается только из default branch (`BASE_REF` обязан быть
  `main`), поэтому PR не может ослабить его тем же изменением или выбрать
  «дружественную» базу. Время вынесено в `main._monotonic()`
  (без глобального monkeypatch), `apikey`-заголовок и сетевые ошибки покрыты.
  `VERDICT:` проверяется по последней непустой строке (`APPROVE|REQUEST_CHANGES`,
  CRLF снимается). Backend 184.

- 2026-12-12: **мульти-агентная вкладка «ОУ» сдана.** PR #23 (гард) и #24
  (фича) смержены, `main` = `c2a5a91`. 6 схем, 76 unit, UI 44/44, pytest 200,
  coverage 95.56/86.04. Команда: QA Qwen4, calc DeepSeek, front Gemma 4, жюри
  Gemini. Замер: один агент 7.6 мин / 6.80 ₽, команда 13.9 мин / 10.82 ₽
  (×1.8 по времени, ×1.6 по стоимости). Cron `opamp-nightly-audit` активен;
  ручной прогон — OK, 76 тестов. Детали — `docs/multi-agent/`.

## Решения и причины

- **Смена стека** (решение пользователя): со ванильного HTML по `file://` на
  Next.js + shadcn. Инициализация:
  `npx shadcn@latest init --preset bhjI3wY9i --template next`; для
  неинтерактивного запуска нужны флаги `--yes --no-monorepo -n next-app`
  (без `-n` CLI зависает на вопросе имени при закрытом stdin). После
  инициализации папка шаблона переименована: `next-app` → `engineering-toolbox`
  (2026-11-03).
- Пресет `bhjI3wY9i` применился как стиль `base-mira`, baseColor `mist`,
  компонентная база — **Base UI** (`@base-ui/react`), а не Radix.
- ТЗ PROBE сохранено; поменялись только «Общие ограничения» и
  «Архитектура» в `TZ.md` (компоненты React вместо IIFE-модулей, `lib/` вместо
  общей прослойки, Tabs вместо роутера-кнопок).
- Изначальный конвертер чисел/байтов отклонён как слишком простой — заменён
  на декодер protobuf wire format. Отложенные идеи (кандидаты на будущие
  вкладки): поиск CRC-параметров, генератор карты регистров → C/XML, hexdump +
  C-массив, декодер UART/I2C/SPI, дельта-анализатор логов, COBS/SLIP/HDLC.
- Раннее ТЗ «Modbus Master Simulator» отклонено пользователем; его контрольные
  кадры переиспользованы как векторы.
- 64-битные значения protobuf — только `BigInt`: `Number` теряет точность
  выше 2^53 (2^64−1 → 18446744073709552000 вместо …9551615).
- **Курс UX/UI принят как рамка MVP** (2026-11-14): прототип → MVP →
  production UI. Свои аналоги Design OS (`design-system/MASTER.md` +
  page-файлы) сохраняются; чужие блоки (`dashboard-01`, `login-03`) и
  мини-CRM «Асана» не ставятся — не относятся к продукту.
- **Хостинг — Vercel** (2026-11-14): Next 16 деплоится без настройки,
  превью на каждый push. TimeWeb Cloud — резерв для РФ/рублёвой оплаты.
  Hobby допускает только некоммерческое использование.
- **Репозиторий — GitLab** (2026-11-14):
  `https://gitlab.com/ztu-group924042/engineering-toolbox`. Изначально
  планировался GitHub + `gh`, но `gh` на машине нет, а репозиторий создан в
  GitLab; Vercel импортирует GitLab-проекты напрямую. Стартовый README GitLab
  слит через `--allow-unrelated-histories`, в конфликте оставлен проектный.
- **Production-домен — `engineering-toolbox-livid.vercel.app`** (2026-11-14).
  Адреса с хэшем (`...-7g572l1w3-...`) — immutable deployment URL: после
  передеплоя отдают `DEPLOYMENT_NOT_FOUND`. Новые проекты Vercel живут на
  edge-IP `64.29.17.x` / `216.198.79.x`, которые с сети разработчика рвут TLS;
  проверка деплоя идёт через пин на классический anycast `76.76.21.21`
  (`check_vercel.py --anycast`). Root Directory на Vercel — `./`: в этом
  репозитории корень и есть Next.js-приложение.
- **Деплой проверен** (2026-11-14): 23/23 браузерных проверки на production —
  лендинг из 5 секций, 3D-канвас, GSAP SplitText, share-link, CRC/калькуляторы/
  protobuf, 375 px без скролла, консоль чистая. Форма переведена на Web3Forms;
  ключ лежит в `components/feedback-form.tsx`, env не нужны.
- **Анимации — Motion + GSAP** (2026-11-14): Motion для reveal секций,
  GSAP (`SplitText` + `ScrollTrigger`) для текстовой колонки hero. Spline
  не берём — свой STEP→GLB пайплайн уже даёт 3D без водяного знака и с
  контролем веса. Все сцены под `prefers-reduced-motion`.
- **Share-link вместо бэкенда** (2026-11-14): состояние инструмента в
  query-параметрах — дешёвый MVP-фичер без сервера и базы.
- **Доставка формы — Web3Forms** (2026-11-14): Telegram Bot API требовал
  токен и env на Vercel, поэтому форма отправляет клиентский POST в Web3Forms
  (`access_key` — публичный ключ в `components/feedback-form.tsx`).
  Серверный роут `app/api/feedback` удалён: меньше точек отказа, статический
  деплой, домен ограничивается в панели сервиса.
- **AI-фича — Q&A по документации, Context7 как снапшот** (2026-11-26):
  live-вызовы Context7 в рантайме отклонены — внешняя точка отказа, лимиты и
  невоспроизводимые evals. PDF-корпус отклонён — лицензия производителя и
  приватный bucket. Выбран снапшот: Context7 читает агент/CLI, в git лежат
  собственные выжимки с ревью, в БД — `doc_chunks` с эмбеддингами; `mode=live`
  остаётся опцией демонстрации с fallback на снапшот.
- **`pgvector` — обязателен для AI-фичи** (2026-11-26): пользователь просил
  «оставить как опцию», но retrieval по документации без векторов не собрать.
  Как опция остаётся только поиск похожих карт регистров; отказ от векторов
  означал бы отказ от AI-пункта ДЗ.

## Проверенные факты (не пересчитывать)

- **Стек `engineering-toolbox/`**: Next.js 16.4.6, React 19.3.1, Tailwind v4, TS 5,
  shadcn CLI 4.x, `@base-ui/react` 1.9, lucide, next-themes.
- **Скрипты**: `dev` / `build` / `start` / `lint` (eslint) / `format`
  (prettier) / `typecheck` (`tsc --noEmit`). Все запускать из `engineering-toolbox/`.
- **Next.js 16 ≠ привычный Next**: шаблон кладёт `AGENTS.md` с предупреждением
  «This is NOT the Next.js you know»; встроенные доки —
  `engineering-toolbox/node_modules/next/dist/docs/` (01-app, 02-pages, 03-architecture).
  Важно: `engineering-toolbox/AGENTS.md` **автогенерируется `next dev`** при каждом запуске
  (отключается `agentRules: false` в `next.config.ts`) — не править руками,
  файл будет перезаписан.
- **Структура**: `app/` (`/` — лендинг, `/tools` — инструмент, `/feedback` — форма;
  layout с ThemeProvider, globals.css с темой),
  `components/ui/` (button, tabs, textarea, input, badge, select),
  `components/landing/`, `components/tabs/`, `components/tool-panel.tsx`,
  `components/theme-provider.tsx`, `lib/utils.ts` (реэкспорт cn), `hooks/`,
  `design-system/`. Git-репозиторий — внутри `engineering-toolbox/`
  (корень `Test_proto` вне git).
- **Код этапа 0**: хаб `components/tool-hub.tsx` (Tabs, панели `keepMounted` —
  состояние вкладок переживает переключение), вкладки-заглушки в
  `components/tabs/`, демо `components/hex-probe.tsx` / `components/si-probe.tsx`,
  утилиты `lib/hex.ts` (parseDirtyHex, bytesToHex) и `lib/si.ts` (parseSI,
  formatSI, R-нотация «1k5»).
- **Base UI Tabs**: `onValueChange(value, details)`, `value` может быть `null`
  (авто-fallback); у Panel есть `keepMounted` (default false). Сгенерированные
  shadcn-компоненты импортируют `cn` из пакета `"cn"`, а не из `@/lib/utils`.
- **UI-решения**: вкладки — вертикальное меню слева (`orientation="vertical"`,
  `w-44`), контент справа; на <768 px — горизонтальное меню с прокруткой
  (`useSyncExternalStore` + `matchMedia`, SSR-safe); базовый шрифт увеличен
  глобально: `html { font-size: 120% }` в `app/globals.css` (масштабирует весь
  rem-UI, включая примитивы shadcn). Секции инструментов — `ToolPanel` с
  номером `01/02`; `Button`/`Badge`/`Input`/`Textarea` — моно по умолчанию.
- **Node 24** исполняет TS с erasable-синтаксисом напрямую (проверено нативным
  импортом `lib/*.ts` в проверочных скриптах).
- **Тема**: primary — зелёный изумруд в oklch (light `0.508 0.118 165.612`),
  `--radius: 0.625rem`, light+dark, css-переменные в `app/globals.css`.
- **CRC-векторы** для `"123456789"` (сверены с RevEng): Modbus `0x4B37`,
  ARC `0xBB3D`, CCITT-FALSE `0x29B1`, XMODEM `0x31C3`, CRC-32 `0xCBF43926`;
  sum8 `0xDD`, sum16 `0x01DD`, xor8 `0x31`, LRC `0x23`. Параметры: poly `0xA001`
  (Modbus init `0xFFFF`, ARC init `0x0000`), poly `0x1021` (CCITT-FALSE init
  `0xFFFF`, XMODEM init `0x0000`), CRC-32 poly `0xEDB88320` init/xorout `0xFFFFFFFF`.
- **Modbus-кадры** (slave 1): `01 03 00 00 00 02 C4 0B` OK; `01 06 00 00 00
DC 88 53` OK; `01 03 00 00 00 02 C4 0C` — намеренно BAD.
- **Protobuf-векторы** V1–V4 проверены round-trip; V1–V2 совпадают с примерами
  официальной документации Google. IEEE-754: float32 1.5 = `0x3FC00000`,
  float64 1.5 = `0x3FF8000000000000`.
- **Tailark**: бесплатный реестр — `https://oss.tailark.com/r/{name}.json`
  (Base UI; для Radix был бы `/r/radix/{name}.json`), namespace `@tailark-oss`,
  без API-ключа. В `components.json` проекта этот URL уже прописан. Блоки
  не передают `cssVars` — используют стандартные токены shadcn. Платный
  `@tailark` (Quartz) требует `TAILARK_API_KEY` в `.env.local`.
- **CRC для мокапа** (кадр `01 03 00 00 00 02`, поля `be`/`le` из
  `computeAll`): Modbus `0B C4`/`C4 0B`, ARC `10 C4`/`C4 10`,
  CRC-32 `D3 30 69 FA`/`FA 69 30 D3`. На проводе Modbus идёт LE (`C4 0B`).
- **Дизайн-система**: `DESIGN.md` — краткий обзор, а
  `engineering-toolbox/design-system/` — контракт (`MASTER.md`,
  `pages/landing.md`, `pages/tools.md`, `tokens.json`); при расхождении
  приоритет у `design-system/`. Направление Terminal Precision + Bento:
  JetBrains Mono (latin+cyrillic) для данных/меток/контролов, Roboto для прозы,
  изумруд только CTA/OK, обе темы.
- **UI-скиллы**: `ui-ux-pro-max` + design/design-system/ui-styling/brand/
  banner-design/slides в `.opencode/skills/` (проектно); скрипты через `python`
  (не `python3`). `uipro --global` ставит в `~/.opencode`, а OpenCode ищет
  `~/.config/opencode/skills` — для глобальной установки копировать вручную.
- **3D-плата**: `public/models/pcb.glb` — 1 141 812 Б, 75 678 трис,
  14 материалов, meshopt; источник `resourse/Plate.stp` (34.2 МБ STEP AP242
  с цветами, в `.gitignore`). Fallback `pcb-color.png` — 145 929 Б. Цвета
  компонентов из STEP; бесцветные оболочки — медь/шелкография/графит.
  `PcbVisual` только ≥1024 px; reduced-motion или нет WebGL → PNG;
  `PcbModel` — Canvas `dpr 1.5`, ACES tone mapping, пауза через
  `IntersectionObserver`, без теней/текстур. Версии: `three@0.187`,
  `@react-three/fiber@9.8.2`, `@types/three@0.187`,
  `occt-import-js@0.0.23` (dev). Пересборка: `npm run model:pcb`. Резервный
  монохромный путь — `npm run model:pcb:stl` из `Plate.stl`.
- **Success-токен**: `--success` (light `0.508 0.118 165.612`, dark
  `0.696 0.17 162.48`) для `OK` и галочек; `primary` — только CTA.
- **Расчёты (проверено node-скриптами 2026-11-14):** Ом 5 В/250 Ом → 20 мА и
  100 мВт; делитель 5 В/10k/10k → 2.5 В; LED 5/2/20 мА → 150 Ом (E24 150),
  60 мВт; RC 1k/100n → 1.59 кГц; YV-R-gold → 4.7 кОм ±5%.
- **Protobuf (проверено):** V1 150; V2 вложенное 3.1 = 150; V3 — 300,
  `"hello"`, float32 1.5, sint32 −2, float64 1.5; V4 uint64
  `18446744073709551615`, int32 −1; `08 80` — обрыв varint; `0E 00` —
  wire type 6; группа `0B 08 96 01 0C` разбирается.
- **Next 16 + React Compiler**: правило `react-hooks/set-state-in-effect`
  запрещает восстановление состояния из `localStorage` в `useEffect` —
  поэтому persist построен на `useSyncExternalStore` (`hooks/use-persisted.ts`).
  `target` в `tsconfig` поднят до ES2020 ради BigInt-литералов.
- **Моушн**: `motion` (Reveal, `MotionConfig reducedMotion="user"`),
  `gsap@3.15` + `@gsap/react@2.1.2` (`SplitText`, `ScrollTrigger`) — только в
  hero. `useReducedMotion` на первом рендере возвращает false, поэтому
  reduced-motion закрыт CSS-медиазапросом на `.reveal`, а no-JS — `<noscript>`
  в `app/layout.tsx`.
- **Roboto** подключён с `subsets: ["latin", "cyrillic"]` — без этого русский
  текст в длинных абзацах падал в fallback.
- **Playwright на машине — Python-версия** (`playwright.exe` из Python
  Scripts), не npm. Проверки лежат в `.tmp/*.py` (в git не попадают).
- **pgvector в Supabase живёт в схеме `extensions`**: тип — `extensions.vector(1536)`,
  оператор `<=>` и opclass `vector_cosine_ops` тоже там. Функции с этими
  операторами обязаны иметь `search_path = public, extensions` (иначе
  `42883: operator does not exist: extensions.vector <=> extensions.vector`).
- **Supabase default privileges**: новые функции в `public` получают
  `EXECUTE` для `anon` и `authenticated`. `revoke ... from public` их не
  снимает — нужен явный `revoke ... from anon`; проверяется
  `backend/scripts/check_supabase.py`.
- **`register_maps` — поколоночные гранты**: `authenticated` пишет только
  `device, vendor, model, slave_id, description, visibility`; `owner_id`,
  `published_version`, `created_at`, `updated_at` меняет только сервер
  (RPC/триггеры).
- **`.env` vs `.env.example`**: реальные ключи Supabase попали в
  `.env.example` при настройке; перенесены в `backend/.env` (в `.gitignore`),
  в примере оставлены заглушки. Значения в переписку и логи не выводятся.

- **polza.ai (OpenAI-совместимый)**: база `https://polza.ai/api/v1`; каталог
  моделей отдаётся без ключа (`GET /api/v1/models`). Проверено на ключе
  проекта: `openai/text-embedding-3-small` = 1536 измерений;
  `google/gemma-3-27b-it` и `mistralai/mistral-small-24b-instruct-2501`
  возвращают strict JSON за 1.3–1.6 с без reasoning-токенов.
  `z-ai/glm-5.3-flash` и `openai/gpt-oss-20b` — reasoning-first: при
  `max_tokens` 120–300 весь бюджет уходит в reasoning, `content` пустой.
- **Ответ модели может содержать цитаты вида `[chunk_id]`** — сервер
  нормализует скобки перед проверкой; иначе валидные ответы отклонялись.
- **Таймаут провайдера**: одна медленная попытка на 25 с съедала весь дедлайн
  и fallback не успевал. Попытка ограничена 12 с, общий дедлайн — 25 с.

## Известные ограничения

- GitHub-репозиторий и `gh auth login` требуют действий владельца; push из
  агента может быть заблокирован правами.
- Vercel CLI deploy требует `VERCEL_TOKEN`, `VERCEL_ORG_ID`,
  `VERCEL_PROJECT_ID` в GitHub Secrets. Автодеплой настроен и проверен
  (`workflow_run`); GitLab-автодеплой в Vercel отключён (2026-12-06), так что
  единственный путь в прод — GitHub Actions. Опционально — монитор UptimeRobot
  (GitHub `Uptime` уже проверяет `/api/readyz` каждые 15 минут).
- Live e2e библиотеки (`E2E_USER_EMAIL`/`E2E_USER_PASSWORD`) не входит в
  PR-CI: нужен живой Supabase и API. Он запускается вручную или post-deploy.
- `pip-audit` локально может падать по таймауту PyPI из РФ; в GitHub Actions
  сеть доступна. В CI стоит `--timeout 60`.
- CSP использует `'unsafe-inline'` для Next bootstrap; nonce-based CSP — backlog.
- Git-remote настроен (`origin` → GitLab до переезда); после переезда
  `origin` → GitHub, `gitlab` → GitLab. Push из агента может быть заблокирован
  правами — отправка коммитов выполняется вручную.
- Форма `/feedback` зависит от Web3Forms: при недоступности сервиса показывается
  ошибка, текст сохраняется. Ключ публичный, домен ограничивается в панели.
- Пустой файл `{` в корне `engineering-toolbox/` — артефакт сессии;
  удаление через shell заблокировано правами.
- Вкладка «Калькуляторы» не попадает в share-link (много полей), persist —
  только `localStorage`.
- `@tailark/header-1` платный (401). Из проекта удалены Tailark-демо
  (`/veil-preview`, `hero-section-5`, `logo`, `veil-button`): лендинг собран
  собственной композицией, реестр `@tailark-oss` остаётся подключённым.
- 3D-плата показывается только на desktop; на мобильном hero текстовый.
- Исходные `resourse/Plate.stp` (34.2 МБ) и `Plate.stl` (37.4 МБ) не
  коммитятся — только GLB/PNG.
- **Leaked password protection недоступен на плане Free** (функция Supabase Pro
  и выше): advisor `auth_leaked_password_protection` остаётся предупреждением.
  Решение пользователя — оставить как есть; тестовые пароли сгенерированы
  локально (`secrets.token_urlsafe`). Политику длины/символов на той же
  странице (Auth → Providers → Email) можно ужесточать и на Free.
- **Деплой API — Vercel Python Function**: холодный старт функции и лимит
  `maxDuration` 60 с; AI-запрос ограничен 25 с, поэтому укладывается.
  `NEXT_PUBLIC_API_URL` на Vercel должен быть `/api` (относительный); Git-based
  preview-деплои отключены, прод обновляет только CI.

## Открытые вопросы

- Пока нет.

## Как обновлять

- После сессии: сдвинуть «Статус», добавить решения (с причиной), новые
  проверенные факты, открытые вопросы. Устаревшее — удалять, не накапливать.
