# Independent AI review — production-ready branch

**Models:** QA — Claude Haiku 5.5 (`anthropic/claude-haiku-5.5`); code review —
GLM-5.4 (`z-ai/glm-5.4`) via polza.ai.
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

## Remaining items (owner-only)

- **Branch protection with required approvals/Code Owners**: a solo GitHub
  account cannot approve its own PR. The hard gate is `ci-gate`; CODEOWNERS
  documents sensitive paths. Add approvals if a second maintainer joins.
- **`ci-green.png`**: must be captured after the first green GitHub Actions run
  and uncommented in `README.md`.
- **UptimeRobot**: create the external monitor in the dashboard.
- **Vercel git integration**: disable the GitLab auto-deploy so only the
  GitHub Actions `deploy` job controls production.

## Verdict

`REQUEST_CHANGES` at the time of the last automated pass; all code-level
findings are closed. The remaining items are external setup and require the
repository owner. The reviewer is advisory; the owner decides.
