# PLAN.md — план реализации «PROBE»

Требования — в `TZ.md`, статус и решения — в `MEMORY.md`. Каждая вкладка —
независимый этап; чекпоинты ссылаются на критерии приёмки из `TZ.md`.

## Этап 0 — каркас ✅ завершён (2026-11-03)

- ✅ `npx shadcn@latest init --preset bhjI3wY9i --template next` выполнен
  → `engineering-toolbox/` (Next.js 16, React 19, TS, Tailwind v4, shadcn `base-mira`/`mist`).
- ✅ `npm run lint` и `npm run typecheck` чистые (убран неиспользуемый импорт
  `Geist` из `app/layout.tsx`); dev-сервер проверен smoke-тестом.
- ✅ Главная-хаб: `components/tool-hub.tsx` — shadcn/ui Tabs, панели `keepMounted`
  (ввод переживает переключение вкладок); вкладки-заглушки в `components/tabs/`.
- ✅ Утилиты: `lib/hex.ts` (parseDirtyHex, bytesToHex), `lib/si.ts` (parseSI,
  formatSI, R-нотация); демо `components/hex-probe.tsx`, `components/si-probe.tsx`.
- ✅ **Чекпоинт:** `01 03 0x10,AB c4 0b` → 6 байт `01 03 10 AB C4 0B` (прогон
  `lib/hex.ts` в Node); SSR: все 4 панели в DOM (keepMounted), парсер и SI-демо
  рендерятся с верными значениями; lint/typecheck чистые.

## Этап 1 — вкладка 2 «CRC и контрольные суммы» ✅ завершён (2026-11-03)

- ✅ `lib/crc.ts`: 9 алгоритмов (CRC-16/Modbus, ARC, CCITT-FALSE, XMODEM,
  CRC-32, sum8, sum16, xor8, LRC) + `crc16Modbus` для вкладки Modbus +
  `runSelfTest()` по векторам из `TZ.md`.
- ✅ UI `components/tabs/crc-tab.tsx`: режимы hex/ASCII, таблица BE/LE,
  копирование, кнопка «Проверить себя» с бейджами OK/FAIL.
- ✅ **Чекпоинт:** self-test — все 9 векторов OK (прогон в Node); SSR отдаёт
  таблицу, дефолтный кадр `01 03 00 00 00 02` → CRC `C4 0B` (BE) / `0B C4` (LE).
- Почему первым: самодостаточна, CRC-код переиспользуется вкладкой Modbus.

## Этап 2 — вкладка 3 «Modbus RTU кадр» ✅ завершён (2026-11-03)

- ✅ `lib/modbus.ts`: `parseModbusRtu` (CRC-валидация, slave/fn/kind/summary,
  таблица полей; функции 0x01–0x06, исключения с кодом ошибки) +
  `encodeRequest`/`validateRequest` (запрос с CRC, русские ошибки валидации).
- ✅ UI `components/tabs/modbus-tab.tsx`: текстовый ввод, кнопки-векторы
  (чтение/ответ/битый CRC/исключение), бейджи CRC и типа кадра, таблица полей;
  кодировщик — форма slave/функция/адрес/значение, живой кадр + копирование.
- ✅ **Чекпоинт:** векторы из `TZ.md` → OK/BAD верно (прогон в Node);
  кодировщик воспроизводит `01 06 00 00 00 DC 88 53` и
  `01 03 00 00 00 02 C4 0B`; SSR отдаёт разбор и кадр кодировщика.

## Этап 3 — вкладка 4 «Электронные калькуляторы» **(блокер MVP)** ✅ (2026-11-14)

- Ом, делитель, LED+Е24, RC, цветовая маркировка.
- **Чекпоинт:** числовые проверки из приёмки (5 В/250 Ом → 20 мА и т.д.).
- Блокер: лендинг обещает 4 инструмента, а работают 2 — это ломает
  чек-лист «ключевой сценарий доходит до конца».

## Этап 4 — вкладка 1 «Protobuf wire decoder» **(блокер MVP)** ✅ (2026-11-14)

- Tag/varint, wire types 0/1/2/5, legacy groups, дерево интерпретаций,
  `BigInt`, ошибки со смещением.
- **Чекпоинт:** V1–V4 из `TZ.md` декодируются верно; `08 80` и `0E 00` дают
  ошибку со смещением без краша.
- Почему последним: самая сложная вкладка — делать с накопленным опытом
  утилит и self-test-подхода.

## Этап 5 — приёмка

- Полный прогон чек-листа из `TZ.md`; `npm run lint` / `typecheck` / `build`
  без ошибок, консоль браузера чистая.
