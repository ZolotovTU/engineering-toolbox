---
phase: PROBE-01-production-ready
plan: "03"
subsystem: security
tags: [owasp, gitleaks, pip-audit, npm-audit, semgrep, csp, readyz]
requires: [01-01]
provides:
  - OWASP audit report
  - dependency and secret scanning
  - security headers and readiness probe
affects: [ci, deploy, docs]
tech-stack:
  added: [gitleaks, pip-audit, semgrep]
  patterns: [request id, JSON logs, CSP, readiness]
key-files:
  created:
    - docs/security-audit.md
    - SECURITY.md
    - .gitleaks.toml
  modified:
    - next.config.ts
    - backend/main.py
    - backend/tests/test_blind_spots.py
    - package.json
requirements-completed: [SEC-01, SEC-02, SEC-03, SEC-04, OPS-01]
coverage:
  - id: D1
    description: OWASP Top 10 audit
    requirement: SEC-01
    verification:
      - kind: manual_procedural
        ref: "docs/security-audit.md"
        status: pass
    human_judgment: false
  - id: D2
    description: Secret/dependency/SAST scans
    requirement: SEC-02
    verification:
      - kind: other
        ref: "gitleaks + pip-audit + npm audit + semgrep"
        status: pass
    human_judgment: false
  - id: D3
    description: High/critical fixed, accepted risks documented
    requirement: SEC-03
    verification:
      - kind: other
        ref: "npm audit: 0 vulnerabilities"
        status: pass
    human_judgment: false
  - id: D4
    description: Security headers and readyz
    requirement: SEC-04
    verification:
      - kind: automated_ui
        ref: "python scripts/smoke_prod.py --web ... --api ..."
        status: pass
    human_judgment: false
duration: 1h
completed: 2026-12-05
status: complete
---

# Plan 01-03 Summary

## Accomplishments

- gitleaks: 61 commits, no leaks. pip-audit: no known vulnerabilities.
  npm audit: 0 vulnerabilities after moving `shadcn` to devDependencies and
  `npm audit fix`. Semgrep: 262 rules (including GitHub Actions), 0 findings.
- Added CSP and security headers in `next.config.ts`; production build omits
  `unsafe-eval` and local API origins.
- Added `/readyz` (Supabase Auth health, 2 s timeout), `X-Request-ID` JSON
  request logs without query/body/tokens.
- Disabled `/docs`, `/redoc` and `/openapi.json` in production.
- Added catalog `source_url` (http/https only) and 8 KiB `data` validation.
- Added `SECURITY.md` and `.gitleaks.toml` allowlist for the public Web3Forms
  key and test fixtures.

## Accepted risks

- CSP keeps `'unsafe-inline'` for Next bootstrap; nonce-based CSP is backlog.
- Supabase leaked-password protection is a Pro feature.
- Web3Forms key is public by design; domain restriction lives in its dashboard.
- Python requirements are not hash-pinned; pip-audit runs in CI.
