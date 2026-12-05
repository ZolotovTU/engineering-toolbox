---
phase: PROBE-01-production-ready
plan: "02"
subsystem: testing
tags: [playwright, e2e, golden-scenarios, browser]
requires: [01-01]
provides:
  - three golden e2e scenarios
  - browser evidence screenshots
  - e2e report
affects: [ci, docs]
tech-stack:
  added: [pytest, playwright]
  patterns: [route interception, live marker]
key-files:
  created:
    - tests/e2e/conftest.py
    - tests/e2e/test_golden.py
    - golden/scenarios.md
    - docs/e2e-report.md
    - docs/screenshots/e2e-tools.png
    - docs/screenshots/e2e-feedback.png
    - docs/screenshots/e2e-library.png
  modified:
    - scripts/capture_e2e.py
    - scripts/run_live_e2e.py
requirements-completed: [E2E-01, E2E-02, E2E-03, E2E-04]
coverage:
  - id: D1
    description: Tools and share-link scenario
    requirement: E2E-01
    verification:
      - kind: e2e
        ref: "tests/e2e/test_golden.py::test_tools_crc_and_share_link"
        status: pass
    human_judgment: false
  - id: D2
    description: Feedback validation/success/error
    requirement: E2E-02
    verification:
      - kind: e2e
        ref: "tests/e2e/test_golden.py::test_feedback_validation_success_and_error"
        status: pass
    human_judgment: false
  - id: D3
    description: Live library flow
    requirement: E2E-03
    verification:
      - kind: e2e
        ref: "tests/e2e/test_golden.py::test_library_login_catalog_map_publish_export"
        status: pass
    human_judgment: false
  - id: D4
    description: Browser screenshots and report
    requirement: E2E-04
    verification:
      - kind: manual_procedural
        ref: "docs/e2e-report.md"
        status: pass
    human_judgment: false
duration: 45min
completed: 2026-12-05
status: complete
---

# Plan 01-02 Summary

## Accomplishments

- Added pytest+Playwright e2e fixtures with a clear "server is not running"
  skip.
- G1: CRC tab, `C4 0B`, share-link restored in a new page.
- G2: empty/short validation, mocked Web3Forms success and 503 error with
  message preservation.
- G3: live login → catalog `E24` → map → register → publish v1 → export `.h` →
  publish v2 (supersedes v1); cleanup with the service key.
- Captured `docs/screenshots/e2e-tools.png`, `e2e-feedback.png`,
  `e2e-library.png`, `e2e-library-map.png`, `e2e-assist.png`.
- CI runs G1/G2 on every PR; G3 is manual/post-deploy with secrets.

## Decisions

- Web3Forms is intercepted, so the e2e never sends real email.
- G3 is marked `live` and skipped without `E2E_USER_EMAIL`/`PASSWORD`.
- A 127.0.0.1 dev-origin issue was fixed with `allowedDevOrigins`; tests use
  `localhost`.
