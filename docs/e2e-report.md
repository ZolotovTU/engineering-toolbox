# E2E report — PROBE

> **Историческая заметка (2026-12-16):** UI `/library` удалён и заменён
> AI-проверкой схем `/schematic`; сценарий G3 и скриншоты `e2e-library*.png`,
> `e2e-assist.png`, `assist.png`, `catalog-editor.png`, `register-map.png`
> относятся к удалённой библиотеке и сохранены как исторические. Актуальный
> offline e2e — `tests/e2e/test_golden.py`: tools + share-link, SMD-декодер,
> feedback (success/error), удаление `/library` + гейт `/schematic`, ссылки
> лендинга на проверку схем. Скриншоты `e2e-tools.png` и `e2e-feedback.png`
> обновлены 2026-12-16.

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

Offline suite: **2 passed** (G3 deselected with `-m "not live"`).
Live suite: **1 passed** (`run_live_e2e.py` sets `E2E_REQUIRED=1`, so a missing
credential or API fails the run instead of skipping).

Both offline tests fail instead of skipping when the Next.js server is missing:
CI sets `E2E_REQUIRED=1` and requires `N passed` in the log.

CI runs G1/G2 on every PR with Next.js only. G3 is not part of PR CI because it
needs a live Supabase user and the API; it runs manually or post-deploy with
`E2E_USER_EMAIL`/`E2E_USER_PASSWORD`.

## G1 — Tools + share-link

- Opened `/tools?tab=crc&input=01 03 00 00 00 02`.
- CRC tab selected (`aria-selected=true`); `C4 0B` rendered.
- Changed the input to `AA BB CC`, clicked «поделиться», and read the URL from
  `navigator.clipboard`; it carries `tab=crc` and the new `input`.
- The copied URL opened in a new page restored the same tab, input and byte
  count.
- Console: no application errors.

## G2 — Feedback

- Empty submit → «Опишите проблему: 10–2000 символов».
- Short message → the same inline error.
- Valid message with Web3Forms mocked as `200 {"success":true}` → success
  heading and focused confirmation.
- Web3Forms mocked as `503` → explicit error, message preserved, `mailto:`
  fallback available.
- Web3Forms returns `200 {"success": false}` → the same «Сервис не принял»
  error; message preserved.
- Network abort (`route.abort("timedout")`) → «Нет связи с сервисом…»;
  message preserved.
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

- The library test is deselected in PR CI (`-m "not live"`); it runs manually
  or post-deploy when `E2E_USER_EMAIL`/`E2E_USER_PASSWORD` are set.
- Production smoke is separate: `python scripts/smoke_prod.py --production`.
- The Web3Forms domain must allow the production host in its dashboard; the
  test mocks the endpoint so it never sends mail.
