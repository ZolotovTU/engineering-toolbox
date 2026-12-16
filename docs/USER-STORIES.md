# User Stories и Acceptance Criteria — PROBE

**Версия:** 1.0 (2026-12-16)
**Связанные документы:** [PRD.md](PRD.md), [DESIGN.md](../DESIGN.md),
[TZ.md](../TZ.md), [api.md](api.md), [schematic-check/PLAN.md](schematic-check/PLAN.md).

## Сводка

| ID | Роль | История | Приоритет |
|---|---|---|---|
| US-01 | Embedded-разработчик | Разбираю protobuf/CRC/Modbus офлайн | Must |
| US-02 | Инженер/радиолюбитель | Считаю цепи, ОУ и SMD-маркировку | Must |
| US-03 | Пользователь | Делюсь ссылкой на расчёт и возвращаюсь к нему | Should |
| US-04 | Пользователь | Пользуюсь на телефоне, в тёмной теме и с клавиатуры | Must |
| US-05 | Посетитель | Отправляю обратную связь и понимаю статус отправки | Should |
| US-06 | Пользователь | Вхожу через Supabase Auth и вижу понятные ошибки | Must |
| US-07 | Инженер | Загружаю схему и получаю структурированный отчёт | Must |
| US-08 | Инженер | Вижу замечания с важностью, категорией и уверенностью | Must |
| US-09 | Владелец продукта | Контролирую расходы и злоупотребления AI | Must |
| US-10 | Пользователь | Знаю, что изображение не сохраняется | Must |
| US-11 | Инженер | Получаю понятную ошибку при сбое AI/валидации | Must |
| US-12 | Владелец продукта | Продукт доступен онлайн и обновляется через CI/CD | Must |

---

## US-01 — Офлайн-инструменты протоколов

**Как** embedded-разработчик, **я хочу** разбирать protobuf wire format, считать
CRC и разбирать/собирать кадры Modbus RTU прямо в браузере, **чтобы** не
зависеть от сети и сторонних сервисов.

**Acceptance criteria**

- AC-01.1: `/tools` открывается без backend и без регистрации; вкладки
  Protobuf, CRC, Modbus RTU и Калькуляторы доступны.
- AC-01.2: Protobuf декодирует wire types 0/1/2/5, legacy-группы и 64-битные
  значения; ошибки содержат смещение.
- AC-01.3: CRC считает 9 алгоритмов, выводит LE/BE и проходит self-test по
  эталонным векторам.
- AC-01.4: Modbus RTU разбирает функции 0x01–0x06, проверяет CRC, кодирует
  запросы и отклоняет кадры с неверной длиной/CRC.
- AC-01.5: некорректный ввод показывает `role="alert"` и не приводит к
  `NaN`/`Infinity`/исключению.

**Evidence:** `tests/unit/protobuf.test.mjs`,
`tests/unit/protobuf-boundaries.test.mjs`, `tests/unit/crc.test.mjs`,
`tests/unit/modbus.test.mjs`, `tests/unit/hex.test.mjs`, `tests/ui/tools.py`.

## US-02 — Калькуляторы, ОУ и SMD-маркировка

**Как** инженер или радиолюбитель, **я хочу** считать электрические цепи,
схемы на ОУ и расшифровывать маркировку SMD-компонентов, **чтобы** быстро
проверять номиналы и не путать коды.

**Acceptance criteria**

- AC-02.1: доступны закон Ома, делитель, резистор для LED (+E24), RC-фильтр,
  цветовая маркировка резисторов 4/5 полос.
- AC-02.2: вкладка «ОУ» поддерживает 6 схем (inverting, non-inverting, buffer,
  difference, integrator, schmitt), показывает SVG-схему и предупреждения.
- AC-02.3: SMD-декодер распознаёт EIA-96, 3/4-значные коды, R/K/M-нотацию,
  повёрнутые кандидаты, коды конденсаторов и обратный поиск; SOT-23/fuse коды
  не декодируются и получают предупреждение.
