# Independent AI review — production-ready branch

**Models:** QA — Claude Haiku 5.5 (`anthropic/claude-haiku-5.5`); code review —
GLM-5.4 (`z-ai/glm-5.4`) at the time of these passes; the workflow now uses
GLM-5.3 Flash (`z-ai/glm-5.3-flash`). Via polza.ai.
**Agents:** `.opencode/agents/reviewer-haiku.md` and
`.opencode/agents/reviewer-glm.md` (read-only: only `pr.diff` and `stat.txt`;
shell, edit, webfetch, subagent and all other reads denied).
**Date:** 2026-12-05
**Scope:** full branch diff against `origin/main` (86 files).

Two independent reviewers run in parallel. The review was repeated while the
branch was being fixed; findings were either fixed or explicitly accepted by
the owner. A DeepSeek V4.1 Flash pass was also used during development.

## Findings caught and fixed

| Severity | Finding | Fix |
|---|---|---|
| blocker | Review workflow executed PR-controlled `opencode.json`/agent with `POLZA_API_KEY` | Reviewer now runs in `/tmp/review` with a trusted config from the workflow; PR config is never loaded; only `pr.diff`/`stat.txt` are readable |
| blocker | `npm install -g @opencode/cli` ran in the untrusted checkout (`.npmrc` attack) | Install from `/tmp` with `npm_config_userconfig=/dev/null`, pinned `@opencode/cli@2.4.5`; the package postinstall runs only in the trusted directory |
| blocker | `pytest --tracing` without `pytest-playwright` | Removed `--tracing`; e2e uses the existing sync fixtures |
| blocker | `pip-audit --no-deps --disable-pip` fails on unpinned requirements | Audit resolves both root and backend requirements against OSV |
| major | `npm run test:unit:coverage | tee` hid unit failures | `set -o pipefail` added |
| major | Coverage had no threshold | `--test-coverage-lines=90 --test-coverage-branches=80` |
| major | `vercel@latest` installed with production secrets in job env | Pinned `vercel@68.6.0`; secrets moved to step env; `--ignore-scripts` |
| major | Rollback ran even when deploy never started | `if: failure() && steps.deploy.outcome == 'success'` |
| major | e2e could be green with zero tests | `E2E_REQUIRED=1` fails instead of skipping; CI greps `N passed` |
| major | tests-guard missed `pytest.skip`, config thresholds, pyproject | Regex and config checks expanded; `pyproject.toml` added to CODEOWNERS |
| major | `git fetch --depth=1` after a full checkout breaks merge-base | Depth removed |
| major | `data` accepted NaN/Infinity and broke 422 serialization | Recursive non-finite validation + JSON-safe validation handler |
| major | Raw LLM output could be a prompt-injection vector | Reviewer prompt treats PR text as data; permissions deny tools; output is advisory |
| minor | `/readyz` 500 on invalid URL, no cache, Auth only | Catches `InvalidURL`, caches 10 s, checks Auth + PostgREST |
| minor | e2e cleanup KeyError without `E2E_SUPABASE_URL` | Guard requires both values |
| minor | CSP allowed unused `polza.ai` and Vercel analytics origins | Removed; only used origins remain |
| minor | `source_url`/`tags` unbounded | 2048 chars / 50 tags × 64 chars |
| minor | `PyYAML` undeclared | Added to `requirements-dev.txt` |
| minor | `opencode.json` lost Supabase MCP servers | MCP block restored |
| nit | `integration` marker unregistered | Added to pytest markers |
| nit | stale numbers/claims in docs | Updated to actual test counts and deploy model |

## Second pass (after the first green CI run)

Both reviewers returned `REQUEST_CHANGES` again. Findings that were real
regressions or tautological tests were fixed; the rest are recorded as accepted
advisories.

| Severity | Finding | Resolution |
|---|---|---|
| high | `_json_safe` stringified pydantic `loc`, breaking the 422 envelope (`loc` must be `["body","title"]`) | `tuple` → list before the catch-all; `input`/`url` stripped only at the top level; contract test added |
| high | share-link e2e read `page.url`, so it passed even with a broken share button | The test now edits the input, reads `navigator.clipboard`, parses `tab`/`input` with `parse_qs`, and restores the copied link |
| high | live e2e exited 0 when credentials or API were absent | `run_live_e2e.py` sets `E2E_REQUIRED=1` and exits non-zero with a clear message |
| high | CI e2e relied on a `passed` grep only | `E2E_REQUIRED=1` in the CI job; the readiness fixture fails instead of skipping |
| high | feedback e2e covered only HTTP 503 | Added `{"success": false}` with HTTP 200 and `route.abort("timedout")`; the message must survive |
| medium | `smoke_prod.py` crashed on transport errors and treated 4xx as PASS | Transport errors become `FAIL` checks; expected status per route (200/401/404) |
| medium | `validateRequest` boundaries only tested from the invalid side | Added inclusive-boundary accepts (247, 65535, 125) |
| medium | `/readyz` held a global lock during blocking HTTP calls | Single-flight lock with cache; documented as accepted for the single-instance deployment |
| medium | CSP keeps `'unsafe-inline'` for scripts | Accepted: Next.js needs it for the inline bootstrap; documented in `docs/security-audit.md` |
| medium | AI review output is posted verbatim (prompt-injection surface) | Accepted: output is advisory, workflow has no merge rights; review ran on the diff only |
| low | `tests-guard` `.github/` changes only warn | CODEOWNERS covers `.github/`; a required approval is unavailable for a solo account |
| low | `npm audit --omit=dev` skips dev dependencies; `pip-audit` skips dev requirements | Accepted and stated in `docs/security-audit.md` |
| low | CODEOWNERS misses `supabase/`, `app/`, `lib/`, `docs/` | Added |
| low | `integration`/RLS tests are not in the default CI selection | Documented in `docs/RUNBOOK.md` as a manual job |

