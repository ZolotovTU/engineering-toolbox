# E2E report — PROBE

**Date:** 2026-12-05
**Environment:** local Next.js 16 dev server (`localhost:3000`), FastAPI
(`127.0.0.1:8000`), live Supabase project, Chromium 153 via Playwright 1.63.
**Runner:** `python -m pytest tests/e2e -q` + `python scripts/run_live_e2e.py`.

## Summary

| ID | Scenario | Result | Evidence |
|---|---|---|---|
| G1 | Tools + share-link | ✅ PASS | `docs/screenshots/e2e-tools.png` |
| G2 | Feedback validation / success / error | ✅ PASS | `docs/screenshots/e2e-feedback.png` |
| G3 | Library login → catalog → map → publish v1/v2 → export | ✅ PASS | `docs/screenshots/e2e-library.png`, `e2e-library-map.png`, `e2e-assist.png` |

Offline suite: **2 passed** (G3 skipped without credentials).
Live suite: **1 passed** (G1/G2 are not marked `live`, so `-m live` selects only G3).

CI runs G1/G2 on every PR with Next.js only. G3 is not part of PR CI because it
needs a live Supabase user and the API; it runs manually or post-deploy with
`E2E_USER_EMAIL`/`E2E_USER_PASSWORD`.

## G1 — Tools + share-link

- Opened `/tools?tab=crc&input=01 03 00 00 00 02`.
- CRC tab selected (`aria-selected=true`); `C4 0B` rendered.
- «поделиться» produced a URL with `tab=crc` and `input=…`.
- The URL opened in a new page restored the same tab and result.
- Console: no application errors.

## G2 — Feedback

- Empty submit → «Опишите проблему: 10–2000 символов».
- Short message → the same inline error.
- Valid message with Web3Forms mocked as `200 {"success":true}` → success
  heading and focused confirmation.
- Web3Forms mocked as `503` → explicit error, message preserved, `mailto:`
  fallback available.
- No real email was sent; the route is intercepted in the test.

## G3 — Library

- Signed in as the dedicated test account (`anna@example.test` in the local
  project; credentials are not committed).
- Catalog loaded; search `E24` returned «Ряд E24 (IEC 60063)».
- Created a map with a unique `UI smoke` device, added a register, saved the
  draft, published v1, downloaded `registers_v1.h`.
- Created v2, renamed the register, published v2; v1 became superseded.
- Assistant answered with a GPIO citation (screenshot `e2e-assist.png`).
- Probe map/catalog rows were cleaned up with the service key.

## Notes

- The library test runs only when `E2E_USER_EMAIL` and `E2E_USER_PASSWORD` are
  set; it is skipped in PR CI without secrets.
- Production smoke is separate: `python scripts/smoke_prod.py --production`.
- The Web3Forms domain must allow the production host in its dashboard; the
  test mocks the endpoint so it never sends mail.