- Расхождение «ТЗ ↔ сделано» — правка кода или ТЗ с записью в `MEMORY.md`.

## Этап 6 — MVP-петля: share-link, persist, фидбэк ✅ завершён (2026-11-14)

- Share-link: `?tab=&input=` (и `?frame=` для Modbus) — чтение параметров
  на `/tools`, запись при изменении ввода (replaceState, без reload).
- Persist вкладок в `localStorage` (версионированный ключ, SSR-safe).
- Форма обратной связи: `app/feedback/page.tsx` + `components/feedback-form.tsx`,
  отправка клиентским POST в Web3Forms (`WEB3FORMS_KEY`). Состояния
  `idle / sending / ok / error`, `role="alert"`, honeypot → `botcheck`.
- **Чекпоинт:** ссылка с вводом открывается в новой вкладке и даёт тот же
  результат; перезагрузка сохраняет ввод; отправка формы доходит до получателя.

## Этап 7 — Лендинг до 5 экранов ✅ завершён (2026-11-14)

- Порядок: hero → польза → доверие → цены/FAQ → заявка (CTA + форма или
  переход на `/feedback`), футер.
- Tailark `@tailark-oss` — только через `--dry-run`; не перезаписывать
  `components/ui/button.tsx` (при конфликте — отдельный файл).
- Доверие и цены — только проверяемые факты (локальный расчёт, без регистрации),
  без выдуманных отзывов и цифр.
- **Чекпоинт:** чек-лист «Лендинг готов к трафику» из курса: оффер понятен
  за 5 секунд, одна главная кнопка, нет lorem ipsum и чужих логотипов,
  375 px без горизонтального скролла.

## Этап 8 — Production UI: Motion + GSAP ✅ завершён (2026-11-14)

- `motion`: появление секций (`once`, `amount 0.3`, `y ≤ 16`, 300–500 мс),
  `MotionConfig reducedMotion="user"`, SSR без постоянного `opacity: 0`.
- `gsap` + `@gsap/react`: `SplitText` заголовка и `ScrollTrigger`-параллакс
  текстовой колонки hero, всё внутри `gsap.matchMedia` с
  `prefers-reduced-motion: no-preference`; 3D-canvas не трогаем.
- **Чекпоинт:** обычный и reduced-motion режимы, повторный скролл, отсутствие
  layout shift; Lighthouse mobile без красного.

## Этап 9 — деплой и сдача ✅ (2026-12-06)

