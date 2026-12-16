# docs/api.md — контракт API PROBE

Черновик контракта: код пишется после согласования. Схема данных —
`architecture.md`, бизнес-сценарий — раздел 5 там же.

> **Статус на 2026-12-16:** актуальная AI-функция — проверка схем
> (`POST /schematic-check`, `GET /schematic/quota`, раздел ниже). Разделы
> `/library`, `/catalog`, `/register-maps`, `/doc-sources`, `/assist` —
> legacy backend-этапа: UI удалён, backend остаётся до отдельной миграции.

- Базовый URL локально: `http://127.0.0.1:8000`
- Все маршруты, кроме `GET /health` и `GET /readyz`, требуют сессию Supabase Auth:

| Заголовок | Значение |
| --- | --- |
| `Authorization` | `Bearer <access_token>` |

- CORS: `http://localhost:3000` (dev), production-домен Vercel. Методы и
  заголовки — по белому списку, `credentials` не нужны (токен в заголовке).
- Ошибки — единый конверт `{"detail": {"code": "..."}}`; валидация входа —
  стандартный `422` FastAPI с массивом `detail`.
- Время — ISO 8601 UTC. Все `id` — UUID-строки.

## Ошибки

| HTTP | `code` | Когда |
| --- | --- | --- |
| 400 | `bad_request` | синтаксически неверный запрос |
| 401 | `unauthorized` | нет, просрочен или неверный JWT |
| 403 | `forbidden` | роль не позволяет операцию |
| 404 | `map_not_found` / `source_not_found` / `catalog_item_not_found` | объект отсутствует или чужой |
| 409 | `already_published`, `empty_map`, `overlap`, `version_conflict`, `catalog_item_exists`, `map_has_published_version` | конфликт состояния |
| 422 | `address_out_of_range`, `embedding_model_mismatch`, `invalid_map`, `validation_error`, `live_mode_unavailable` | невалидные данные |
| 429 | `rate_limited` | превышен лимит AI-запросов |
| 500 | `internal_error` | необработанная ошибка; тело без деталей, `X-Request-ID` в заголовке |
| 503 | `ai_unavailable`, `ai_invalid_output`, `auth_unavailable` | внешний сервис недоступен или ответ не подтверждён |

Чужой объект всегда отдаёт `404`, а не `403`: существование чужих данных не
раскрывается.

---

## `GET /health`

Без авторизации. `200 {"status": "ok"}`. Liveness: процесс отвечает.

## `GET /readyz`

Без авторизации. Readiness для платформы и монитора: `GET /auth/v1/settings`
валидирует publishable-ключ, `GET /rest/v1/` проверяет, что PostgREST отвечает
(таймаут 2 с). Не раскрывает URL и ключи.

```json
{ "status": "ok", "checks": { "supabase": "ok", "postgrest": "ok" } }
```

- `200` — ключ принят Auth и PostgREST отвечает;
- `503` — `{"status":"degraded","checks":{"supabase"|"postgrest":
  "not_configured" | "unreachable" | "config_error" | "http_N"}}`.
  Неверный или отозванный ключ даёт `supabase: config_error` (Auth отвечает
  `401 Invalid API key`). Для PostgREST `401`/`403` на `/rest/v1/` — нормальный
  ответ publishable-ключу («Secret API key required»), поэтому это `ok`:
  доступность сервиса, а не валидность ключа (её проверяет Auth).
- Результат кэшируется на 10 секунд, чтобы монитор не создавал запрос на
  каждый вызов. Транзиентный `429`/`5xx` от Supabase тоже даёт `503`:
  deploy-smoke считает это сбоем и откатывается, поэтому при rate-limit
  провайдера деплой повторяют, а не ищут регрессию в релизе.

Middleware добавляет `X-Request-ID` к обычным ответам и к обработанным 500;
значение из запроса принимается только если совпадает с
`[A-Za-z0-9._-]{1,64}`. CORS-preflight может не содержать заголовок.

## `GET /me`

Профиль из сессии (владелец берётся из JWT, клиент `user_id` не передаёт).

```json
{ "id": "6b1e8c3a-…", "email": "anna@example.test", "display_name": "Анна", "role": "editor" }
```