## Third pass (documentation PR #15)

Both reviewers returned `REQUEST_CHANGES` on the docs-only PR. Resolution:

| Finding | Resolution |
|---|---|
| `/readyz` treats PostgREST 401/403 as `ok`, so a revoked key stays invisible | Auth `/auth/v1/settings` now validates the key (invalid → `401` → `config_error` → 503); PostgREST 401 only means "service reachable". Tests: `test_readyz_invalid_api_key_is_503`, `test_readyz_postgrest_root_401_is_reachable`, `test_readyz_cache_expires_after_ttl` |
| Deploy waits on liveness, rollback may not fire on a Supabase outage | `smoke_prod.py` still requires `/api/readyz` 200, so a dependency outage fails the deploy and triggers `vercel rollback`; stated in `docs/RUNBOOK.md` |
| `[x]` marks without evidence | Evidence block added to `.planning/REQUIREMENTS.md` (CI 47643431060, deploy 47643548562, Uptime 47640950098) and `TZ.md`; live e2e marked as a manual run |
| Test counts not provable by the diff | Counts now 184/47 (including the CI-guard tests); the backend job prints `184 passed` |
| Wildcard permissions look like allow-all | They are deny-first; a comment in both reviewer agents and the workflow heredocs makes the order explicit |
| GLM Flash switch unverified | Review job run 47643252702 passed with GLM-5.3 Flash in 1m38s and produced a non-empty verdict; the workflow fails if the final verdict line is missing |
| `DEPLOY-02` wording rewritten | Original requirement restored and marked **waived** (GitHub `Uptime` replaces UptimeRobot by owner decision) |
| `supabase-admin` may still be in `opencode.json` | Verified absent: only the read-only `supabase` MCP server remains |
| Claim of email alerts from `uptime.yml` | Reworded to GitHub Actions/watchера notifications |
| GitLab auto-deploy marked done without proof | Recorded as an owner attestation dated 2026-12-06; not verifiable from the repository |

## Fourth pass (follow-up PR #16)

| Finding | Resolution |
|---|---|
| The invalid-key test did not pin the endpoint: reverting to `/auth/v1/health` stayed green | `test_readyz_requests_auth_settings_and_postgrest` asserts the exact URLs; a mutation to `/auth/v1/health` now fails |
| TTL test could flake when `time.monotonic()` was below 10 s, and leaked cache state | Tests use a fake monotonic clock, `at = -inf`, and reset the cache in `finally`; boundary 9.9 s / 10.0 s covered |
| Auth error codes for `/auth/v1/settings` untested | Parametrised 403/404/429/503 |
| Live invalid-key behaviour only claimed in docs | `backend/tests/test_readyz_live.py` (integration, 2 passed locally): bogus key → Supabase 401, `/readyz` → 503 |
| Reviewer permissions only asserted by a comment | `scripts/check_reviewer_permissions.py` runs in CI: deny-first rule, only pr.diff/stat.txt readable, no `supabase-admin`, MCP read-only |
| `VERDICT:` check was a soft warning and unanchored | The last non-empty line must match `^VERDICT: (APPROVE|REQUEST_CHANGES)$`; empty output or a missing final verdict fails the review job (advisory, not a merge gate) |
| "Three scenarios pass in a browser" overstated | Verification now says G1/G2 in CI, G3 manual live run |
| `DEPLOY-02` [x] + waived is ambiguous | Original text kept, waiver dated and tied to GitHub `Uptime` |

## Fifth pass (PR #17 follow-up)

| Finding | Resolution |
|---|---|
| Permission guard skipped misspelled/missing `effect` values | Only an exact `effect: allow` is accepted in the tail; anything else is an error. Frontmatter parsing is fail-closed (no traceback) |
| The guard could be bypassed through root config | It scans reviewer frontmatter, root `permissions`/`permission`, write tools (`bash`, `edit`, …) and the public MCP config |
| No tests for the guard | `backend/tests/test_reviewer_permissions.py`: positive/negative cases run in CI |
| Global `time.monotonic` monkeypatch | `main._monotonic()` is the clock seam; tests patch only that symbol |
| `apikey` header and network errors untested | URL test asserts the header; `ConnectError`, `ReadTimeout`, PostgREST 500 covered |
| Live readiness test could skip silently | Documented as a local `-m integration` run; a missing URL skips, a broken config fails |
| `VERDICT:` check was presence-only | Last non-empty line must be exactly `VERDICT: APPROVE` or `VERDICT: REQUEST_CHANGES` |
| `pyyaml` unpinned in the security job | Pinned to `6.0.2`, matching `requirements-dev.txt` |

