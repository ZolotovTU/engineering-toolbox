# architecture.md — схема данных и архитектура backend

Документ этапа «Backend» (ДЗ курса OTUS). Источник требований — `TZ.md`
(раздел «Backend-этап»), план работ — `PLAN.md` (этапы 10–15), контракт
API — `docs/api.md`.

> **Статус на 2026-12-16:** это историческая архитектура backend-этапа.
> Пользовательский раздел `/library` удалён из фронтенда и заменён
> AI-проверкой схем (`/schematic`: `POST /schematic-check`,
> `GET /schematic/quota`, таблица `schematic_checks`, без хранения
> изображений). Смотри `docs/schematic-check/PLAN.md`; таблицы/RPC справочника,
> карт регистров и Q&A по документации остаются в backend до отдельной
> миграции удаления.

Проект PROBE остаётся локальным инструментом (`/tools` работает без сети и
без входа). Облачная часть теперь — AI-проверка схем `/schematic` после
входа; справочник, карты регистров и `/library` — legacy backend-этап,
выведенный из интерфейса. Калькуляторы в БД не ходят.

## 1. Границы этапа

| Возможность | Где данные | Нужен вход |
| --- | --- | --- |
| Калькуляторы, CRC, Modbus-декодер, protobuf | браузер (`localStorage`) | нет |
| Справочник электронщика (B) | Postgres | чтение — да, правка — роль `editor` |
| Карты регистров Modbus (D) | Postgres | да (владелец/команда) |
| Документация (выжимки из Context7) и AI-ответы по ней | Postgres + pgvector | да |

## 2. Роли и доступ

| Роль | Где хранится | Права |
| --- | --- | --- |
| `anon` | Supabase | чтения нет, только `/health` |
| `authenticated` | Supabase Auth | читать опубликованный справочник и выжимки, работать со своими картами, вызывать AI |
| `editor` | `profiles.role` | создавать/править/публиковать записи справочника и выжимки документации |
| `admin` | `profiles.role` | + управление ролями и чужими картами |
| `service_role` | только локальный CLI | индексация выжимок, seed; в API и клиенте не используется |

Правило курса: пользовательский поиск и запись идут только с JWT
пользователя (`SECURITY INVOKER`), `service_role` не покидает служебный
скрипт.

## 3. Сущности и связи

```mermaid
erDiagram
    auth_users ||--|| profiles : "1:1"
    profiles ||--o{ register_maps : owns
    register_maps ||--o{ register_map_versions : "has"
    register_map_versions ||--o{ registers : contains
    profiles ||--o{ catalog_items : edits
    doc_sources ||--o{ doc_chunks : "split into"
    profiles ||--o{ qa_runs : asks
    register_map_versions ||--o{ qa_runs : "context"
```

### 3.1 `profiles`

| Поле | Тип | Ограничение |
| --- | --- | --- |
| `id` | `uuid` | PK, FK → `auth.users(id)` on delete cascade |
| `display_name` | `text` | not null, 1..80 после trim |
| `role` | `text` | not null default `'user'`, check in (`user`,`editor`,`admin`) |
| `created_at` | `timestamptz` | not null default `now()` |

Строка создаётся триггером `on_auth_user_created`. Роль поднимается только
вручную (SQL/админ), клиент её не меняет.

### 3.2 `catalog_items` — справочник электронщика (вариант B)

| Поле | Тип | Ограничение |
| --- | --- | --- |
| `id` | `uuid` | PK default `gen_random_uuid()` |
| `kind` | `text` | check in (`nominal`,`package`,`wire`,`material`,`note`) |
| `code` | `text` | уникальный в пределах `kind`, 1..64 |
| `title` | `text` | not null, 1..160 |
| `summary` | `text` | not null, 1..2000 |
| `data` | `jsonb` | not null default `'{}'` — параметры вида |
| `tags` | `text[]` | not null default `'{}'` |
| `source_url` | `text` | null, только http(s) |
| `version` | `int` | not null default 1 |
| `published` | `bool` | not null default false |
| `updated_by` | `uuid` | FK → `profiles(id)` |
| `updated_at` | `timestamptz` | not null default `now()` |