- GitHub: <https://github.com/ZolotovTU/engineering-toolbox> — основная
  CI/PR-витрина; GitLab — зеркало
  (<https://gitlab.com/ztu-group924042/engineering-toolbox>).
- Vercel: <https://engineering-toolbox-livid.vercel.app> — root `./`, Next.js.
  Прод обновляется workflow `Deploy` после зелёного CI на `main`; GitLab/Git
  автодеплой отключён, smoke и rollback в пайплайне.
- Приёмка: чек-лист `TZ.md` (включая раздел «MVP и публикация»), инкогнито,
  375 px, обе темы, клавиатура, Lighthouse; ссылка в чат курса.

## Этап 10 — БД, роли и RLS (Supabase, курс Backend)

- ✅ Схема спроектирована: `architecture.md` (сущности, связи, RLS, бизнес-
  сценарий, правовой режим документации).
- ✅ Контракт API согласован до кода: `docs/api.md`.
- ✅ Миграция `supabase/migrations/0001_init.sql`: `profiles` + триггер на
  `auth.users`, `is_editor()`/`is_admin()`, `catalog_items`,
  `register_maps`/`register_map_versions`/`registers`,
  `doc_sources`/`doc_chunks`, `qa_runs`, `vector`; RLS-политики из §4.
  Синтаксис проверен pglast (100 инструкций).
- ✅ Проект создан, `0001` + `0002` применены; `scripts/check_supabase.py`:
  8 таблиц и 3 RPC недоступны для `anon` (`401 42501`).
- ✅ `0003` (черновики каталога для editor) и `0004` (hardening из advisors:
  `EXECUTE` у триггерных функций отозван, `is_editor`/`is_admin` перенесены в
  схему `private`) применены через Supabase MCP (`apply_migration`).
  Advisors: остались 2 намеренных RPC + настройка Auth.
- ✅ Два аккаунта созданы (`anna` — editor, `boris` — user); RLS-тесты на
  живом проекте: 4/4 (чужая карта не видна, не меняется, регистр не
  вставляется, обычный пользователь не пишет в каталог).
- ✅ Сквозной `scripts/smoke_api.py`: create → registers → export → publish →
  v2 draft → статусы → блокировка удаления → изоляция → cleanup. Всё на
  живом PostgREST.
- ⏳ Подключить агента к базе через MCP (Supabase MCP).
- **Чекпоинт:** Борис не видит private-карту Анны; published-версия
  иммутабельна; неопубликованный документ не попадает в retrieval.

## Этап 11 — API CRUD через TDD (FastAPI + pytest)

- ✅ `backend/` по структуре из `architecture.md` §7: `main.py`, `deps.py`
  (протоколы + fakes), `supabase_clients.py`, `settings.py`.
- ✅ Маршруты: `/health`, `/me`, `register-maps` CRUD, версии, публикация,
  экспорт C-заголовка, каталог, `doc-sources`.
- ✅ Тесты: 30 контрактных на `TestClient` + фейках, конверт ошибок
  `{"detail":{"code":…}}`; `pytest` зелёный без сети.
- ✅ CORS: `localhost:3000` и prod-домен, токен в заголовке.
- **Чекпоинт:** `pytest` зелёный без сети; Swagger совпадает с `docs/api.md`.

## Этап 12 — Бизнес-сценарий: публикация карты регистров

- `supabase/migrations/0001_init.sql`: `security definer`, проверки
  пересечений и границ, `superseded` для прошлой версии.
- Исходы `published` / `not_found` / `already_published` / `empty_map` /
  `overlap` / `address_out_of_range` → коды из `docs/api.md`.
- Тесты на каждый исход + интеграционный тест на реальном Supabase.
- **Чекпоинт:** публикация v2 переводит v1 в `superseded`; правка
  опубликованной версии отклоняется.

## Этап 13 — Справочник электронщика ✅ завершён (2026-11-29)

- ✅ `backend/seeds/catalog.json` + `scripts/seed_catalog.py`: 46 записей —
  E6/E12/E24/E48/E96 (IEC 60063, ряды проверены по формуле), 13 корпусов
  (SMD 0201–2512, SOT-23, SOIC-8, TSSOP-20, LQFP-48, QFN-32), AWG 10–30
  (ASTM B258, диаметр/сечение считаются по формуле), 4 материала (FR-4,
  медь, SAC305, полиимид), 3 заметки (функции Modbus, цветовая маркировка,
  факторы ширины дорожки). Источники — в `source_url`.
- ✅ Upsert идемпотентен (`on_conflict=kind,code`, `merge-duplicates`).
- ✅ Роли: чтение — все `authenticated`, черновики видит только `editor`,
  запись — `editor`, удаление — `admin` (миграция `0003`).
- ✅ Проверено на живом проекте: 46 опубликованных записей; редактор создаёт
  черновик (201), обычный пользователь получает 403; 5/5 RLS-тестов.
- **Чекпоинт:** пользователь без роли `editor` получает `403`, гость — `401`.

## Этап 14 — Фронт на живых данных ✅ завершён (2026-11-29)

- ✅ Вертикальный срез: `@supabase/supabase-js`, `/login` (email/пароль,
  состояния `sending`/`error`), `/library` с сессией, `loading / error /
  empty / ok`, `role="alert"`.
- ✅ Справочник: фильтр по виду, поиск с debounce, карточки с тегами и
  ссылкой на источник (46 записей).
- ✅ Карты регистров: список, создание (device/vendor/model/slave/visibility),
  статус `draft`/`pub vN`, обновление списка после создания.
- ✅ Экран карты `/library/[mapId]`: версии со статусами, выбор версии,
  редактор регистров (тип, функция, адрес, масштаб, единица, доступ, битовые
  поля), сохранение черновика, новая версия, публикация с `superseded`,
  экспорт C-заголовка в файл. Read-only для опубликованных и заменённых версий.
- ✅ `.env.example` + `.env.local`; `npm run lint`, `typecheck`, `build` чистые;
  `tests/ui/library.py` проходит весь сценарий: вход → каталог → создание
  карты → регистр → публикация v1 → экспорт → новая версия → публикация v2.
- `/tools` не трогаем: офлайн-режим сохраняется.
- **Чекпоинт:** создание карты и публикация версии видны в UI, ошибки CORS и
  сети показаны понятным текстом.

## Этап 15 — AI-ответы по документации (Context7) ✅ завершён (2026-11-29)

- ✅ Корпус: 5 выжимок по STM32F1 (GPIO, RCC, USART BRR, USART кадр, DMA) в
  `docs/knowledge/stm32f1/`, манифест `docs/sources.json`; источник —
  `/xywml/stm32f1_hal_doc` (Context7), тексты свои, со ссылками.
- ✅ `backend/llm.py`: OpenAI-совместимый клиент polza.ai, strict JSON schema,
  попытка ≤12 с, общий дедлайн 25 с, до 3 попыток, fallback на mistral.
- ✅ `backend/cli.py`: `ingest-docs`, `embed-one`, `search-docs`, `evals`.
- ✅ `POST /assist`: эмбеддинг → `match_doc_chunks` top-5 → LLM; проверка
  цитат (нормализация `[id]`), проверка чисел в цитируемом тексте, лимит
  20/час, журнал `qa_runs`, `snapshot` (режим `live` зарезервирован).
- ✅ `/library/assist`: вопрос, ответ, список источников со ссылками.
- ✅ Evals: 10 кейсов, facts 10/10, citations 10/10, hit@5 9/10 (вне корпуса
  ожидаемо без попадания). Отчёт `backend/evals/results.csv`.
- **Чекпоинт:** ответ без подтверждённого источника не показывается как
  успех; калькуляторы и CRUD работают при недоступном LLM.

## Этап 16 — Приёмка backend

- README: запуск без секретов, миграции, индексация, evals, pytest.
- Негативные тесты доступа на двух аккаунтах + скриншот рабочего сценария.
- Сверка с `Описание ДЗ.txt`: схема, БД + MCP, auth/RLS, API по спеке через
  TDD, фронт на живых данных, AI-фича.

## Этап 17 — Production Ready: QA, security, CI/CD, deploy ✅ (2026-12-06)

- ✅ Backend: 184 тестов — error paths, границы, CORS, `X-Request-ID`,
  `/readyz`, LLM-адаптер, live concurrency.
- ✅ Frontend: 47 unit-тестов на `node:test` + coverage (96% lines),
  CRC/Modbus/calc-error/hex/SI/protobuf-boundaries.
- ✅ E2E: G1 tools/share-link, G2 feedback success/error, G3 live library
  (login → catalog → map → publish v1/v2 → export). Отчёт
  `docs/e2e-report.md`, скриншоты `docs/screenshots/e2e-*.png`.
- ✅ Security: `docs/security-audit.md`, gitleaks/pip-audit/npm audit/semgrep
  (0), CSP и security headers, `/readyz`, `/docs` off в production,
  валидация `source_url`/`data`, `shadcn` → devDependencies.
- ✅ CI/CD: `.github/workflows/{ci,review,deploy,uptime}.yml`, `ci-gate`,
  branch protection, Vercel CLI + post-deploy smoke + rollback, Dependabot;
  автодеплой по `workflow_run`, GitLab-автодеплой в Vercel отключён.
- ✅ Docs: `docs/RUNBOOK.md`, README с прод-ссылкой и доказательствами,
  `SECURITY.md`.
- ✅ GSD: `.planning/` (PROJECT/REQUIREMENTS/ROADMAP/STATE, 4 плана фазы
  `PROBE-01-production-ready`), verify → ship.
- **Чекпоинт:** зелёный CI на PR, merge заблокирован до `ci-gate`, прод
  отвечает на `/api/health` и `/api/readyz` (smoke 21/21), GitHub `Uptime`
  зелёный; UptimeRobot опционален.

## Этап 18 — AI-проверка электрических схем ✅ реализован (2026-12-16)

- `/library` (справочник, карты регистров, `/library/assist`) удалён из
  фронтенда и заменён страницей `/schematic` после входа.
- Backend: `POST /schematic-check`, `GET /schematic/quota`, vision-адаптер
  polza.ai (primary + fallback, strict JSON schema), лимиты 3 проверки/день,
  25 000 токенов/день, файл ≤3 МБ / ≤4096 px / ≤12 Мп, журнал
  `schematic_checks` без изображений (миграция `0005`).
- Frontend: загрузка drag-and-drop/выбор/вставка, клиентское сжатие и
  валидация, отчёт с замечаниями и дисклеймером, обновлены лендинг и навигация.
- Детали: `docs/schematic-check/PLAN.md`. Backend-таблицы/RPC библиотеки
  удаляются отдельной миграцией (следующий шаг).

## Внеплановое — лендинг ✅ завершён (2026-11-05)

- ✅ `/` — лендинг (Veil-композиция, адаптированный текст, мокап окна),
  `/tools` — сам инструмент; рабочая логика вкладок не менялась.
- ✅ Причина: показать проект; на приёмочные критерии из `TZ.md` не влияет.
- ✅ `npm run lint` / `typecheck` / `build` чистые, оба маршрута статические.

## Правила ведения

- Изменение плана (порядок, объём этапа) — фиксировать в `MEMORY.md` с причиной.
- Выполненный этап: отметить здесь галочкой и внести итоги в `MEMORY.md`.