---

## Справочник электронщика

### `GET /catalog`

| Параметр | Тип | Описание |
| --- | --- | --- |
| `kind` | `nominal\|package\|wire\|material\|note` | фильтр по виду |
| `query` | string ≤100 | поиск по `code`, `title` |
| `limit` | int 1..100, default 20 | размер страницы |
| `offset` | int ≥0, default 0 | смещение |

Возвращает `published`; пользователь с ролью `editor` дополнительно видит
черновики (`published = false`).

```json
{
  "items": [
    {
      "id": "…",
      "kind": "package",
      "code": "0603",
      "title": "SMD 0603 (1608 metric)",
      "summary": "Корпус 1.6 × 0.8 мм, шаг 0.8 мм",
      "data": { "standard": "IPC-7351", "body_mm": [1.6, 0.8] },
      "tags": ["smd", "passive"],
      "source_url": "https://…",
      "version": 1,
      "published": true
    }
  ],
  "total": 42
}
```

### `GET /catalog/{id}`

`200` — одна запись в том же формате; `404 catalog_item_not_found`.

### `POST /catalog` — `editor`, `admin`

`201` — созданная запись. Тело: `kind`, `code`, `title`, `summary`, `data`,
`tags`, `source_url`, `published`. Проверки: `code` уникален в пределах
`kind` (409 `catalog_item_exists`), `source_url` только `http(s)` и ≤2048
символов, `data` — объект ≤8 КБ UTF-8, `tags` — ≤50 строк по ≤64 символа.
Неверные значения → `422` (стандартный Pydantic-конверт).

### `PATCH /catalog/{id}` — `editor`, `admin`

`200` — обновлённая запись; `version` увеличивается на 1.

### `DELETE /catalog/{id}` — `admin`

`204`. Физическое удаление допустимо: на записи справочника ничего не
ссылается по FK. `404 catalog_item_not_found` — записи нет; `403 forbidden` —
роль не `admin` (запись существует, но удаление не применено).

---

## Карты регистров

### Модель карты

```json
{
  "id": "…",
  "owner_id": "…",
  "device": "STM32-модуль климата",
  "vendor": "ACME",
  "model": "CL-100",
  "slave_id": 1,
  "description": "Карта для прошивки 2.3",
  "visibility": "private",
  "published_version": 3,
  "created_at": "2026-11-20T09:00:00Z",
  "updated_at": "2026-11-22T11:30:00Z"
}
```

### `GET /register-maps`

Свои карты + `public`-карты с опубликованной версией. Параметры: `query`,
`limit` (1..50, default 20), `offset`. Сортировка — `updated_at desc`.

### `GET /register-maps/{id}`

`200` — карта + `versions[]` (`version`, `status`, `created_at`,
`published_at`, `register_count`).

### `POST /register-maps`

`201` — карта и пустая draft-версия `1`.

```json
{
  "device": "STM32-модуль климата",
  "vendor": "ACME",
  "model": "CL-100",
  "slave_id": 1,
  "description": "Карта для прошивки 2.3",
  "visibility": "private"
}
```

Проверки: `device` 1..120, `slave_id` 1..247, `visibility` из списка.

### `PATCH /register-maps/{id}` — владелец

`200`. Менять можно `device`, `vendor`, `model`, `slave_id`, `description`,
`visibility`. `409 version_conflict`, если карта изменена конкурентно
(оптимистичная блокировка по `updated_at`).

### `DELETE /register-maps/{id}` — владелец

`204`; `409 map_has_published_version`, если есть опубликованная версия
(сначала нужно снять с публикации — отдельный маршрут не входит в MVP).

### `POST /register-maps/{id}/versions`

`201` — новая draft-версия с копией регистров последней версии.

```json
{ "based_on": 3, "version": 4, "status": "draft" }
```

### `GET /register-maps/{id}/versions/{version}`

`200` — версия и её регистры:

```json
{
  "version": 4,
  "status": "draft",
  "notes": null,
  "registers": [
    {
      "id": "…",
      "function": 3,
      "address": 0,
      "data_type": "s16",
      "scale": 0.1,
      "unit": "°C",
      "access": "r",
      "name": "Температура",
      "description": null,
      "bit_offset": null,
      "bit_length": null
    }
  ]
}
```