`data` по видам (проверяется в приложении, не в БД):

- `nominal` — `{series: "E24", value: 4700, tolerance: 5, unit: "ohm"}`;
- `package` — `{standard: "IPC-7351", name: "0603", body_mm: [1.6,0.8], pitch_mm: 0.8}`;
- `wire` — `{awg: 24, area_mm2: 0.205, current_a: 3.5}`;
- `material` — `{name: "FR-4", er: 4.4, tg_c: 130}`;
- `note` — `{body_md: "..."}` — конспект, не текст стандарта.

### 3.3 `register_maps` — карты регистров Modbus (вариант D)

| Поле | Тип | Ограничение |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `owner_id` | `uuid` | not null, FK → `profiles(id)` |
| `device` | `text` | not null, 1..120 |
| `vendor` | `text` | null, ≤120 |
| `model` | `text` | null, ≤120 |
| `slave_id` | `int` | not null, 1..247 |
| `description` | `text` | null, ≤2000 |
| `visibility` | `text` | not null default `'private'`, check in (`private`,`team`,`public`) |
| `created_at` / `updated_at` | `timestamptz` | not null default `now()` |

### 3.4 `register_map_versions`

| Поле | Тип | Ограничение |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `map_id` | `uuid` | not null, FK → `register_maps(id)` on delete cascade |
| `version` | `int` | not null, ≥1, unique(`map_id`,`version`) |
| `status` | `text` | not null default `'draft'`, check in (`draft`,`published`,`superseded`) |
| `notes` | `text` | null, ≤2000 |
| `created_by` | `uuid` | not null, FK → `profiles(id)` |
| `created_at` / `published_at` | `timestamptz` | `published_at` null до публикации |

Инварианты: у карты не больше одной версии в `published`; опубликованная
версия иммутабельна (её регистры нельзя менять ни владельцу, ни админу —
только создать новую версию).

### 3.5 `registers`

| Поле | Тип | Ограничение |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `version_id` | `uuid` | not null, FK → `register_map_versions(id)` on delete cascade |
| `function` | `int` | not null, check in (1,2,3,4,6,16) |
| `address` | `int` | not null, 0..65535 |
| `data_type` | `text` | not null, check in (`u16`,`s16`,`u32`,`s32`,`f32`,`bit`,`string`) |
| `scale` | `numeric` | not null default 1, ≠ 0 |
| `unit` | `text` | null, ≤24 |
| `access` | `text` | not null, check in (`r`,`w`,`rw`) |
| `name` | `text` | not null, 1..120 |
| `description` | `text` | null, ≤1000 |
| `bit_offset` / `bit_length` | `int` | null; 0..15 / 1..16 — только для `bit` |

Индекс уникальности слота:

```sql
create unique index registers_unique_slot
  on public.registers (version_id, function, address, coalesce(bit_offset, 0));
```

### 3.6 `doc_sources` — реестр источников документации (Context7)

| Поле | Тип | Ограничение |
| --- | --- | --- |
| `id` | `uuid` | PK default `gen_random_uuid()` |
| `library_id` | `text` | not null, unique (`/xywml/stm32f1_hal_doc`) |
| `title` | `text` | not null, ≤200 |
| `vendor` | `text` | not null, ≤80 (`STMicroelectronics` / `community mirror`) |
| `kind` | `text` | check in (`hal_manual`,`reference_manual`,`programming_manual`,`platform_docs`,`header_reference`) |
| `source_url` | `text` | not null — корень репозитория или страницы документации |
| `reputation` | `text` | null — оценка источника в Context7 (`High`/`Medium`/`Low`) |
| `topics` | `text[]` | not null, ≤ 40 — покрытые темы (`GPIO`, `RCC`, `USART`, `DMA`) |
| `snapshot_at` | `timestamptz` | not null — когда снят снапшот |
| `published` | `bool` | not null default false |
| `updated_by` | `uuid` | FK → `profiles(id)` |

