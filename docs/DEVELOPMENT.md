# Разработка, тесты и CI

## Локальные проверки

Все команды выполняются из корня `engineering-toolbox/`, если не указано иное.

```bash
npm run dev          # http://localhost:3000
npm run check        # lint + typecheck + unit + build — локальный гейт
npm run lint
npm run typecheck
npm run test:unit    # node:test: расчёты, CRC, Modbus, protobuf, hex, SI, ОУ
npm run test:unit:coverage
npm run test:ui      # Playwright: вкладки, форма, a11y (нужен dev-сервер)
```

Порог покрытия unit-тестов: 90 % строк / 80 % ветвей для `lib/**` (кроме
`lib/api.ts` и `lib/supabase.ts`).

Backend:

```bash
cd backend
python -m pytest -q                         # контрактные тесты, без сети
python -m pytest -m integration tests/test_access_rls.py -q   # 8 RLS, живой Supabase
python scripts/check_supabase.py            # схема и права anon
python scripts/smoke_api.py                 # сквозной сценарий на живом PostgREST
```

Актуальные счётчики на 2026-12-15: **200** backend-тестов собрано (11
integration deselected), **118** frontend unit-тестов (включая SMD-декодер).
Порог покрытия backend —
не ниже 80 % (`--cov-fail-under=80`). RLS-тесты проверяют, что пользователь B
не видит и не может менять private-карту A, не может вставлять регистры в чужой
черновик, а обычный пользователь не может писать в `catalog_items`.

E2E:

```bash
python -m pytest tests/e2e -q               # G1/G2 (нужен dev-сервер)
python scripts/run_live_e2e.py              # G3 (backend + Supabase)
```

Подробности — `tests/README.md`, [docs/e2e-report.md](e2e-report.md).

## CI (GitHub Actions)

`ci.yml` запускается на каждый PR и на push в `main`:

| Job | Что проверяет |
|---|---|
| `node` | `lint`, `typecheck`, unit + coverage, `build` |
| `python` | `ruff check`, `ruff format --check`, pytest + coverage |
| `e2e` | production build Next.js + офлайн-сценарии (G1/G2) |
| `security` | gitleaks, pip-audit, npm audit, semgrep, guard прав ревьюеров |
| `tests-guard` | защита от удаления/ослабления тестов |
| `ci-gate` | сводная обязательная проверка для branch protection |

`review.yml` запускает независимое AI-ревью PR: QA (Claude Haiku 5.5) и code
review (GLM-5.3 Flash), read-only, по `pr.diff`/`stat.txt` в изолированном
`/tmp/review`. Ревьюеры не загружают конфиг из PR-ветки; комментарий остаётся
в PR. Подробности и история находок — [docs/reviews/REVIEW-01.md](reviews/REVIEW-01.md).
Гард `scripts/check_reviewer_permissions.py` проверяет deny-first права
ревьюеров в CI.

Branch protection на `main`: обязательный `ci-gate`, strict, `enforce_admins`,
без force-push и удаления ветки. Красный CI блокирует merge; production-деплой
запускается только после зелёного CI на `main`.

## Security

[security-audit.md](security-audit.md): OWASP Top 10, gitleaks, pip-audit,
npm audit, semgrep — 0 находок на момент аудита; принятые риски описаны там же.
Секреты хранятся только в GitHub Secrets и локальных `.env` (в git не входят).

## Ручные проверки перед релизом

- `/`, `/tools`, `/feedback`, `/library`, `/library/[mapId]`, `/library/assist`
  в light и dark; 375 / 768 / 1024 / 1440 px.
- `prefers-reduced-motion`: контент виден сразу, 3D заменено PNG.
- Share-link открывается в чистой вкладке; форма доходит до «спасибо».
- Публичная ссылка проверяется в инкогнито и с телефона.
- `python scripts/smoke_prod.py --production` — 21 проверка прода.
