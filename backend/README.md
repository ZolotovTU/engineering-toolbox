# PROBE backend (FastAPI + Supabase)

Этап 10–11 программы Backend: СУБД, RLS, API по спеке через TDD. Схема и
контракт — `../architecture.md` и `../docs/api.md`.

## Что уже есть

| Файл | Назначение |
| --- | --- |
| `../supabase/migrations/0001_init.sql` | таблицы, RLS, триггеры, RPC `publish_register_map_version`, `create_register_map_version`, `match_doc_chunks` |
| `main.py` | `/health`, `/me`, `/schematic-check`, `/schematic/quota`; legacy: карты регистров, каталог, `doc-sources`, `/assist` |
| `schematic.py` | валидация PNG/JPG/WebP, strict JSON schema отчёта, оценка токенов/стоимости |
| `deps.py` | протоколы `AuthClient` / `SchematicStore` / legacy-хранилища и доменные ошибки |
| `supabase_clients.py` | httpx-клиенты Auth и PostgREST (токен на запрос, без глобальной сессии) |
| `tests/` | 222 контрактных теста на фейках + 8 интеграционных RLS-тестов |
| `llm.py` | клиент polza.ai: strict JSON schema, vision-запросы, retry, fallback, эмбеддинги |
| `cli.py` | `ingest-docs`, `embed-one`, `search-docs`, `evals` |
| `scripts/check_supabase.py` | проверка схемы и прав `anon` без вывода секретов |
| `scripts/seed_users.py` | создание Анны/Бориса и роли `editor` |
| `scripts/smoke_api.py` | сквозной сценарий на живом PostgREST (create → publish → export → cleanup) |
| `settings.py` | pydantic-settings, секреты только на сервере |

`POST /schematic-check` и `GET /schematic/quota` — актуальная AI-функция
(заменяет `/library`; изображения не сохраняются). Legacy `POST /assist`,
ingestion корпуса и evals остаются до отдельной миграции удаления библиотеки.
Live-сценарий — `scripts/smoke_api.py`, проверка доступа —
`scripts/check_supabase.py`.

## Запуск

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env      # заполнить SUPABASE_URL и publishable key

python -m pytest -q          # контрактные тесты, без сети
uvicorn main:app --reload --port 8000
```

Swagger: <http://127.0.0.1:8000/docs>.

Прод-вариант: `../api/index.py` — ASGI-обёртка для Vercel, снимает префикс
`/api` и отдаёт тот же `main:app`; локально код не меняется.

## Миграция

1. Создать проект Supabase Cloud.
2. SQL Editor → выполнить по порядку `supabase/migrations/0001_init.sql`,
   `0002_harden_grants.sql`, `0003_catalog_editor_read.sql`,
   `0004_security_hardening.sql`, `0005_schematic_checks.sql`,
   `0006_schematic_checks_hardening.sql`.
   Функции `private.is_editor()` / `private.is_admin()` живут в схеме
   `private` — PostgREST её не отдаёт, RLS-политики продолжают работать.
3. Проверить: `Database → Extensions → vector` включено, таблицы в `public`.
4. Создать двух тестовых пользователей (Authentication → Users) и выдать
   `editor` вручную: `update public.profiles set role = 'editor' where id = ...`.
5. `python scripts/check_supabase.py` — проверяет, что все таблицы и RPC
   существуют и `anon` не имеет к ним доступа.

Скрипт идемпотентен по таблицам и функциям (`if not exists` / `create or
replace`), но RLS-политики пересоздаются через `drop policy if exists`.

## Тесты

```bash
cd backend
python -m pytest -q                                  # 45 контрактных, без сети
python -m pytest -m integration tests/test_access_rls.py -q   # 8 RLS на живом проекте
python scripts/check_supabase.py                     # схема + права anon
python scripts/smoke_api.py                          # сквозной сценарий на живом PostgREST
```

Проверяется: Борис не видит private-карту Анны, не может её изменить, не может
вставить регистр в её черновик, обычный пользователь не может писать в
`catalog_items`.

## AI-проверка схем (актуально)

`POST /schematic-check` принимает одно изображение PNG/JPG/WebP (≤3 МБ,
≤4096 px, ≤12 Мп) и возвращает strict-JSON отчёт. Лимиты: 3 проверки/день,
25 000 токенов/день, глобальный бюджет; журнал `schematic_checks` без
изображений. Модели задаются `SCHEMATIC_MODEL` / `SCHEMATIC_FALLBACK_MODEL`
(по умолчанию `deepseek/deepseek-v4.1-flash-1214` с `reasoning_effort=none` и
`qwen/qwen4-35b-a3b`), см. `.env.example`.

## Legacy: AI-помощник по документации

`POST /assist` отвечает по выжимкам `../docs/knowledge/` и записям
справочника через pgvector и точный поиск. UI `/library/assist` удалён
2026-12-16; модуль остаётся до отдельной миграции удаления библиотеки.

```bash
python cli.py ingest-docs          # выжимки -> chunks -> embeddings
python cli.py embed-one "GPIO"     # модель, длина, первые 8 чисел, usage
python cli.py search-docs "GPIO"   # top-5 без LLM
python cli.py evals --base http://127.0.0.1:8000   # 10 кейсов -> evals/results.csv
```

Провайдер — polza.ai (`POLZA_API_KEY` в `.env`), модели в `LLM_MODEL` /
`LLM_FALLBACK_MODEL`, эмбеддинги в `EMBEDDING_MODEL` (1536). Лимит — 20
вопросов в час на пользователя, журнал — `qa_runs`; ответ без подтверждённых
цитат не отдаётся как успех.

## Ограничения текущего этапа

- `PUT .../registers` не транзакционен (delete + insert), но вход валидируется
  до записи; при обрыве сети возможна частичная потеря черновика. В SQL-версии
  публикации конфликты проверяются атомарно.
- Режим `mode=live` (вызов Context7 в рантайме) зарезервирован и отвечает
  `422 live_mode_unavailable`; прод работает на снапшоте.