## Sixth pass (PR #18 follow-up)

| Finding | Resolution |
|---|---|
| MCP guard was fail-open for servers without `url` | Allow-list: exactly one MCP server `supabase`, `type: remote`, host `mcp.supabase.com`, `read_only=true`; any other or command-based server is rejected |
| Root tools accepted only literal `true`; missing `permissions` silently allowed | Truthy strings/dicts (`"allow"`, `{"enabled": true}`) are rejected for `bash`/`edit`/`webfetch`/…; inline `agents`/`agent`/`mode` sections are rejected |
| Guard was self-referential: a PR could weaken it | The security job runs the guard from the default branch only; a PR whose base is not `main` fails the job (`BASE_REF == DEFAULT_BRANCH` check) |
| Agent frontmatter could hide `tools:`/`permission:` | Agent frontmatter is allow-listed (`description`, `mode`, `model`, `permissions`); any other key is rejected, `mode` is required |
| `main()`, YAML/JSON edge cases untested | 46 guard tests: missing reviewer, unclosed/invalid YAML, duplicate keys (quoted/flow/nested), empty/non-list permissions, broken JSON, non-object config, missing dirs, extra/nested agents, BOM/CRLF, non-UTF-8; 184 backend tests total |
| `VERDICT:` check missed CRLF | `tr -d '\r'` before matching the last non-empty line |
| Live test accepted 400 as "invalid key" | Restored exact `401`; `Settings()` errors fail instead of being skipped |
| `pyyaml` appeared unpinned | It was already in `requirements-dev.txt` (6.0.2); the security job pins the same version |
| 429/5xx behaviour untested | Auth 429/503, PostgREST 429/500/503 and TTL boundary 9.999 s / 10.0 s are covered |
| `read_only=true` matched as a substring; `tools` non-dict skipped | Query string is parsed (`read_only == ["true"]`), MCP must use `https`; non-object `tools` and any value other than literal `false` are rejected |

## Seventh pass (PR #20)

| Finding | Resolution |
|---|---|
| `tools: {bash: "false"}` was treated as disabled | Only literal `false` or `{enabled: false}` disables a tool; strings, numbers, `null`, empty maps and mixed dicts are rejected |
| Case/wildcard tool names bypassed the check | Names are lower-cased and trimmed; `*` is treated as risky |
| Quoted/flow-style duplicate YAML keys were missed by regex | A `SafeLoader` subclass rejects duplicate mapping keys at any style; anchored frontmatter parsing |
| Extra agent files could be loaded by opencode | `main()` scans every `*.md` in the agents dir, requires both reviewers and rejects any other file |
| MCP `http://` was accepted | Scheme must be `https`; `read_only` is case-sensitive |
| TTL 10.0 s boundary not visible in the diff | The test asserts cached at 9.999 s and a refetch at exactly 10.0 s |

## Eighth pass (final, PR #20)

| Finding | Resolution |
|---|---|
| URL authority tricks (`evil.com\@mcp.supabase.com`) | The URL must start with the exact `https://mcp.supabase.com/mcp` prefix; `@`, `\`, whitespace and non-ASCII are rejected |
| Invalid YAML (e.g. bad dates) raised `ValueError` | `ValueError` and `UnicodeDecodeError` are handled as validation problems |
| Nested/flow duplicate keys | The custom loader rejects duplicate and non-scalar keys at any depth; tests cover nested flow maps |
| BOM/CRLF/no trailing newline | Frontmatter regex tolerates BOM, CRLF and EOF; covered by a byte-level test |
| Extra/nested agent files and model spoofing | Nested files are rejected, `*.md` must be an allowed agent, and each reviewer's `model` is pinned to the expected value |
| Repository files could drift from the guard | A smoke test runs the guard against the real `.opencode/agents` and `opencode.json` |
| Workflow self-modification | Accepted residual risk: the PR can edit its own workflow body. Mitigated by `ci-gate`, CODEOWNERS on `.github/` and the owner reviewing workflow diffs; a solo account cannot require a second approval |

- **Branch protection with required approvals/Code Owners**: a solo GitHub
  account cannot approve its own PR. The hard gate is `ci-gate`; CODEOWNERS
  covers `.github/`, `.opencode/`, `opencode.json`, `scripts/` and the app
  paths. Add approvals if a second maintainer joins. The AI review job and the
  permission guard are advisory hardening, not the merge gate.
- **UptimeRobot**: create the external monitor in the dashboard.

## Verdict

The first pass returned `REQUEST_CHANGES` on the untrusted review-workflow
issues; the second pass returned `REQUEST_CHANGES` on the 422 contract and the
weak e2e assertions. All code-level blockers from both passes are closed or
explicitly accepted above; the reviewer is advisory and the owner decides.