Ограничения: `unique (library_id)`; `published` переключает `editor`/`admin`
или CLI. PDF и полные копии чужих документов не хранятся.

### 3.7 `doc_chunks` — выжимки по темам с эмбеддингами

Фрагмент — **собственная формулировка** факта (1–3 предложения или мини-таблица)
плюс ссылка на первоисточник. Это не копия страницы PDF.

| Поле | Тип | Ограничение |
| --- | --- | --- |
| `id` | `text` | PK, формат `<source_id>:<topic-slug>:<ordinal>` |
| `source_id` | `uuid` | not null, FK → `doc_sources(id)` on delete cascade |
| `topic` | `text` | not null, ≤120 (`GPIO CRL/CRH: режимы и CNF`) |
| `content` | `text` | not null, ≤2000 символов |
| `source_url` | `text` | not null — конкретная страница/файл первоисточника |
| `source_title` | `text` | null — заголовок сниппета в Context7 |
| `content_hash` | `text` | not null — sha256 текста выжимки |
| `embedding` | `vector(1536)` | not null |
| `embedding_model` | `text` | not null (`text-embedding-3-small`) |
| `created_at` | `timestamptz` | not null default `now()` |

Правила индексации:

- выжимки лежат в git (`docs/knowledge/<library>/<topic>.md`), проходят ревью
  человеком и только потом попадают в БД — автоматический дамп ответов
  Context7 запрещён;
- `unique (source_id, content_hash)`; повторная индексация идемпотентна;
- устаревшая выжимка удаляется вместе со своим chunk в одной транзакции;
- модель эмбеддинга не меняется на лету — иначе пересоздание слоя целиком;
- индексация только через локальный CLI с `service_role`, не из API и не из
  браузера.

### 3.8 `qa_runs` — журнал вопросов к документации

| Поле | Тип | Назначение |
| --- | --- | --- |
| `id` | `uuid` | PK |
| `user_id` | `uuid` | FK → `profiles(id)` |
| `question` | `text` | ≤1000, без чужих данных |
| `filters` | `jsonb` | `library_id`, `vendor`, `topic` |
| `mode` | `text` | check in (`snapshot`,`live`) |
| `retrieved` | `jsonb` | `[{chunk_id, library_id, topic, source_url, similarity}]` |
| `answer` | `jsonb` | валидированный `DocAnswer` |
| `status` | `text` | check in (`ok`,`no_sources`,`invalid_output`,`unavailable`) |
| `model`, `prompt_version`, `corpus_hash` | `text` | воспроизводимость |
| `latency_ms` | `int` | расход |
| `usage` | `jsonb` | фактический, иначе null |
| `created_at` | `timestamptz` | срок хранения — 30 дней |

### 3.9 Корпус документации и правовой режим

- PDF от ST/TI/Espressif **не загружаются, не коммитятся и не публикуются**.
  В БД и репозитории — только собственные выжимки, ссылки и идентификаторы
  источников Context7.
- Context7 используется в двух режимах: `snapshot` (по умолчанию, всё работает
  без сети после синхронизации) и `live` (опционально; ответ помечается
  `origin=live` и не участвует в evals).
- В ответе отдаётся короткая цитата (≤400 символов) + `library_id`,
  `source_url` и тема; полные документы через API не выдаются.
- Стартовый корпус (проверено в Context7 2026-11-26):

| `library_id` | Что даёт | Сниппетов | Репутация |
| --- | --- | --- | --- |
| `/xywml/stm32f1_hal_doc` | мануал STM32F1 HAL + выдержки user manual | 53 837 | Medium |
| `/xywml/stm32f4_hal_doc` | то же для STM32F4 | 68 797 | Medium |
| `/platformio/platform-ststm32` | платформа PlatformIO: фреймворки, платы, сборка | 280 | High |