### `PUT /register-maps/{id}/versions/{version}/registers` — владелец

Заменяет набор регистров черновика целиком (delete + insert после полной
валидации входа; если сеть оборвалась между запросами, повторите PUT).
`200` — сохранённый
список.

Проверки: `address` 0..65535; `data_type` из списка; `scale ≠ 0`; `bit_*`
только для `bit`; `unique (function, address, bit_offset)`; для `u32`/`s32`/
`f32`/`string` — адрес + ширина не выходит за 65535.

`422 invalid_map` с массивом `details[]` (`address`, `field`, `message`).
Опубликованную версию менять нельзя: `409 version_immutable`.

### `POST /register-maps/{id}/versions/{version}/publish` — владелец

Бизнес-сценарий из `architecture.md` §5.

`200`:

```json
{ "status": "published", "version": 4, "superseded_version": 3 }
```

| HTTP | `code` | Условие |
| --- | --- | --- |
| 200 | — | опубликовано |
| 404 | `map_not_found` | нет карты/версии или она чужая |
| 409 | `already_published` | версия уже опубликована |
| 409 | `empty_map` | в версии нет регистров |
| 409 | `overlap` | пересечение адресов; в теле `conflicts[]` |
| 422 | `address_out_of_range` | адрес + ширина вне 0..65535 |

### `GET /register-maps/{id}/versions/{version}/export/c-header`

`200 text/x-c` — сгенерированный заголовок (пункт «со звёздочкой» из `TZ.md`):

```c
/* Generated by PROBE. Do not edit by hand. */
/* Map: ACME CL-100, version 4. */
#define REG_TEMPERATURE_ADDR 0x0000u
#define REG_TEMPERATURE_TYPE int16_t
#define REG_TEMPERATURE_SCALE 0.1f
```

Экспорт доступен для любой видимой пользователю версии; `404` — как выше.

---

## Документация

### `GET /doc-sources`

`200` — опубликованные источники корпуса (выжимки, а не документы):

```json
{
  "items": [
    {
      "id": "…",
      "library_id": "/xywml/stm32f1_hal_doc",
      "title": "STM32F1 HAL manual",
      "vendor": "STMicroelectronics / community mirror",
      "kind": "hal_manual",
      "source_url": "https://github.com/xywml/stm32f1_hal_doc",
      "reputation": "Medium",
      "topics": ["GPIO", "RCC", "USART", "DMA"],
      "snapshot_at": "2026-11-26T10:00:00Z",
      "chunk_count": 34
    }
  ]
}
```

Полные документы и содержимое выжимок этим маршрутом не отдаются.

### `GET /doc-sources/{id}`

`200` — карточка источника + темы с числом выжимок (`topic`, `chunk_count`);
`404 source_not_found`.

---

## AI-проверка схем (актуально)

### `GET /schematic/quota`

`200` — остаток на сегодня (UTC):

```json
{"quota": {"limit": 3, "used": 1, "remaining": 2,
  "tokens_limit": 25000, "tokens_used": 1751, "tokens_remaining": 23249,
  "reset_at": "2026-12-17T00:00:00+00:00"}}
```

### `POST /schematic-check`

Принимает одно изображение PNG/JPG/WebP: base64, `media_type` (по magic
bytes), необязательный `focus` ≤500 символов. Лимиты: файл ≤3 МБ, сторона
≤4096 px, сумма ≤12 Мп; 3 проверки и 25 000 токенов в день на пользователя,
антифлуд 20 с, глобальный дневной бюджет токенов/стоимости.

```json
{"image_base64": "...", "media_type": "image/png", "focus": "питание и обвязка ОУ"}
```

`200`: `{data: {summary, verdict, findings[], questions[], unreadable[]},
meta: {request_id, model, latency_ms, usage, quota}}`, где `verdict` —
`ok|needs_review|unreadable`, finding — `{severity, category, title, detail,
location, suggestion, confidence}`.

