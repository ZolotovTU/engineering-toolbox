# PROBE — отчёт по ДЗ «Production Ready»

> **Исторический отчёт (2026-12-06).** На 2026-12-16 облачная библиотека
> заменена AI-проверкой схем `/schematic`; счётчики — 124 frontend unit и
> 222 backend. Актуальное состояние — README.md и PLAN.md (этап 18).

**Проект:** PROBE — офлайн-инструменты для embedded-разработчиков (protobuf,
CRC, Modbus RTU, калькуляторы) + облачная библиотека и AI-ответы по
документации.
**Дата:** 2026-12-06
**Автор:** ZolotovTU

## Ссылки

| Ресурс | Ссылка |
|---|---|
| Production | <https://engineering-toolbox-livid.vercel.app> |
| GitHub (основной, CI/PR) | <https://github.com/ZolotovTU/engineering-toolbox> |
| GitLab (зеркало) | <https://gitlab.com/ztu-group924042/engineering-toolbox> |
| Финальный commit | [`6879f1f`](https://github.com/ZolotovTU/engineering-toolbox/commit/6879f1fed27c18f6ad660566f527a14bcde33e9b) |
| README с доказательствами | [README.md](../README.md) |
| Верификация GSD | [01-VERIFICATION.md](../.planning/phases/PROBE-01-production-ready/01-VERIFICATION.md) |
| Security-аудит | [docs/security-audit.md](security-audit.md) |
| E2E-отчёт | [docs/e2e-report.md](e2e-report.md) |
| Runbook | [docs/RUNBOOK.md](RUNBOOK.md) |

## Соответствие критериям ДЗ

| Требование | Статус | Доказательство |
|---|---|---|
| Review-агент: минимум 1 PR прошёл независимое AI-ревью | ✅ | [PR #1](https://github.com/ZolotovTU/engineering-toolbox/pull/1), [PR #20](https://github.com/ZolotovTU/engineering-toolbox/pull/20): комментарии Claude Haiku 5.5 (QA) и GLM-5.3 Flash (code review); история — [docs/reviews/REVIEW-01.md](reviews/REVIEW-01.md) |
| Security-аудит: OWASP + аудит зависимостей | ✅ | [docs/security-audit.md](security-audit.md): OWASP Top 10, gitleaks, pip-audit (OSV), npm audit, semgrep — 0 находок. CI-job `security` в [run 47651711482](https://github.com/ZolotovTU/engineering-toolbox/actions/runs/47651711482) |
| Тест-сьют: error paths и границы | ✅ | **184 backend** (401/403/404/409/422/429/503, границы, readyz, сетевые ошибки, guard) + **47 unit**; покрытие 96.14% lines / 87.46% branches |
| E2E: 2–3 пользовательских сценария | ✅ | G1 tools/share-link + G2 feedback с error-path в PR CI (2 passed, 1 deselected); G3 library — live-прогон (1 passed); [docs/e2e-report.md](e2e-report.md), скриншоты `docs/screenshots/e2e-*.png` |
| CI/CD: тесты на каждый PR, merge заблокирован | ✅ | [.github/workflows/ci.yml](../.github/workflows/ci.yml), `ci-gate`; branch protection: required `ci-gate`, strict, `enforce_admins`, без force-push/удаления. Красный `ci-gate` блокировал [PR #18](https://github.com/ZolotovTU/engineering-toolbox/pull/18) до исправления |
| Деплой + health check + мониторинг | ✅ | Прод отвечает `/api/health` и `/api/readyz` (200); автодеплой [run 47651829281](https://github.com/ZolotovTU/engineering-toolbox/actions/runs/47651829281); `Uptime` каждые 15 минут, последний плановый зелёный [run 47640950098](https://github.com/ZolotovTU/engineering-toolbox/actions/runs/47640950098) |
| README: прод, скрин зелёного пайплайна, аудит | ✅ | [README.md](../README.md): прод-ссылка, `docs/screenshots/ci-green.png`, `docs/screenshots/checks.png`, ссылки на аудит и e2e |

## GSD-цикл

- **Verify:** 184 backend, 47 unit с порогами покрытия, 3 e2e-сценария,
  security-сканеры, production smoke **21/21**.
- **Ship:** серия PR (#1 → #21), merge только после зелёного `ci-gate`;
  финальная верификация — [01-VERIFICATION.md](../.planning/phases/PROBE-01-production-ready/01-VERIFICATION.md)
  со статусом **passed (7/7)**.
- **Артефакты:** `.planning/PROJECT.md`, `REQUIREMENTS.md`, `ROADMAP.md`,
  `STATE.md`, планы `01-01…01-04`, UAT и summaries.

## CI/CD и защита `main`

- GitHub Actions на каждый PR: `node`, `python`, `e2e`, `security`,
  `tests-guard`, `ci-gate`; отдельный `AI Review`.
- `ci-gate` — единственный обязательный чек branch protection; при красном
  CI merge невозможен.
- Автодеплой: `.github/workflows/deploy.yml` запускается по `workflow_run`
  после успешного CI на `main`, собирает Vercel-функцию (`uv`), деплоит,
  ждёт `/api/health`, гоняет `smoke_prod.py --production`, при сбое —
  `vercel rollback`.
- GitLab — зеркало; Git-автодеплой в Vercel отключён, единственный путь в
  прод — GitHub Actions.

## Production

- Прод: <https://engineering-toolbox-livid.vercel.app>
- `GET /api/health` → `200 {"status":"ok"}`
- `GET /api/readyz` → `200 {"status":"ok","checks":{"supabase":"ok","postgrest":"ok"}}`
  (валидирует publishable-ключ через `/auth/v1/settings`)
- `GET /api/me` без токена → `401`; `/api/openapi.json` в production → `404`
- Smoke: **21/21** (страницы, security-заголовки, health, readyz, 401, 404)

## Скриншоты

- `docs/screenshots/ci-green.png` — зелёный прогон CI.
- `docs/screenshots/checks.png` — 7/7 зелёных проверок PR.
- `docs/screenshots/e2e-tools.png`, `e2e-feedback.png`, `e2e-library*.png` —
  e2e-сценарии.
- `docs/screenshots/landing.png`, `tools.png`, `schematic.png`,
  `feedback.png`, `login.png` — актуальный продукт (обновлены 2026-12-16).
- `docs/screenshots/register-map.png`, `assist.png`, `catalog-editor.png` —
  исторические скриншоты удалённой библиотеки `/library`.

## Ограничения и принятые риски

- G3 (библиотека) требует живого Supabase-пользователя: ручной live-прогон,
  не входит в PR CI; зафиксировано в отчёте.
- UptimeRobot не создан; мониторинг закрыт GitHub `Uptime` каждые 15 минут.
- Branch protection не требует второго approval: solo-аккаунт не может
  одобрить свой PR; жёсткий гейт — `ci-gate` + CODEOWNERS.
- CSP использует `'unsafe-inline'` для Next.js bootstrap; nonce-CSP — backlog.
- `tests-guard` — эвристика: блокирует чистое удаление проверок, но не
  отличает эквивалентную переписку assert; усилен trusted-guard’ом прав
  ревьюера и CODEOWNERS.

## Как воспроизвести проверки

```bash
# backend
cd backend && python -m pytest -q
python -m pytest -m integration -q          # живой Supabase, локально

# frontend
npm run check                                # lint + types + unit + build

# production
python scripts/smoke_prod.py --production
```