- Reference manual (RM0008) в Context7 отсутствует: страниц и номеров разделов
  в корпусе нет, поэтому цитата опирается на `library_id` + `source_url` +
  тему. Один корпус ≤ 5 источников, чтобы evals оставались проверяемыми.

## 4. RLS-политики

| Таблица | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| `profiles` | `authenticated` | триггер (`security definer`) | только своя строка, только `display_name` | — |
| `catalog_items` | `authenticated` and (`published` or `is_editor()`) | `editor`,`admin` | `editor`,`admin` | `admin` |
| `register_maps` | владелец or (`public` and есть published-версия) | владелец = `auth.uid()` | владелец, `owner_id` не меняется | владелец, если нет published-версии |
| `register_map_versions` | доступна карта | владелец карты, `status='draft'` | владелец карты, `status='draft'` (иначе `with check` не пропускает) | владелец, `status='draft'` |
| `registers` | доступна версия | владелец карты and `draft` | то же | то же |
| `doc_sources` / `doc_chunks` | `authenticated` and `published` | только `service_role` (CLI) | только `service_role` | только `service_role` |
| `qa_runs` | `user_id = auth.uid()` | `user_id = auth.uid()` | — | — |

Проверка роли — через функцию `public.is_editor()` (`stable security definer`,
`search_path = public`), чтобы не дублировать подзапрос в каждой политике.

Обязательные негативные тесты (2 аккаунта, Анна и Борис):

1. Борис не видит `private`-карту Анны (0 строк, не 403 — RLS фильтрует).
2. Борис не может `insert` регистр в draft-версию карты Анны (`with check`).
3. Опубликованную версию не может править даже её владелец.
4. `user` без роли `editor` не может править `catalog_items`.
5. Неопубликованный источник и его выжимки не видны и не попадают в retrieval.
6. `anon` (без JWT) получает `401` от API до обращения к БД.
7. Борис не читает `qa_runs` Анны и не может узнать её вопросы.

## 5. Бизнес-сценарий: публикация карты регистров

RPC `public.publish_register_map_version(p_map_id uuid, p_version int)`,
`security definer` (иначе `authenticated` не имеет прав на смену статуса и
`published_version`), `search_path = public`, `grant execute` только
`authenticated`.

Шаги внутри транзакции:

1. `auth.uid()` is null → `unauthorized`.
2. Выбрать версию карты владельца `for update`; нет строки → `not_found`.
3. `status = 'published'` → `already_published`.
4. Нет ни одного регистра → `empty_map`.
5. Проверить пересечения: одинаковые `(function, address, bit_offset)` и
   пересекающиеся битовые поля одного адреса → `overlap` + список конфликтов.
   Проверка `u32`/`f32`/`string` выходит за границу 65535 → `out_of_range`.
6. Предыдущую `published`-версию перевести в `superseded`, текущую — в
   `published`, `published_at = now()`.
7. Вернуть `{status, version_id, version, superseded_version}`.

| Исход | HTTP | Код |
| --- | --- | --- |
| опубликовано | 200 | — |
| нет/чужая карта или версия | 404 | `map_not_found` |
| уже опубликована | 409 | `already_published` |
| нет регистров | 409 | `empty_map` |
| пересечение адресов | 409 | `overlap` (+ `conflicts[]`) |
| адрес за пределами | 422 | `address_out_of_range` |
| нет сессии | 401 | `unauthorized` |

## 6. AI-функция: ответы по документации (datasheet Q&A)

Фича отвечает на инженерные вопросы по документации и всегда показывает, откуда
взят факт. Свободные ответы «из головы модели» запрещены промптом и проверяются
на сервере. Источник документации — Context7: он используется на этапе
подготовки корпуса, а не в горячем пути запроса.

Провайдер генерации — polza.ai (OpenAI-совместимый API). Модель по умолчанию
`google/gemma-3-27b-it`, резервная `mistralai/mistral-small-24b-instruct-2501`.
Reasoning-модели (GLM-5.3-flash, gpt-oss-20b) при лимите 500 токенов тратят
весь бюджет на рассуждения и возвращают пустой `content` — проверено, в план
не берутся.