Ошибки: `401 unauthorized`; `422 invalid_image | unsupported_type | too_large`;
`429 quota_exceeded | rate_limited | budget_exceeded`;
`503 ai_unavailable | ai_invalid_output`. Журнал `schematic_checks` хранит
только метаданные (хэш, размеры, модель, токены, стоимость), без изображения.

## AI-функция (legacy backend, UI удалён)

### `POST /assist`

Вопрос по документации и справочнику. Ответ всегда с цитатами на источник.
Перед векторным поиском сервер ищет точные совпадения в справочнике
(`catalog_items`) по словам вопроса; такие цитаты приходят с
`library_id = "/probe/catalog"`.

```json
{
  "question": "Какие биты в GPIOx_CRL задают режим вывода?",
  "mode": "snapshot",
  "filters": { "library_id": "/xywml/stm32f1_hal_doc", "topic": "GPIO" }
}
```

`mode`: `snapshot` (по умолчанию, поиск по выжимкам). `live` зарезервирован
под вызов Context7 в рантайме и сейчас отвечает `422 live_mode_unavailable`.

`200`:

```json
{
  "data": {
    "answer": "Режим задаётся битами MODEy[1:0] в GPIOx_CRL; …",
    "citations": [
      {
        "chunk_id": "…:gpio-crl:0",
        "library_id": "/xywml/stm32f1_hal_doc",
        "topic": "GPIO CRL/CRH: режимы и CNF",
        "source_url": "https://github.com/xywml/stm32f1_hal_doc/blob/main/…"
      }
    ],
    "needs_clarification": false,
    "insufficient_context": false
  },
  "meta": { "request_id": "…", "model": "…", "origin": "snapshot", "latency_ms": 1830, "usage": { "input_tokens": 980, "output_tokens": 210 } }
}
```

| HTTP | `code` | Условие |
| --- | --- | --- |
| 401 | `unauthorized` | нет сессии |
| 422 | `validation_error` | пустой вопрос, вопрос > 1000 символов |
| 422 | `embedding_model_mismatch` | модель запроса ≠ модель корпуса |
| 429 | `rate_limited` | > 20 вопросов в час на пользователя |
| 503 | `ai_unavailable` | провайдер недоступен после всех попыток |
| 503 | `ai_invalid_output` | ответ не прошёл проверку цитат или фактов |

Сервер нормализует `citations` (принимает `id` и `[id]`), проверяет, что каждый
`chunk_id` взят из переданных фрагментов, и что числа/адреса из ответа есть в
цитируемом тексте. Неподтверждённый ответ не показывается как успех.

Отсутствие материала — это не ошибка: `200` с
`insufficient_context=true`, пустым `citations` и `needs_clarification=true`;
LLM в этом случае не вызывается.

---

## Служебные CLI (не HTTP)

| Команда | Назначение |
| --- | --- |
| `python -m backend.cli sync-docs --library … --topics GPIO,RCC` | Context7 → черновики выжимок в `docs/knowledge/` |
| `python -m backend.cli ingest-docs --knowledge docs/knowledge` | выжимки → chunks → embeddings |
| `python -m backend.cli embed-one "текст"` | один эмбеддинг: модель, длина, первые 8 чисел, usage |
| `python -m backend.cli search-docs "запрос" --top 5` | поиск без LLM |
| `python -m backend.cli evals --cases evals/cases.jsonl` | прогон eval-набора |

Служебные команды используют `SUPABASE_SERVICE_KEY` и `CONTEXT7_API_KEY` из
локального окружения; ключи не печатаются, не попадают в README и историю
команд.

---

## Порядок TDD

1. `tests/test_health.py`, `tests/test_auth.py` — 401 без токена, `/me`.
2. `tests/test_register_maps.py` — CRUD, чужая карта → 404, валидация.
3. `tests/test_publish.py` — все исходы из таблицы `publish`.
4. `tests/test_catalog.py` — роли `editor`/`user`, уникальность `code`.
5. `tests/test_assist.py` — моки LLM и embedding: валидный ответ, лишнее
   поле, цитата не из контекста, пустой retrieval, таймаут → 503, лимит 429.
6. `tests/test_access_rls.py` — негативные проверки на двух аккаунтах
   (реальный Supabase, отдельный маркер `@pytest.mark.integration`).
