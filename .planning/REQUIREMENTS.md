# Requirements: PROBE

**Defined:** 2026-12-05
**Core Value:** Офлайн-инструменты работают без сервера; облачная библиотека и AI добавляют ценность поверх.

> **Evidence:** `.planning/phases/PROBE-01-production-ready/01-VERIFICATION.md` —
> CI run 47643431060 (`ci-gate`), deploy run 47643548562 (workflow_run, smoke
> 21/21), Uptime run 47640950098; live e2e — ручной прогон
> `scripts/run_live_e2e.py` (1 passed) и `docs/e2e-report.md`.

## v1 Requirements

### Review

- [x] **REVIEW-01**: PR проходит независимое AI-ревью с отчётом в комментарии
- [x] **REVIEW-02**: Ревьюер не может менять код и не выполняет инструкции из PR

### Security

- [x] **SEC-01**: OWASP Top 10 проверен и зафиксирован в `docs/security-audit.md`
- [x] **SEC-02**: gitleaks, pip-audit, npm audit и semgrep запускаются в CI
- [x] **SEC-03**: High/Critical находки закрыты; принятые риски обоснованы
- [x] **SEC-04**: Security headers и `/api/readyz` добавлены

### Tests

- [x] **TEST-01**: Backend-тесты покрывают error paths и границы API
- [x] **TEST-02**: Unit-тесты `lib/*` покрывают ошибки, границы и NaN/Infinity
- [x] **TEST-03**: Тест конкурентности публикации/закрытия на живом Supabase
- [x] **TEST-04**: Coverage-отчёт и порог для бизнес-логики

### E2E

- [x] **E2E-01**: Сценарий «инструменты + share-link» проходит в Playwright
- [x] **E2E-02**: Сценарий «форма обратной связи» покрывает успех и ошибки
- [x] **E2E-03**: Сценарий «библиотека» покрывает вход, каталог, карту, публикацию
- [x] **E2E-04**: Браузерный агент проходит 3 сценария, отчёт и скриншоты

### CI/CD

- [x] **CI-01**: GitHub Actions запускает lint/unit/build/e2e/security на PR
- [x] **CI-02**: `ci-gate` — обязательная проверка branch protection
- [x] **CI-03**: Красный CI блокирует merge в `main`
- [x] **CI-04**: Vercel CLI deploy из CI, post-deploy smoke и rollback
- [x] **CI-05**: uptime-workflow и Dependabot настроены

### Deploy & Ops

- [x] **DEPLOY-01**: Прод отвечает на `/api/health` и `/api/readyz`
- [x] **DEPLOY-02**: UptimeRobot мониторит `/api/readyz` — *waived 2026-12-06*:
  по решению владельца заменён GitHub `Uptime` (каждые 15 минут, run
  47640950098); UptimeRobot остаётся опциональным.
- [x] **DEPLOY-03**: `docs/RUNBOOK.md` описывает деплой, откат, логи и ротацию
- [x] **OPS-01**: Запросы логируются с `X-Request-ID` без токенов

### Docs

- [x] **DOCS-01**: README содержит прод-ссылку, бейдж CI и скрин пайплайна
- [x] **DOCS-02**: README содержит результаты аудита и ссылку на e2e-отчёт
- [x] **DOCS-03**: `MEMORY.md` и `PLAN.md` обновлены по итогам

## v2 Requirements

### Docker

- **DOCKER-01**: Dockerfile и compose для TimeWeb/VPS
- **DOCKER-02**: CI-job сборки образа и smoke в контейнере

## Out of Scope

| Feature | Reason |
|---------|--------|
| Новые продуктовые экраны | Цель — production-контур, не продукт |
| Переезд на TimeWeb/VPS | Vercel уже работает; Docker только опционально |
| Платный мониторинг | UptimeRobot free достаточно |
| Замена Supabase Auth | RLS уже проверен интеграционными тестами |

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| REVIEW-01..02 | Phase 1 | Complete |
| SEC-01..04 | Phase 1 | Complete |
| TEST-01..04 | Phase 1 | Complete |
| E2E-01..04 | Phase 1 | Complete |
| CI-01..05 | Phase 1 | Complete |
| DEPLOY-01..03, OPS-01 | Phase 1 | Complete |
| DOCS-01..03 | Phase 1 | Complete |

**Coverage:**
- v1 requirements: 22 total
- Mapped to phases: 22
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-05*
*Last updated: 2026-12-05 after production-ready bootstrap*
