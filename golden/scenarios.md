# Golden scenarios — PROBE

These are the user journeys that must work before a release. They are
implemented in `tests/e2e/test_golden.py` and repeated by the browser agent in
`docs/e2e-report.md`.

## G1 — Tools + share-link

1. Open `/tools?tab=crc&input=01%2003%2000%2000%2000%2002`.
2. The CRC tab is selected and the result contains `C4 0B`.
3. Click «поделиться».
4. Open the copied URL in a new tab.
5. The same tab and input are restored; `C4 0B` is visible again.

## G2 — Feedback form

1. Open `/feedback`.
2. Submit an empty message → inline error «Опишите проблему».
3. Submit a too-short message → the same error remains.
4. Submit a valid message with Web3Forms intercepted as `200 success` →
   «Спасибо, сообщение отправлено».
5. Repeat with Web3Forms intercepted as `503` → an explicit error and the
   message stays in the textarea.

## G3 — Library (live Supabase)

1. Sign in with the dedicated test account.
2. The catalog shows a non-zero count; search `E24` finds «Ряд E24 (IEC 60063)».
3. Create a map with a unique device name.
4. Add a register, save the draft, publish v1.
5. Export the C header (`.h` download).
6. Create v2, edit the register, publish v2; v1 becomes superseded.
7. The test cleans up the probe map with the service key when available.

## Running

```bash
npm run dev
cd backend && python -m uvicorn main:app --port 8000

# offline scenarios
python -m pytest tests/e2e -q

# live library scenario (reads backend/.env test credentials)
python scripts/run_live_e2e.py
```
