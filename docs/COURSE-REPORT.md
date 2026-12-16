# Отчёт по этапам и сдаче

> **Исторический отчёт (2026-12-06).** На 2026-12-16 `/library`, справочник,
> карты регистров и `/library/assist` удалены из фронтенда и заменены
> AI-проверкой схем `/schematic`; счётчики — 124 frontend unit и 222 backend.
> Актуальное состояние — README.md и PLAN.md (этап 18).

Сводный документ по выполненным этапам. Подробные исходные отчёты:
[SUBMISSION-REPORT.md](SUBMISSION-REPORT.md) (Production Ready),
[IDEA-production-ready.md](IDEA-production-ready.md), `../.planning/`.

## Ресурсы

| Ресурс | Ссылка |
|---|---|
| Production | <https://engineering-toolbox-livid.vercel.app> |
| GitHub (основной) | <https://github.com/ZolotovTU/engineering-toolbox> |
| GitLab (зеркало) | <https://gitlab.com/ztu-group924042/engineering-toolbox> |
| Верификация PROBE-01 | [01-VERIFICATION.md](../.planning/phases/PROBE-01-production-ready/01-VERIFICATION.md) |
| Security-аудит | [security-audit.md](security-audit.md) |
| E2E-отчёт | [e2e-report.md](e2e-report.md) |
| Runbook | [RUNBOOK.md](RUNBOOK.md) |

## Production Ready (2026-12-06)

| Требование | Статус | Доказательство |
|---|---|---|
| Review-агент: минимум 1 PR прошёл независимое AI-ревью | ✅ | [PR #1](https://github.com/ZolotovTU/engineering-toolbox/pull/1), [PR #20](https://github.com/ZolotovTU/engineering-toolbox/pull/20); история — [reviews/REVIEW-01.md](reviews/REVIEW-01.md) |
| Security-аудит: OWASP + зависимости | ✅ | [security-audit.md](security-audit.md): gitleaks, pip-audit (OSV), npm audit, semgrep — 0 находок |
| Тест-сьют: error paths и границы | ✅ | на 2026-12-06 — 184 backend + 47 unit; текущее состояние — 200 backend (11 integration deselected) + 118 unit (SMD-декодер) |
| E2E: 2–3 сценария | ✅ | G1 tools/share-link + G2 feedback в PR CI; G3 library — live-прогон; [e2e-report.md](e2e-report.md) |
| CI/CD: тесты на каждый PR, merge заблокирован | ✅ | `.github/workflows/ci.yml`, `ci-gate`; branch protection на `main` |
| Деплой + health check + мониторинг | ✅ | `/api/health`, `/api/readyz`; `deploy.yml` + smoke + rollback; `uptime.yml` каждые 15 минут |
| README: прод, скриншоты, отчётность | ✅ | README + docs; скриншоты в `docs/screenshots/` |

GSD-цикл первого milestone: Verify — 200 backend, 118 unit, 3 e2e-сценария,
security-сканеры, production smoke 21/21; Ship — серия PR, финальная
верификация [01-VERIFICATION.md](../.planning/phases/PROBE-01-production-ready/01-VERIFICATION.md)
(passed, 7/7).

## Backend-этап

| Требование | Что сдаётся |
|---|---|
| Схема данных | `architecture.md`: 8 таблиц, связи, RLS, сценарий публикации |
| БД и доступ агента | Supabase Cloud, миграции `0001–0004`; read-only MCP-сервер `supabase` в `opencode.json` |
| Auth, RLS, негативные тесты | Supabase Auth; `backend/tests/test_access_rls.py` — 8/8 на живом проекте; `scripts/check_supabase.py` |
| API по спеке через TDD | `docs/api.md` → FastAPI; 200 контрактных тестов, Swagger `/docs` |
| Фронт на живых данных | `/login`, `/library`, `/library/[mapId]`, `/library/assist` |
| AI-фича | ответы по документации и справочнику с цитатами, лимит 20/час, evals 10/10 |

## Ручные проверки

- `npm run lint`, `npm run typecheck`, `npm run build`.
- `/`, `/tools`, `/feedback`, `/library`, `/library/[mapId]`, `/library/assist`
  в light и dark; 375 / 768 / 1024 / 1440 px.
- `prefers-reduced-motion`: контент виден сразу, 3D заменено PNG.
- Share-link открывается в чистой вкладке; форма доходит до «спасибо».
- Публичная ссылка проверяется в инкогнито и с телефона.
- `python scripts/smoke_prod.py --production` — 21/21.

## Ограничения и принятые риски

- G3 (библиотека) требует живого Supabase-пользователя: live-прогон, не входит
  в PR CI.
- UptimeRobot не создан; мониторинг закрыт GitHub `Uptime` каждые 15 минут.
- Branch protection не требует второго approval: solo-аккаунт не может
  одобрить свой PR; жёсткий гейт — `ci-gate` + CODEOWNERS.
- CSP использует `'unsafe-inline'` для Next.js bootstrap; nonce-CSP — backlog.
- `tests-guard` — эвристика; усилен trusted-guard прав ревьюеров и CODEOWNERS.
- SMD-маркировка SOT-23/предохранителей не декодируется алгоритмом: нужен
  курируемый справочник с источниками (см. [research/PROBLEM-RESEARCH.md](research/PROBLEM-RESEARCH.md)).

## История изменений документации

- 2026-12-15: README очищен до продуктового описания; процесс, тесты, деплой и
  отчётность вынесены в `docs/DEVELOPMENT.md`, `docs/OPERATIONS.md`,
  `docs/PROCESS.md`, `docs/COURSE-REPORT.md`, `docs/research/PROBLEM-RESEARCH.md`.
