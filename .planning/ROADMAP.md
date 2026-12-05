# Roadmap: PROBE

## Overview

Один milestone — production-ready контур. Существующий продукт уже работает;
нужно доказать качество, автоматизировать проверки, заблокировать merge до
зелёного CI, задеплоить и настроить мониторинг.

## Phases

- [ ] **Phase 1: Production Ready** — QA, security, CI/CD, deploy и документация

## Phase Details

### Phase 1: Production Ready
**Goal**: PROBE проходит полный GSD-цикл качества и выходит в production с
зелёным CI, независимым ревью, security-аудитом, e2e и мониторингом.
**Depends on**: Nothing (first phase)
**Requirements**: REVIEW-01..02, SEC-01..04, TEST-01..04, E2E-01..04,
CI-01..05, DEPLOY-01..03, OPS-01, DOCS-01..03
**Success Criteria** (what must be TRUE):
  1. PR прошёл независимое AI-ревью, CI зелёный, merge заблокирован при падении.
  2. `npm run check`, backend pytest и e2e зелёные; coverage-отчёт приложен.
  3. Security-аудит завершён, High/Critical закрыты, отчёт в репозитории.
  4. Прод отвечает на `/api/health` и `/api/readyz`, UptimeRobot настроен.
  5. README содержит прод, скрин CI, аудит, e2e и runbook.
**Plans**: 4 plans

Plans:
- [ ] 01-01: QA — error paths, границы, конкурентность, coverage
- [ ] 01-02: E2E — Playwright-сценарии и браузерный агент
- [ ] 01-03: Security — OWASP, секреты, зависимости, headers, readyz
- [ ] 01-04: CI/CD и production — GitHub Actions, branch protection, deploy, мониторинг, README

## Progress

**Execution Order:**
Phase 1 plans execute in order: 01-01 → 01-02 → 01-03 → 01-04.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Production Ready | 4/4 | Verification (human_needed) | - |