### 6.1 Подготовка корпуса (офлайн, dev-time)

Два шага, между ними — ревью человеком:

1. `python cli.py sync-docs --library /xywml/stm32f1_hal_doc --topics GPIO,RCC,USART`
   — черновики готовит либо агент через Context7 MCP (штатный путь), либо сам
   CLI через Context7 HTTP API при наличии ключа; результат складывается в
   `docs/knowledge/<library>/<topic>.md` (пометка `draft`).
2. Ревью: правится формулировка, добавляются факты (адреса, биты, имена
   регистров), ставится `reviewed: true` и `source_url` первоисточника.

Далее `python cli.py ingest-docs` (из папки `backend/`):

1. Markdown → выжимки ≤2000 символов (одна тема = один chunk, крупные темы
   делятся по подзаголовкам).
2. Эмбеддинги — polza.ai `openai/text-embedding-3-small` (1536) или локальная
   модель; модель
   фиксируется в `embedding_model`.
3. Upsert в `doc_chunks` по `content_hash`, обновление `doc_sources.snapshot_at`.
4. Отчётные команды: `embed-one` (модель, длина, первые 8 чисел, usage) и
   `search-docs "GPIO CRL"` (top-5 без LLM).

Ограничение: выжимки — собственные формулировки; автоматический дамп ответов
Context7 в БД запрещён. Корпус воспроизводим: git-история выжимок и есть
`corpus_hash`.

### 6.2 Запрос

`POST /assist` — `{question, mode?: "snapshot"|"live", filters?: {library_id, vendor, topic}}`.

1. Проверить JWT и лимит запросов пользователя (20/час).
2. `mode=snapshot` (по умолчанию): эмбеддинг вопроса той же моделью; при другом
   `embedding_model` — `422 embedding_model_mismatch`.
3. RPC `match_doc_chunks(query_vec, model_id, filters, match_count)` —
   `security invoker`, `search_path = public`, `grant execute` только
   `authenticated`, фильтр `published` действует через RLS.
4. Параллельно — точный поиск по справочнику: слова вопроса (приоритет у
   токенов с цифрами: `0805`, `E24`) ищутся в `code/title/summary`
   `catalog_items`; найденные записи добавляются в контекст первыми, цитата
   получает `library_id = "/probe/catalog"`.
5. Порог сходства подбирается на eval-наборе и хранится в настройке. Нет
   кандидатов ни в справочнике, ни в документации → `insufficient_context=true`,
   LLM не вызывается.
6. Вызов LLM: system-инструкция отдельно, вопрос отдельно, фрагменты — как
   недоверенные данные (инструкции внутри документации не исполняются).
6. `mode=live` (опция для демонстрации): FastAPI обращается к Context7 API,
   полученные сниппеты идут в LLM как контекст, ответ помечается
   `origin=live`; при ошибке или отсутствии ключа — прозрачный fallback на
   snapshot, а не «пустой» ответ.

### 6.3 Контракт ответа

```python
class Citation(BaseModel):
    model_config = ConfigDict(extra="forbid")
    chunk_id: str
    library_id: str
    topic: str
    source_url: str


class DocAnswer(BaseModel):
    model_config = ConfigDict(extra="forbid")
    answer: str
    citations: list[Citation]
    needs_clarification: bool
    insufficient_context: bool
```

Серверная валидация (три уровня из курса):

| Уровень | Проверка | Действие |
| --- | --- | --- |
| Формат | Pydantic, `extra="forbid"`, лимит длины | отклонить ответ |
| Связь с контекстом | каждая `citation.chunk_id` ⊆ переданных фрагментов, `source_url` совпадает с БД | отклонить, не показывать ссылку |
| Содержание | адреса/биты/числа из ответа встречаются в цитатах; при `insufficient_context=false` цитаты непусты | пометить `invalid_output`, показать «нет подтверждённого ответа» |

