# Security audit — PROBE

**Date:** 2026-12-05; обновлено 2026-12-16 (добавлен раздел по AI-проверке схем)
**Scope:** Next.js frontend, FastAPI backend, Supabase schema/RLS, CI и deploy;
AI-проверка схем `/schematic` (backend, миграции `0005–0006`, UI, hook
`probe-guard`).
**Method:** manual review against OWASP Top 10, secret scan, dependency audit,
SAST и targeted contract tests. Полный ручной прогон сканеров ниже выполнен
2026-12-05; изменения 2026-12-15/16 проверяются CI-job `security` на каждом
PR (последние прогоны PR #32 и `main` — зелёные).

## Tool results (2026-12-05)

| Tool | Version | Scope | Result |
|---|---|---|---|
| gitleaks | 8.30.1 | full git history (`git --log-opts=--all`) | **no leaks found** (61 commits) |
| pip-audit | 2.10.1 | `requirements.txt` + `backend/requirements.txt` (OSV) | **no known vulnerabilities** |
| npm audit | npm 11 | all packages, including dev (local run) | **0 vulnerabilities** after fixes |
| semgrep | 1.188.0 | `p/owasp-top-ten`, `p/python`, `p/typescript`, `p/github-actions` | **0 findings** (262 rules, 162 files) |
| pytest | 9.1.1 | backend contract + blind spots | **184 passed**, 11 integration deselected; 1 live concurrency test |
| node --test | 24.20 | `lib/*` unit suite | **47 passed**, 96% line / 88% branch coverage |

Commands:

```bash
gitleaks git --log-opts=--all --redact
python -m pip_audit -r requirements.txt
npm audit
semgrep scan --config p/owasp-top-ten --config p/python --config p/typescript --config p/github-actions --error
cd backend && python -m pytest -q
npm run test:unit:coverage
```

## OWASP Top 10 review

| ID | Category | Check | Status |
|---|---|---|---|
| A01 | Broken Access Control | Supabase RLS on all 8 tables; owner checks in storage/RPC; 8 live negative tests; unit tests cover 401/403/404/409 | Mitigated |
| A02 | Cryptographic Failures | HTTPS + HSTS (Vercel and `Strict-Transport-Security` in Next headers); tokens only in `Authorization`; no passwords stored by PROBE; no secrets in repo | Mitigated; leaked-password protection is a Supabase Pro feature (accepted) |
| A03 | Injection | Pydantic `extra=forbid` + length/range bounds; PostgREST search token sanitization; React escaping; no `dangerouslySetInnerHTML`, `innerHTML` or SQL string concat | Mitigated |
| A04 | Insecure Design | AI limit 20/hour, feedback honeypot + Web3Forms domain restriction, publish invariants (immutable published version, overlap/range checks) | Mitigated |
| A05 | Security Misconfiguration | CSP, HSTS (production), `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, COOP; `/docs` and `/openapi.json` disabled in production; CORS allowlist; debug off | Mitigated |
| A06 | Vulnerable Components | `pip-audit` 0, `npm audit` 0, Dependabot weekly, lockfile, `npm ci` in CI | Mitigated |
| A07 | Identification/Auth | Supabase Auth; malformed/empty bearer rejected; unknown token → 401; auth network failure → 503; no tokens in logs | Mitigated |
| A08 | Software/Data Integrity | `npm ci`, pinned GitHub Actions by SHA, pinned Vercel/OpenCode CLI, no `pull_request_target`, trusted reviewer workspace, tests-guard + CODEOWNERS | Mitigated |
| A09 | Logging/Monitoring | `X-Request-ID`, JSON request logs without query/body, `/health`, `/readyz`, uptime workflow + UptimeRobot | Mitigated |
| A10 | SSRF | LLM base URL is fixed by config, not user input; no server-side fetch of user URLs; catalog `source_url` limited to http(s) | Mitigated |

## AI-проверка схем `/schematic` (обновление 2026-12-16)

**Scope:** `POST /schematic-check`, `GET /schematic/quota`, `backend/schematic.py`,
`backend/llm.py`, `backend/main.py`, миграции `0005`/`0006`, UI
`components/schematic/schematic-check.tsx`, `lib/schematic-image.ts`,
`.opencode/plugins/probe-guard/index.ts`.

| Область | Угроза | Мера | Доказательство |
|---|---|---|---|
| Доступ | Чужой пользователь читает журнал/квоту или вызывает AI без входа | `get_current_user` (Bearer JWT) на обоих маршрутах; RLS `schematic_checks_select_own`; запись только `service_role` | `0005`, `0006`, `test_schematic_requires_auth`, `test_schematic_quota_endpoint` |
| Квоты и расход | Гонка TOCTOU на квоту, rate-limit или бюджет | Атомарные RPC `reserve_schematic_check` / `finalize_schematic_check` с `pg_advisory_xact_lock` на пользователя и глобально; резерв worst-case до вызова, фиксация факта после; лимиты 3/день, 25k токенов/день, 20 с, глобально 1 млн токенов и 500 ₽/день | `0006`, `test_schematic_daily_quota_is_three`, `test_schematic_rate_limited`, `test_schematic_daily_token_budget`, `test_schematic_global_budget` |
| Вход | Битый base64, подмена MIME/magic bytes, огромные изображения, лишние поля | Pydantic `extra=forbid`, `image_base64` ≤ 4.6 млн символов (≤ 3 МБ бинарно), `focus` ≤ 500; проверка сигнатур PNG/JPEG/WebP, размеров (≤ 4096 px, ≤ 12 Мп) и совпадения MIME | `schematic.py` (`validate_image`, `parse_image_info`), `test_schematic_rejects_*`, `test_schematic_accepts_jpeg_and_webp_dimensions` |
| Prompt injection | Текст/надписи на схеме как инструкции модели | System-промпт трактует текст на изображении как данные и требует отметить подозрительные инструкции; модель не имеет инструментов; ответ валидируется схемой | `SCHEMATIC_SYSTEM`, `validate_schematic_answer` |
| Выход модели | Невалидный/пустой/не-JSON ответ или лишние поля | `response_format: json_schema` со `strict: true`; повторная валидация Pydantic (`extra=forbid`, длины, ≤ 5 findings); невалидный ответ → `503 ai_invalid_output` | `llm.py` (`complete_vision_json`), `test_schematic_validates_model_answer`, `test_schematic_handles_invalid_json_and_provider_error` |
| Секреты и приватность | Утечка `POLZA_API_KEY`, `SUPABASE_SERVICE_KEY`, изображения или base64 в БД/логи | Ключи только в env backend; в журнале только SHA-256, размеры, MIME, модель, токены, стоимость, latency, `findings_count`, `focus`; изображение не сохраняется; запросы логируются без тел | `main.py` (`finish_log`, middleware), `0005`, `0006`, `docs/OPERATIONS.md` |
| Отказоустойчивость | Зависший провайдер или исключение оставляет `reserved`-строку и съедает квоту | ≤ 2 вызовов (primary + fallback), общий дедлайн ≤ 50 с, таймаут попытки 35 с; неожиданное исключение → финализация `unavailable` → `503 ai_unavailable` | `llm.py`, `main.py`, `test_schematic_unexpected_llm_error_finalizes_reservation` |
| Контекст агентов | Агент читает `.env` и выводит секреты в контекст | Hook `.opencode/plugins/probe-guard/index.ts` (`permission.evaluate`) запрещает доступ к `.env*` кроме `.env.example`; права агентов deny-first и гард в CI | `probe-guard/index.ts`, `scripts/check_reviewer_permissions.py` |
| CI | Регрессия безопасности не проходит гейт | Job `security`: gitleaks, pip-audit, npm audit --omit=dev, semgrep, trusted-guard прав ревьюеров | `.github/workflows/ci.yml` |

**Остаточные риски / следующие шаги:**

- Golden-set evals для качества и ложных срабатываний AI-проверки ещё не
  собраны (`docs/schematic-check/PLAN.md`).
- Legacy backend-эндпоинты и таблицы библиотеки остаются до отдельной
  миграции; их контракт и RLS покрыты прежними тестами.
- Prompt injection полностью не устраняется на уровне LLM: ответ модели
  считается предварительным, проходит серверную валидацию и не вызывает
  инструменты.

## Findings and fixes

### Fixed

1. **Critical — `cross-spawn` command injection (Windows).**
   `shadcn` was a runtime dependency and pulled `cross-spawn` into the
   production dependency tree. Moved `shadcn` to `devDependencies`, ran
   `npm audit fix`; `npm audit --omit=dev` and full `npm audit` now report
   **0 vulnerabilities**.
2. **Catalog `source_url` accepted any scheme.**
   Added a validator: only `http://` and `https://`; PATCH uses the same
   validator. Covered by `test_catalog_rejects_non_http_source_url` and
   `test_catalog_patch_rejects_non_http_source_url`.
3. **Catalog `data` had no size limit.**
   Added an 8 KiB JSON limit per the API contract; covered by
   `test_catalog_rejects_oversized_data`.
4. **No production security headers.**
   Added CSP and standard headers in `next.config.ts`.
5. **No readiness endpoint or request correlation.**
   Added `/readyz` with a 2 s Supabase check and `X-Request-ID` JSON logging.
6. **FastAPI docs exposed in production.**
   `/docs`, `/redoc` and `/openapi.json` are disabled when
   `VERCEL_ENV=production` or `ENV=production`.

### Accepted risks

| Risk | Rationale |
|---|---|
| CSP allows `'unsafe-inline'` for scripts/styles | Next.js App Router needs inline bootstrap/style tags; a nonce-based CSP requires dynamic rendering and a proxy. Tracked as a follow-up. |
| `'unsafe-eval'` in development only | Turbopack/dev tooling needs it; production CSP omits it. |
| Supabase leaked-password protection unavailable | Supabase Free plan feature; password policy can still be tightened in Auth settings. |
| Web3Forms access key is public | Service design: key is public, domain restriction is configured in the Web3Forms dashboard. |
| Vercel Hobby is non-commercial | Course/demo use; production commercial use needs a paid plan. |
| Python requirements are not hash-pinned | Versions are resolved by pip; `pip-audit` runs in CI. Add `pip-compile --generate-hashes` for a hardened release. |
| `workflow_run` deploy checks out `head_sha` | Semgrep flags any `workflow_run` checkout as untrusted. Here the trigger is limited to `branches: [main]`, so the SHA is always a commit pushed to `main`, and the deploy job verifies `head_branch == 'main'`. The rule is suppressed with a comment at the checkout step. |

### Residual risks / next steps

- Add a nonce-based CSP (Next 16 Proxy + dynamic rendering) and remove
  `'unsafe-inline'`.
- Add `pip-compile --generate-hashes` and `npm ci --ignore-scripts` where
  compatible.
- Add an external WAF/DDoS layer if traffic grows beyond Vercel's defaults.
- Run `pip-audit` and `npm audit` on a schedule, not only on PRs (Dependabot
  covers updates).

## Verification

- Secret scan: 61 commits, 1.28 MB, no leaks.
- Semgrep: 262 rules (including GitHub Actions), 0 findings.
- Dependency audit: 0 known vulnerabilities.
- Contract tests: 225 passed, 11 integration deselected (прогон 2026-12-16);
  frontend unit: 124 passed. RLS integration suite: 8 tests (live project);
  concurrency publish test: 1 passed (live project).
- Blind spots: boundaries for addresses, lengths, paging, bit fields, catalog
  payloads, schematic image validation, quotas and auth headers.

### CI scope vs local scope

CI runs `npm audit --omit=dev` and `pip-audit` on the root and backend
requirements (OSV). The full-tree `npm audit` and the dev requirements were
audited locally (see the table above); CI keeps the production tree because
dev-dependency advisories change weekly and would make the gate noisy. RLS and
concurrency (`-m integration`) need the live Supabase project, so they are run
manually or from a scheduled job, not on every pull request.

`tests-guard` is arithmetic: it blocks a net removal of `assert`/`def test_`
lines, but a 1:1 rewrite into a weaker assertion still passes with a warning.
Sensitive tests are additionally covered by CODEOWNERS and human review; the
guard is a heuristic, not a proof.