- AC-02.4: невалидные значения (ноль, отрицательные, NaN/Infinity,
  невозможные комбинации) возвращают `ok:false` с русским текстом ошибки.
- AC-02.5: расчёты детерминированы, работают офлайн и покрыты эталонными
  векторами.

**Evidence:** `lib/calc.ts`, `lib/opamp.ts`, `lib/smd.ts`,
`tests/unit/calc.test.mjs`, `tests/unit/calc-error.test.mjs`,
`tests/unit/opamp.test.mjs`, `tests/unit/smd.test.mjs`,
`tests/ui/opamp.py`, `tests/ui/smd.py`, `docs/smd-marking/CONTRACT.md`.

## US-03 — Share-link и сохранение состояния

**Как** пользователь, **я хочу** поделиться ссылкой на конкретный инструмент
с введёнными данными и вернуться к своим вкладкам позже, **чтобы** не вводить
данные заново.

**Acceptance criteria**

- AC-03.1: `?tab=<protobuf|crc|modbus|calc|opamp>&input=...` открывает нужную
  вкладку и подставляет ввод в чистой вкладке браузера.
- AC-03.2: кнопка «Поделиться» обновляет URL через `replaceState` без reload и
  копирует ссылку в буфер обмена.
- AC-03.3: последнее состояние вкладок сохраняется в `localStorage` и
  восстанавливается после перезагрузки.

**Evidence:** `hooks/use-persisted.ts`, `tests/e2e/test_golden.py`
(`test_tools_crc_and_share_link`), `tests/ui/tools.py`.

## US-04 — Адаптивность, темы и доступность

**Как** пользователь, **я хочу** работать с приложением на телефоне и
десктопе, в светлой/тёмной теме, с клавиатуры и без лишней анимации,
**чтобы** интерфейс был доступен в любых условиях.

**Acceptance criteria**

- AC-04.1: на ширинах 375/768/1024/1440 px нет горизонтального скролла и
  обрезанных контролов; вкладки на мобильном переключаются.
- AC-04.2: светлая и тёмная темы сохраняются; цвета используют semantic-токены.
- AC-04.3: интерактивные элементы доступны с клавиатуры, имеют видимый
  `focus-visible` и контраст ≥ 4.5:1.
- AC-04.4: при `prefers-reduced-motion` контент виден сразу, 3D-модель
  заменяется PNG.
- AC-04.5: axe-проверки публичных страниц — 0 нарушений.

**Evidence:** `tests/ui/a11y.py`, `tests/ui/motion.py`,
`tests/ui/tabs_scroll.py`, `tests/ui/navigation.py`, `tests/ui/units.py`.

## US-05 — Форма обратной связи

**Как** посетитель, **я хочу** отправить баг, идею или вопрос и видеть статус
отправки, **чтобы** быть уверенным, что сообщение дошло, или не потерять текст
при ошибке.

**Acceptance criteria**

- AC-05.1: пустые/невалидные поля блокируются с понятным сообщением.
- AC-05.2: во время отправки показывается состояние отправки, кнопка
  защищена от повторной отправки.
- AC-05.3: при успехе показывается подтверждение; при ошибке сети/сервиса —
  `role="alert"`, введённый текст сохраняется.
- AC-05.4: honeypot (`botcheck`) заполняется только ботами и блокирует
  отправку.

**Evidence:** `components/feedback-form.tsx`,
`tests/e2e/test_golden.py` (`test_feedback_validation_success_and_error`),
`tests/ui/landing_feedback.py`.

## US-06 — Аутентификация

**Как** пользователь, **я хочу** войти по email и паролю и видеть понятную
ошибку при неверных данных или проблемах сети, **чтобы** получить доступ к
AI-проверке схем.

**Acceptance criteria**

- AC-06.1: `/login` валидирует email и пароль на клиенте.
- AC-06.2: неверные учётные данные и сетевая ошибка показывают разные
  сообщения; ошибка имеет `role="alert"`.
- AC-06.3: без сессии `/schematic` показывает гейт входа и не отправляет
  изображение.