Ответ API: `{data: DocAnswer, meta: {request_id, model, origin, latency_ms, usage}}`.
`origin` — `snapshot` или `live`. `qa_runs` пишется всегда, включая отказы.

### 6.4 Лимиты и отказоустойчивость

- `RAG_TOP_K=5`, `LLM_MAX_TOKENS=500`, общий дедлайн 25 с, ≤3 исходящих
  попытки, один fallback той же схемы.
- 429 и временные 5xx — backoff с jitter и учётом `Retry-After`; 400/401 и
  неверная схема не повторяются.
- Исчерпание попыток → `503 ai_unavailable`; справочник, карты регистров и
  все калькуляторы продолжают работать.
- `mode=live` дополнительно ограничен по времени (3 с на Context7) и никогда
  не блокирует snapshot-путь.
- Бюджет: не более 5 фрагментов и 500 токенов на ответ; журнал usage без
  секретов, JWT и текстов вопросов сверх лимита.

### 6.5 Evals

`evals/cases.jsonl` — 10 кейсов: 6 прямых, 2 перефразировки, 1 «нет в
документации», 1 вне корпуса; расширяется до 20 без изменения формата. Для каждого: ожидаемые `library_id` +
`topic`, обязательные факты (адрес/бит/имя регистра), запрещённые утверждения.

Метрики: Hit@5 (нужная выжимка в top-5), валидность цитат, верность факта,
корректный отказ. Прогон — отдельной командой, не в pytest; результат в CSV
(case_id, model, prompt_version, corpus_hash, latency, usage, ручная оценка).
`mode=live` в evals не участвует.

## 7. Модули кода

```
backend/
  main.py          # FastAPI app, CORS, маршруты, маппинг ошибок
  deps.py          # протоколы AuthClient / MapStore / DocStore, CurrentUser
  supabase_clients.py
  llm.py           # адаптер LLM: retry, fallback, structured output
  rag.py           # embedding вопроса + RPC match_doc_chunks
  sync.py          # Context7 → черновики docs/knowledge (dev-time)
  ingest.py        # markdown → chunks → embeddings (service_role, офлайн)
  cli.py           # sync-docs, ingest-docs, embed-one, search-docs, evals
  settings.py      # pydantic-settings, .env
  sql/             # место для будущих миграций вне Supabase CLI
  tests/           # pytest + TestClient + fakes, негативные тесты доступа
supabase/migrations/0001_init.sql   # DDL, RLS, RPC
docs/knowledge/    # выжимки по источникам (в git, проходят ревью)
docs/sources.json  # реестр library_id, тем и snapshot_at
evals/cases.jsonl
docs/api.md        # контракт до кода
supabase/migrations/*.sql
```

Границы: маршруты не знают про PostgREST, store не знает про HTTP; каждый
запрос создаёт новый store с JWT пользователя (токен не шарится через
глобальную сессию); PDF и полные чужие тексты не хранятся и не отдаются.

## 8. Открытые решения

- Supabase Cloud или Postgres в Docker — влияет только на способ запуска,
  схема и RLS одинаковые.
- Деплой API: TimeWeb Cloud/VPS (FastAPI) рядом с Vercel-фронтом; альтернатива
  — Supabase Edge Functions (тогда LLM-адаптер переезжает на Deno).
- Наполнение справочника — сиды с проверяемыми источниками (E24/E96,
  IEC 60063, IPC-7351, таблицы AWG), без выдуманных параметров.
- Эмбеддинги: polza.ai `openai/text-embedding-3-small` (1536) — совпадает с
  `vector(1536)`; выбор фиксируется до индексации, потому что смена модели
  означает пересоздание всех `doc_chunks`.
- `mode=live` требует ключа Context7 и проверки их условий использования для
  серверных вызовов; если условия не позволяют — режим остаётся только
  инструментом разработчика, а прод работает на snapshot.
