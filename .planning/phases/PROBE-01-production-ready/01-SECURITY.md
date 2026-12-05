---
phase: "1"
slug: "production-ready"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-05"
---

# Phase 1 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Browser → Vercel | HTTPS, CSP, no secrets in client except public Web3Forms key and Supabase anon key | user input, public keys |
| Vercel function → Supabase | service-side bearer/anon key, RLS enforced in Postgres | user data, JWT |
| Vercel function → polza.ai | fixed base URL, server-only key | question text, retrieved chunks |
| Browser → Web3Forms | client POST, domain-restricted key, honeypot | feedback text, optional contact |
| GitHub Actions → Vercel | `VERCEL_TOKEN` in environment secrets | deployment metadata |

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-1-01 | Spoofing | API auth | high | mitigate | Supabase JWT; malformed/empty bearer 401; unknown token 401 | closed |
| T-1-02 | Tampering | catalog/map writes | high | mitigate | Pydantic bounds + RLS + owner checks; `source_url` http(s); 8 KiB data | closed |
| T-1-03 | Repudiation | API logs | medium | mitigate | `X-Request-ID`, JSON logs without bodies/tokens | closed |
| T-1-04 | Information disclosure | errors/docs | high | mitigate | Contract error envelopes; `/docs` and OpenAPI off in production | closed |
| T-1-05 | Denial of service | AI endpoint | medium | mitigate | 20 questions/hour per user; 25 s deadline; 2 s readiness probe | closed |
| T-1-06 | Elevation of privilege | Supabase RLS | high | mitigate | RLS on 8 tables; 8 live negative tests; service key only in local CLI | closed |
| T-1-07 | Supply chain | dependencies/CI | high | mitigate | gitleaks/pip-audit/npm audit/semgrep; Dependabot; pinned checkout/gitleaks | closed |
| T-1-08 | XSS/clickjacking | frontend | high | mitigate | CSP, X-Frame-Options DENY, React escaping, no `innerHTML` | closed |

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-01 | T-1-08 | CSP keeps `'unsafe-inline'` for Next bootstrap; nonce-based CSP is backlog | owner | 2026-12-05 |
| R-02 | T-1-06 | Supabase leaked-password protection is a Pro feature; password policy can be tightened | owner | 2026-12-05 |
| R-03 | T-1-07 | Python requirements are not hash-pinned; pip-audit runs in CI | owner | 2026-12-05 |
| R-04 | T-1-02 | Web3Forms key is public by design; domain restriction is in the dashboard | owner | 2026-12-05 |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-05 | 8 | 8 | 0 | security-audit agent + scanners |

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-05
