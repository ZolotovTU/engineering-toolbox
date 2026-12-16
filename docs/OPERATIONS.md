# Эксплуатация: production, деплой и мониторинг

## Production

- URL: <https://engineering-toolbox-livid.vercel.app>
- GitHub (основной): <https://github.com/ZolotovTU/engineering-toolbox>
- GitLab (зеркало): <https://gitlab.com/ztu-group924042/engineering-toolbox>
- Vercel: проект `engineering-toolbox` (team ZTU_team), root directory `./`.
- Frontend: Next.js 16 на Vercel.
- API: FastAPI как Vercel Python-функция, `/api/*` → `api/index.py`.
- Данные: Supabase Cloud (Auth, Postgres/RLS, pgvector).
- AI: polza.ai (OpenAI-совместимый провайдер), primary + fallback; актуальная
  функция — AI-проверка схем `/schematic` (`POST /schematic-check`).

**Важно:** адреса вида `engineering-toolbox-<hash>-ztu-team.vercel.app` —
immutable deployment URL; после передеплоя они отдают `DEPLOYMENT_NOT_FOUND`.
Публичная ссылка — только production-алиас `engineering-toolbox-livid.vercel.app`.

## Health и мониторинг

| Endpoint | Назначение | Ожидание |
|---|---|---|
| `GET /api/health` | liveness | `200 {"status":"ok"}` |
| `GET /api/readyz` | readiness: `/auth/v1/settings` валидирует publishable-ключ, `/rest/v1/` проверяет PostgREST; таймаут 2 с, кэш 10 с | `200 {"status":"ok","checks":{"supabase":"ok","postgrest":"ok"}}` |
| `GET /api/ai/health` | диагностика AI (нужен токен) | `200` |
| `GET /api/me` без токена | auth guard | `401 unauthorized` |
| `POST /api/schematic-check` | AI-проверка схемы (нужен токен), лимиты 3/день и 25k токенов | `200` / `422` / `429` / `503` |
| `GET /api/schematic/quota` | остаток квоты и токенов на сегодня | `200` |

- `401` PostgREST на publishable-ключ означает доступность сервиса; неверный
  ключ ловит Auth.
- Каждый ответ API содержит `X-Request-ID`; Vercel logs пишут JSON
  `request_id / method / path / status / duration_ms` без тел и токенов.
- `.github/workflows/uptime.yml` проверяет `/api/readyz` каждые 15 минут;
  падение видно в GitHub Actions и уведомлениях watchеров репозитория.
  UptimeRobot — опционально.
- Smoke: `python scripts/smoke_prod.py --production` — 21 проверка.
- Миграции: `0001`–`0006` (`0005_schematic_checks.sql` — журнал проверок схем,
  только метаданные; `0006_schematic_checks_hardening.sql` — запись только
  service-role и атомарные RPC `reserve_schematic_check` /
  `finalize_schematic_check`; применены в Supabase 2026-12-16).

`/docs` и `/openapi.json` отключены при `VERCEL_ENV=production`.

## Деплой

Деплой — `.github/workflows/deploy.yml`: после успешного CI на `main`
(`workflow_run`) GitHub Actions выполняет:

```text
vercel pull → vercel build --prod → vercel deploy --prebuilt --prod
→ ожидание /api/health → scripts/smoke_prod.py --production
```

При падении smoke срабатывает `vercel rollback`. Workflow можно запустить
вручную (`workflow_dispatch`) для повторного деплоя `main`. Vercel собирает
Python-функцию `api/index.py`, поэтому в runner ставится `uv`.

Секреты: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`, `POLZA_API_KEY`;
переменная `PROD_URL`.

Инструкция по инцидентам, откату, логам и ротации ключей —
[RUNBOOK.md](RUNBOOK.md).

## Vercel

1. Git-интеграция не используется — сборку и деплой делает GitHub Actions.
   Root directory — `./`.
2. Переменные окружения (Project → Settings → Environment Variables):
   - фронт: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
     `NEXT_PUBLIC_API_URL=/api` (если не задать, production-сборка сама
     использует `/api`; локально в `.env.local` — `http://127.0.0.1:8000`);
   - API-функция: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
     `SUPABASE_SERVICE_KEY` (только сервер: журнал/квоты `schematic_checks`,
     никогда не `NEXT_PUBLIC_*`), `POLZA_API_KEY`, `SCHEMATIC_MODEL`,
     `SCHEMATIC_FALLBACK_MODEL`,
     `SCHEMATIC_REASONING_EFFORT`, `SCHEMATIC_MAX_TOKENS`,
     `SCHEMATIC_DAILY_CHECKS`, `SCHEMATIC_DAILY_TOKENS`,
     `SCHEMATIC_GLOBAL_DAILY_TOKENS`, `SCHEMATIC_GLOBAL_DAILY_COST_RUB`,
     `SCHEMATIC_TIMEOUT_SECONDS`, `SCHEMATIC_MAX_IMAGE_BYTES`,
     `SCHEMATIC_MAX_SIDE`, `SCHEMATIC_MAX_PIXELS`; legacy:
     `LLM_MODEL`, `LLM_FALLBACK_MODEL`, `LLM_MAX_TOKENS`,
     `AI_TOTAL_TIMEOUT_SECONDS`, `AI_MAX_ATTEMPTS`, `EMBEDDING_MODEL`,
     `EMBEDDING_DIMENSIONS`, `RAG_TOP_K`.
3. API — одна Python-функция `api/index.py`: `vercel.json` переписывает
   `/api/*` на неё (`maxDuration` 60 с, `includeFiles: backend/**`). Локально
   тот же код запускается через `uvicorn` из `backend/`.
4. Прод обновляется только workflow `Deploy` после зелёного CI на `main`;
   preview-деплои из Git не используются.
5. **Settings → Deployment Protection → Vercel Authentication = Disabled**,
   иначе публичная ссылка просит логин Vercel.

CLI-вариант:

```bash
npm i -g vercel
vercel login
vercel          # preview
vercel --prod   # production
```

## TimeWeb Cloud (резерв для РФ)

App Platform → приложение из GitLab → Framework `Next.js`, **включить SSR**,
сборка `npm run build`, запуск `npm start`. API при таком варианте нужен
отдельный Python-хостинг (`uvicorn main:app`), а `NEXT_PUBLIC_API_URL`
указывает на его адрес.