- AC-06.4: API без валидного `Authorization: Bearer <token>` возвращает
  `401 unauthorized`.

**Evidence:** `app/login/page.tsx`, `lib/supabase.ts`,
`tests/e2e/test_golden.py` (`test_library_removed_and_schematic_gate`),
`backend/tests/test_auth.py`, `backend/tests/test_schematic.py`.

## US-07 — Загрузка схемы и AI-отчёт

**Как** инженер, **я хочу** загрузить одну схему PNG/JPG/WebP (или вставить
из буфера), при желании указать фокус проверки и получить структурированный
отчёт, **чтобы** увидеть вероятные ошибки до ERC/симуляции.

**Acceptance criteria**

- AC-07.1: поддерживаются drag-and-drop, выбор файла и вставка из буфера;
  отклоняются пустые, неподдерживаемые и слишком большие файлы (>3 МБ,
  >4096 px, >12 Мп) с понятной ошибкой.
- AC-07.2: клиент уменьшает изображение через Canvas до допустимых размеров и
  отправляет фактический MIME-тип.
- AC-07.3: `POST /schematic-check` возвращает `data` (`summary`, `verdict`,
  `findings`, `questions`, `unreadable`) и `meta` (`request_id`, `model`,
  `latency_ms`, `usage`, `quota`).
- AC-07.4: UI показывает вердикт, findings по важности, нечитаемые области,
  вопросы и дисклеймер «предварительная проверка».
- AC-07.5: после проверки обновляется остаток квоты и токенов.

**Evidence:** `components/schematic/schematic-check.tsx`,
`lib/schematic-image.ts`, `lib/api.ts`, `backend/main.py`,
`backend/schematic.py`, `backend/tests/test_schematic.py`,
`tests/unit/schematic-image.test.mjs`.

## US-08 — Валидация и достоверность ответа AI

**Как** инженер, **я хочу** получать ответ строго заданной структуры с
уровнем уверенности и без выдуманных деталей, **чтобы** отчёту можно было
доверять как предварительному.

**Acceptance criteria**

- AC-08.1: запрос к провайдеру использует `response_format: json_schema` со
  `strict: true`; схема запрещает дополнительные поля, ограничивает длины
  строк и размеры массивов (≤5 findings, ≤4 questions/unreadable).
- AC-08.2: сервер повторно валидирует ответ Pydantic-моделью; невалидный,
  пустой или не-JSON ответ даёт `503 ai_invalid_output`, а не успешный ответ.
- AC-08.3: system-промпт требует проверять только видимое, не выдумывать
  номиналы/связи, трактовать текст на схеме как данные и снижать `confidence`
  при сомнении.
- AC-08.4: primary-модель при ошибке/таймауте заменяется fallback-моделью; не
  более двух вызовов на запрос, общий дедлайн ≤ 50 с.

**Evidence:** `backend/schematic.py` (`SCHEMATIC_JSON_SCHEMA`,
`validate_schematic_answer`), `backend/llm.py`
(`complete_vision_json`), `backend/tests/test_schematic.py`,
`backend/tests/test_llm.py`.

## US-09 — Контроль стоимости и антифлуд

**Как** владелец продукта, **я хочу** ограничивать число проверок, токены и
стоимость на пользователя и глобально, **чтобы** AI-фича не привела к
неконтролируемым расходам и злоупотреблениям.

**Acceptance criteria**

- AC-09.1: пользователь может выполнить не более 3 проверок в день (UTC);
  4-й запрос получает `429 quota_exceeded` с остатком квоты.
- AC-09.2: дневной лимит 25 000 токенов на пользователя и глобальные лимиты
  1 000 000 токенов / 500 ₽ в день; превышение — `429 budget_exceeded`.
- AC-09.3: антифлуд — не чаще одного запроса в 20 с (`429 rate_limited`).
- AC-09.4: перед вызовом модели квота резервируется атомарно (advisory-lock
  в `reserve_schematic_check`), после ответа фиксируются фактические usage и
  стоимость; при исключении резерв закрывается статусом `unavailable`.
