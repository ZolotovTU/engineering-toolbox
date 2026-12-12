# BASELINE — вкладка «ОУ», одиночный прогон (без команды)

> Измерительный прогон. Описывает конкретный запуск; shipped-код в `main`
> может отличаться.

- **Start:** 2026-12-12 18:53 local.
- **End:** 12.12.2026 19:10:35 local (`echo %DATE% %TIME%`).
- **Worktree:** `C:\GitLocal\OtherProject\Test_proto\.worktrees\opamp-baseline`
- **Branch:** `feat/opamp-baseline` (HEAD `c2d92b4`).
- **Mode:** one agent, no handoff, no separate review, no commit/push.

## Files created

| File | Purpose |
| --- | --- |
| `lib/opamp.ts` | Pure `calculateOpamp`, types, six circuits, validation before division, Russian field-named errors. |
| `tests/unit/opamp.test.mjs` | 50 checks: vectors V1–V14 plus boundaries (missing/zero/NaN/Infinity, overflow, Schmitt edges, optional fields). |
| `components/opamp-schemas.tsx` | Six SVG schematics (`currentColor`, semantic tokens, mono labels, 220×130). |
| `components/tabs/opamp-tab.tsx` | Tab UI: circuit selector, dynamic fields, result rows, `role="alert"`, `useStoredState("opamp", …)`. |
| `tests/ui/opamp.py` | Playwright checks: tab, six circuits, calculations, error state, 375 px, both themes. |
| `docs/multi-agent/handoff/BASELINE.md` | This report. |

## Files modified

| File | Change |
| --- | --- |
| `components/tool-hub.tsx` | Added `opamp` tab (label «ОУ», icon `Gauge`), `OpampTab` import, `TabsContent` with `keepMounted`. |
| `app/tools/page.tsx` | Subtitle «4 модуля» → «5 модулей». |
| `design-system/pages/tools.md` | «пяти инструментам», `opamp` in the share-link table, subtitle, icon list, ОУ row in the panel-composition table. |

## Commands and results

All npm commands run from the `opamp-baseline` worktree.

| Command | Result |
| --- | --- |
| `node --import ./tests/unit/register.mjs --test tests/unit/opamp.test.mjs` | 50/50 checks OK, 0 failed. |
| `npm run typecheck` | Clean. |
| `npm run lint` | Clean. |
| `npm run check` (lint + typecheck + unit + build) | Passed. Unit runner: 48 test files, 48 pass, 0 fail. `next build` compiled, TypeScript finished, 10/10 static pages. |
| `npm run dev -- -p 3100` (port 3000 was serving another worktree) | Ready in 642 ms, `/tools?tab=opamp` → 200. |
| `BASE_URL=http://localhost:3100 python -X utf8 tests/ui/opamp.py` | 42/42 checks OK. |
| `echo %DATE% %TIME%` | `12.12.2026 19:10:35,03`. |

### UI checks covered

- `?tab=opamp` opens the tab; subtitle «5 модулей».
- Default circuit `inverting`; K = −10, β = 0.09091, 1/β = 11, K дБ = 20.
- All six circuits selectable; each renders its own `role="img"` schematic.
- Buffer K = β = 1; non-inverting Rg=1k/Rf=9k → K = 10; difference K = 10 and CMRR ≈ 27.96 dB (marked «оценка»); integrator fc ≈ 159 Hz and no linear K row; Schmitt Vth 500 мВ, Vtl −500 мВ, hysteresis 1 В.
- State persists after reload; input survives a tab switch (`keepMounted`).
- Rin = 0 → `role="alert"` with «rIn»; alert clears after the fix.
- 375 px: 0 px horizontal overflow, schematic visible.
- Light and dark: panel background changes; no console/page errors.

## Deviations

1. **Working directory switch.** The harness moved the session to the `opamp-calc` worktree right after the contract read. All work was still done in `opamp-baseline` via absolute paths and the shell `workdir` parameter; nothing outside `opamp-baseline` was edited.
2. **`vout` / `dcGain` are out of scope.** Vector V6 is asserted in the unit test as `K·(v2 − v1) = 5 В`; the integrator emits only `cornerFrequency`, not `dcGain`.
3. **Integrator optional Rf.** The UI uses a separate `rFi` field («Rf (опц.)», empty by default); with Rf filled, fc = 1/(2π·Rf·C).
4. **Tolerance units.** The measurement UI accepted tolerance in percent; the
   shipped UI uses a relative value in `(0, 1)` with the label «Допуск
   резисторов (0…1)».
5. **Fixed-unit voltage fields.** `V1`, `V2`, `Vref`, `VOH`, `VOL` have no unit selector (values in volts).
6. **`aOpen` label.** Shown as «A (опц.)»; the contract field name remains `aOpen` in errors.
7. **Playwright base URL.** `tests/ui/opamp.py` accepts `BASE_URL`; run on 3100 because another worktree occupied 3000.
8. **Selector scoping.** Because all tab panels are `keepMounted`, fields are scoped to `input[aria-label="…"]:visible`.
9. **Not run:** `scripts/check_reviewer_permissions.py` and the Gemini jury — these belong to the orchestrator/QA gate, not this baseline run.

## Open questions

1. Should `vRef` be required for `schmitt` instead of defaulting to 0 V?
2. Should `dcGain` be surfaced in the integrator result despite being excluded by the result type?
3. Should `vin` for the difference amplifier be validated at all, given that `vout` is out of scope?
4. UI wording: for `non-inverting` the resistor is labelled «Rg», while the API field is `rIn`.

## Measurement

| Metric | Value |
| --- | --- |
| Wall clock | 17.5 min |
| Input tokens | 70 981 |
| Output tokens | 33 936 |
| Cache read | 5 850 496 |
| Cost | 7.02 ₽ |
| Unit checks | 50 |
| UI checks | 42 |
