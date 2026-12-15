# RUNBOOK — PROBE production

## Production

- URL: <https://engineering-toolbox-livid.vercel.app>
- Frontend: Next.js 16 on Vercel (project `engineering-toolbox`).
- API: FastAPI as a Vercel Python function, `/api/*` → `api/index.py`.
- Data: Supabase Cloud (Auth, Postgres/RLS, pgvector).
- AI: polza.ai (OpenAI-compatible), fallback model.
- Monitoring: GitHub Actions `uptime.yml` every 15 min (UptimeRobot optional).

## Health checks

| Endpoint | Meaning | Expected |
|---|---|---|
| `GET /api/health` | liveness | `200 {"status":"ok"}` |
| `GET /api/readyz` | readiness (Auth settings validates the key + PostgREST, cached 10 s) | `200 {"status":"ok","checks":{"supabase":"ok","postgrest":"ok"}}` |
| `GET /api/ai/health` | AI config + tiny embedding (auth required) | `200 ok:true` |
| `GET /api/me` without token | auth guard | `401 unauthorized` |

```bash
python scripts/smoke_prod.py --production
curl -fsS https://engineering-toolbox-livid.vercel.app/api/readyz
```

`/docs` and `/openapi.json` are disabled when `VERCEL_ENV=production`.

## Deploy

Production deploy is automatic after a successful CI run on `main`
(`workflow_run` in `.github/workflows/deploy.yml`). It runs `vercel pull`,
`vercel build --prod`, `vercel deploy --prebuilt --prod`, liveness wait on
`/api/health` and `scripts/smoke_prod.py --production`. A failed smoke triggers
`vercel rollback`.
The same workflow is the manual escape hatch (`workflow_dispatch`).
`smoke_prod.py` requires `/api/readyz` to be `200`: if Supabase is unreachable,
the deploy fails and `vercel rollback` restores the previous release. The
Vercel build compiles the `api/index.py` Python function, so the runner
installs `uv` before `vercel build`.

Required GitHub Secrets:

- `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
- `POLZA_API_KEY`

Optional, only for manual live e2e against the dedicated account:
`E2E_USER_EMAIL`, `E2E_USER_PASSWORD`, `E2E_SERVICE_KEY`, `E2E_SUPABASE_URL`.
PR CI does not use them. The `/library` UI was removed on 2026-12-16; the
current cloud feature is `/schematic` (AI schematic check).

Required GitHub Variables:

- `PROD_URL` = `https://engineering-toolbox-livid.vercel.app`

### Key rotation

`/api/readyz` validates the Supabase publishable key through
`/auth/v1/settings`, so a revoked key is visible as `503 config_error`.

1. Create the new publishable key in Supabase.
2. Update `SUPABASE_PUBLISHABLE_KEY` (API) and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (frontend) in Vercel.
3. Re-run the `Deploy` workflow. Readiness must be `200` before smoke passes;
   if the key is still rejected, the deploy rolls back and production keeps
   the previous release.
4. Only after a green deploy and smoke, revoke the old key. Keep both keys
   valid until then (the overlap window); revoking first would turn `/readyz`
   into `503` and block the next deploy.
5. A transient `429`/`5xx` from Supabase also makes `/readyz` `503`; wait for
   the provider and re-run the deploy instead of treating it as a bad release.

Manual deploy:

```bash
npm i -g vercel
vercel login
vercel link
vercel pull --yes --environment=production
vercel build --prod
vercel deploy --prebuilt --prod
```

## Rollback

Hobby plan can roll back to the immediately previous production deployment:

```bash
vercel rollback --token "$VERCEL_TOKEN"
```

Or Vercel Dashboard → Project → Deployments → previous deployment → Promote to
Production. After rollback, run the smoke:

```bash
python scripts/smoke_prod.py --production
```

Database migrations are forward-only; a rollback of the app does not undo a
migration. Check `supabase/migrations/` before reverting a release that changed
the schema.

## Logs

Vercel Dashboard → project → Logs. API log lines are JSON with:

```json
{"request_id":"...","method":"GET","path":"/readyz","status":200,"duration_ms":12.3}
```

`path` — уже без префикса `/api`: `vercel.json` снимает его до FastAPI.

- Filter by `request_id` from the `X-Request-ID` response header.
- Do not log request bodies, query strings or tokens; the middleware never does.
- For a 5xx: note the `request_id`, timestamp and route, then check Supabase
  status and the Function log.

## Incidents

1. Confirm scope: `curl -i /api/health`, `curl -i /api/readyz`, open `/`.
2. If only AI is down: `/api/health` and `/api/readyz` stay green; the UI shows
   `503 ai_unavailable` and retries once. Check polza.ai status.
3. If Supabase is down: `/api/readyz` returns 503; `/tools` stays usable
   (offline). Check Supabase status page.
4. If a release broke production: `vercel rollback`, then smoke.
5. If a secret leaked: rotate it in Vercel/Supabase, update GitHub Secrets,
   redeploy, and run gitleaks over the history.
6. Record the incident in `MEMORY.md` with the `request_id` and root cause.

## Local checks

```bash
npm run check
cd backend && python -m pytest -q
python -m pytest tests/e2e -q           # dev server must be running
python scripts/smoke_prod.py --web http://localhost:3000 --api http://127.0.0.1:8000
```

## Branch protection

`main` requires:

- pull request before merging;
- `ci-gate` status check green;
- branch up to date;
- no force push, no deletion;
- conversation resolution.

Red CI blocks merge; deploy runs only after merge. `tests-guard` catches obvious
test weakening, but it is a heuristic: `.github/`, `package.json`, `pyproject.toml`
and `backend/pytest.ini` changes are protected by CODEOWNERS and human review.
