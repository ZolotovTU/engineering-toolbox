---
phase: PROBE-01-production-ready
plan: "01"
subsystem: testing
tags: [pytest, node-test, coverage, error-paths, boundaries]
requires: []
provides:
  - backend blind-spot suite
  - node:test unit suite with coverage
  - live concurrency test
affects: [ci, security]
tech-stack:
  added: [pytest-cov, node:test]
  patterns: [contract error envelopes, boundary matrix, integration marker]
key-files:
  created:
    - backend/tests/test_blind_spots.py
    - backend/tests/test_concurrency.py
    - backend/tests/test_llm.py
    - tests/unit/crc.test.mjs
    - tests/unit/modbus.test.mjs
    - tests/unit/calc-error.test.mjs
    - tests/unit/protobuf-boundaries.test.mjs
  modified:
    - backend/main.py
    - lib/calc.ts
    - package.json
    - pyproject.toml
requirements-completed: [TEST-01, TEST-02, TEST-03, TEST-04]
coverage:
  - id: D1
    description: Backend validation and error paths
    requirement: TEST-01
    verification:
      - kind: unit
        ref: "backend/tests/test_blind_spots.py"
        status: pass
    human_judgment: false
  - id: D2
    description: Unit suite for lib modules and boundaries
    requirement: TEST-02
    verification:
      - kind: unit
        ref: "npm run test:unit"
        status: pass
    human_judgment: false
  - id: D3
    description: Live concurrency publish test
    requirement: TEST-03
    verification:
      - kind: integration
        ref: "backend/tests/test_concurrency.py (live Supabase, manual run)"
        status: pass
    human_judgment: false
  - id: D4
    description: Coverage reports and threshold
    requirement: TEST-04
    verification:
      - kind: automated_ui
        ref: "pytest --cov ... --cov-fail-under=80"
        status: pass
    human_judgment: false
duration: 1h
completed: 2026-12-05
status: complete
---

# Plan 01-01 Summary

## Accomplishments

- Added 30+ backend blind-spot tests: auth headers, map field boundaries,
  paging, register address/bit/scale boundaries, publish conflicts, catalog
  input, AI input, CORS, request id, readyz.
- Added real LLM adapter tests (retry, auth error, network error, empty/invalid
  JSON, embedding dimension mismatch).
- Added CRC, Modbus (requests/responses/exceptions/echoes), calculator error,
  hex, SI, units and protobuf-boundary unit tests.
- Switched unit tests to `node:test`; coverage: **96% lines / 88% branches**
  across `lib/*`.
- Backend: **120 passed**, 9 integration deselected; coverage **83%** for
  `main`/`deps`/`llm`.

## Decisions

- Node built-in test runner instead of adding Vitest/Jest.
- Integration tests stay behind the `integration` marker; CI runs the fast
  contract suite.
- `source_url`/`data` catalog validation added to satisfy the API contract.

## Deviations

- `lib/calc.ts` now guards unknown band colors (found by the new test).
- `.ts` extension resolution for tests is handled by a small Node loader
  (`tests/unit/register.mjs`), so app imports stay bundler-native.
