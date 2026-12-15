# PROBE

## What This Is

PROBE — локальный веб-инструмент для embedded-разработчиков и электронщиков:
protobuf wire decoder, CRC/контрольные суммы, разбор и сборка кадров Modbus RTU,
электронные калькуляторы. Плюс лендинг, форма обратной связи и AI-проверка
электрических схем `/schematic` на Supabase + vision-модели. Историческая
библиотека (`/library`) удалена из UI 2026-12-16.

## Core Value

Офлайн-инструменты должны работать без сервера и без регистрации; AI-проверка
схем после входа добавляет ценность поверх этого, не ломая базовый сценарий.

## Requirements

### Validated

- ✓ Расчёты CRC, Modbus RTU, калькуляторы и protobuf-декодер — MVP
- ✓ Share-link и persist вкладок — MVP
- ✓ Лендинг, форма обратной связи, PWA — MVP
- ✓ Supabase Auth/RLS, справочник, карты регистров, публикация и экспорт `.h`
- ✓ AI-ответы по документации и справочнику с цитатами и лимитом 20/час
- ✓ Vercel production + `/api/health`

### Fulfilled

- [x] **REVIEW-01**: Независимый AI-ревьюер проверяет PR и оставляет отчёт
- [x] **SEC-01**: OWASP-аудит, секреты и зависимости проверены, High/Critical закрыты
- [x] **TEST-01**: Тесты покрывают error paths, границы и конкурентность
- [x] **E2E-01**: 2–3 ключевых сценария проходят в Playwright и браузерном агенте
- [x] **CI-01**: GitHub Actions гоняет тесты на каждый PR
- [x] **CI-02**: Merge в `main` заблокирован до зелёного `ci-gate`
- [x] **DEPLOY-01**: Vercel CLI deploy из CI, smoke и rollback
- [x] **OPS-01**: `/api/readyz`, health check, uptime-мониторинг, runbook
- [x] **DOCS-01**: README с прод-ссылкой, скрином CI и результатами аудита

### Out of Scope

- Новые продуктовые фичи и редизайн — цель курса DevOps/QA, не продукта
- Переезд на TimeWeb/VPS — Vercel уже работает, Docker только опционально
- Замена Supabase Auth/RLS — контур уже проверен интеграционными тестами
- Платный мониторинг — UptimeRobot free и GitHub cron достаточны

## Context

- Production: <https://engineering-toolbox-livid.vercel.app>
- GitLab: <https://gitlab.com/ztu-group924042/engineering-toolbox>
- GitHub: <https://github.com/ZolotovTU/engineering-toolbox> (public)
- Backend: FastAPI + Supabase (Auth, RLS, PostgREST, pgvector), 184 контрактных
  тестов и 8 интеграционных RLS-тестов.
- Frontend: Next.js 16, React 19, TypeScript, Tailwind v4, shadcn/ui.
- Playwright установлен в Python-версии; глобальный путь OpenCode —
  `~/.config/opencode`.

## Constraints

- **GitHub**: public, GitHub Free; branch protection доступен.
- **Git**: `origin` → GitHub, `gitlab` → GitLab; коммиты атомарные.
- **Секреты**: только GitHub Secrets; в репозитории и логах отсутствуют.
- **ОС**: Windows, пути с кириллицей и пробелами; команды из
  `engineering-toolbox/`.
- **Vercel Hobby**: некоммерческое использование, `maxDuration` 60 с.
- **Supabase Free**: leaked password protection недоступен — принятый риск.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| GitHub public как CI/PR-витрина, GitLab как зеркало | ДЗ требует GitHub Actions; GitLab CI не запускается на аккаунте | ✓ Done (GitLab — только зеркало) |
| Vercel CLI deploy из GitHub Actions | Явный CD, smoke и rollback в одном пайплайне | ✓ Done (`workflow_run`, GitLab-автодеплой отключён) |
| OpenCode + polza для AI-ревью | Уже есть ключ и провайдер, не нужен Anthropic | ✓ Done (advisory) |
| Playwright Python + pytest для e2e | Playwright уже установлен, тесты ближе к существующим UI-скриптам | ✓ Done |
| UptimeRobot free + `/api/readyz` | Внешний мониторинг без затрат, GitHub cron как fallback | ✓ Done (GitHub `Uptime`; UptimeRobot опционален) |

---
*Last updated: 2026-12-05 after production-ready bootstrap*