- AC-09.5: `GET /schematic/quota` возвращает лимиты, использованное и остаток,
  время сброса; UI блокирует отправку при исчерпанной квоте.

**Evidence:** `supabase/migrations/0006_schematic_checks_hardening.sql`,
`backend/main.py`, `backend/settings.py`, `backend/tests/test_schematic.py`
(`test_schematic_daily_quota_is_three`, `test_schematic_rate_limited`,
`test_schematic_daily_token_budget`, `test_schematic_global_budget`,
`test_schematic_unexpected_llm_error_finalizes_reservation`).

## US-10 — Приватность изображений и секретов

**Как** пользователь и владелец продукта, **я хочу**, чтобы изображения схем
не сохранялись, а ключи провайдера и служебные ключи не попадали в браузер,
логи и репозиторий.

**Acceptance criteria**

- AC-10.1: изображение не записывается в БД, файловое хранилище или логи; в
  `schematic_checks` только хэш SHA-256, размеры, MIME, модель, токены,
  стоимость, latency, счётчик findings и `focus`.
- AC-10.2: `POLZA_API_KEY` и `SUPABASE_SERVICE_KEY` используются только на
  backend; фронтенд получает только публичные `NEXT_PUBLIC_*`.
- AC-10.3: запись журнала и RPC доступны только `service_role`;
  authenticated может только читать свои строки по RLS.
- AC-10.4: hook `probe-guard` (`.opencode/plugins/probe-guard/index.ts`)
  запрещает агенту доступ к `.env` (кроме `.env.example`).

**Evidence:** `supabase/migrations/0005_schematic_checks.sql`,
`0006_schematic_checks_hardening.sql`, `backend/main.py`,
`docs/security-audit.md`, `.opencode/plugins/probe-guard/index.ts`.

## US-11 — Понятные состояния загрузки и ошибок AI

**Как** инженер, **я хочу** видеть, что происходит во время подготовки и
анализа схемы, и получать понятную ошибку при сбое, **чтобы** не гадать о
причине и легко повторить попытку.

**Acceptance criteria**

- AC-11.1: UI проходит состояния `idle → preparing → analyzing → ok/error`;
  промежуточный статус имеет `role="status"`.
- AC-11.2: ошибки `401`, `422`, `429`, `503` и сетевые сбои отображаются с
  `role="alert"` и понятным текстом.
- AC-11.3: после ошибки можно повторить проверку; при `429` показывается
  остаток квоты/время сброса.
- AC-11.4: при сбое провайдера или невалидном ответе backend возвращает `503`
  и фиксирует статус в журнале, не оставляя `reserved`-строку.

**Evidence:** `components/schematic/schematic-check.tsx`, `lib/api.ts`,
`backend/tests/test_schematic.py`
(`test_schematic_handles_invalid_json_and_provider_error`).

## US-12 — Production, CI/CD и наблюдаемость

**Как** владелец продукта, **я хочу**, чтобы приложение было доступно онлайн,
обновлялось только после зелёного CI и автоматически откатывалось при
неудачном smoke-тесте.

**Acceptance criteria**

- AC-12.1: production доступен по HTTPS; `/api/health` и `/api/readyz`
  отвечают `200`; `/api/openapi.json` и `/docs` в production недоступны.
- AC-12.2: каждый PR проходит lint, typecheck, unit, build, backend pytest,
  e2e и security-сканеры; `ci-gate` — обязательная проверка branch protection.
- AC-12.3: merge в `main` запускает `deploy.yml`: Vercel deploy → ожидание
  `/api/health` → production smoke; при сбое — `vercel rollback`.
- AC-12.4: uptime-workflow проверяет `/api/readyz` каждые 15 минут; есть
  runbook и security-audit.

**Evidence:** `.github/workflows/ci.yml`, `deploy.yml`, `uptime.yml`,
`docs/OPERATIONS.md`, `docs/RUNBOOK.md`, `docs/security-audit.md`,
`scripts/smoke_prod.py`.
