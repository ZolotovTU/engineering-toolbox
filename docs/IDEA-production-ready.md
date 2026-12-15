# IDEA: PROBE — Production Ready

> **Исторический документ (2026-12-05).** Описанная здесь библиотека
> справочника и карт с 2026-12-16 заменена AI-проверкой схем `/schematic`.

## Что уже есть

PROBE — веб-инструмент для embedded-разработчиков и электронщиков:
protobuf wire decoder, CRC/контрольные суммы, Modbus RTU, электронные
калькуляторы, лендинг, форма обратной связи, библиотека справочника и карт
регистров на Supabase, AI-ответы по документации.

Стек: Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, shadcn/ui,
FastAPI + Supabase (Auth, RLS, PostgREST, pgvector), Vercel.

Production: <https://engineering-toolbox-livid.vercel.app>.
GitLab: <https://gitlab.com/ztu-group924042/engineering-toolbox>.

Текущая база качества:

- backend: 184 контрактных тестов, 8 интеграционных RLS-тестов;
- frontend: unit-проверки (`node:test`), Playwright-скрипты для UI и production-smoke;
- `npm run lint`, `npm run typecheck`, `npm run build` — зелёные;
- RLS и security hardening Supabase (миграции 0001–0004) уже сделаны;
- CI/CD, branch protection, внешний мониторинг и AI-ревью PR отсутствуют.

## Цель

Довести существующий проект до production-ready контура и закрыть ДЗ курса:

1. независимый AI-ревьюер и минимум один PR, прошедший ревью;
2. security-аудит: OWASP-проверка, секреты, `npm audit`, `pip-audit`, SAST;
3. тест-сьют с error paths, границами и конкурентностью;
4. e2e-контур: 2–3 ключевых пользовательских сценария, включая браузерного агента;
5. CI/CD на GitHub Actions: тесты на каждый PR, merge заблокирован при падении;
6. деплой на Vercel, health check, uptime-мониторинг, runbook;
7. README с прод-ссылкой, скрином зелёного пайплайна и результатами аудита.

## Границы

Входит:

- GitHub-репозиторий `ZolotovTU/engineering-toolbox` (public), GitLab — зеркало;
- GitHub Actions: lint, unit, build, e2e, security, review, deploy, uptime;
- branch protection с обязательным `ci-gate`;
- Vercel CLI deploy из GitHub Actions + post-deploy smoke + rollback;
- `/api/readyz`, структурированные логи, security headers;
- тесты error paths и границ для backend и `lib/*`;
- Playwright e2e: инструменты, форма обратной связи, библиотека;
- security-аудит и исправление High/Critical;
- README, `docs/RUNBOOK.md`, `docs/security-audit.md`, `docs/e2e-report.md`.

Не входит:

- новые продуктовые фичи и редизайн;
- переезд на TimeWeb/VPS (только документация и, опционально, Dockerfile);
- замена Supabase Auth/RLS;
- платные сервисы мониторинга (UptimeRobot free).

## Ограничения

- GitHub public + GitHub Free: branch protection доступен.
- GitLab остаётся remote `gitlab`; `origin` — GitHub (нужно для `gsd-ship`/`gh`).
- Секреты только в GitHub Secrets; в репозитории и логах их нет.
- Windows, пути с кириллицей и пробелами; команды — из `engineering-toolbox/`.
- Vercel Hobby: некоммерческое использование, `maxDuration` 60 с.
- Supabase Free: leaked password protection недоступен, это принятый риск.

## Критерии приёмки

- [x] PR создан, AI-ревью оставило комментарий, CI зелёный.
- [x] Branch protection требует `ci-gate`; красный CI блокирует merge.
- [x] `npm run check` и `pytest` зелёные; coverage-отчёт приложен.
- [x] E2E: 3 сценария зелёные, скриншоты и отчёт.
- [x] Security: gitleaks/pip-audit/npm audit/semgrep, High/Critical закрыты.
- [x] Прод отвечает на `/api/health` и `/api/readyz`; мониторинг — GitHub `Uptime`.
- [x] README: прод, бейдж CI, скрин пайплайна, аудит, e2e, runbook.

## Тестовые данные

- Отдельный Supabase-пользователь для live e2e: `E2E_USER_EMAIL`,
  `E2E_USER_PASSWORD` в GitHub Secrets.
- Данные live e2e создаются с уникальным префиксом и чистятся вручную через
  Supabase MCP после прогона (published-версии иммутабельны by design).
