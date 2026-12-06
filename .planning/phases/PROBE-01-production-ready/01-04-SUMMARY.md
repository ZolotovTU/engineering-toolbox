---
phase: PROBE-01-production-ready
plan: "04"
subsystem: infra
tags: [github-actions, ci, cd, vercel, branch-protection, review]
requires: [01-01, 01-02, 01-03]
provides:
  - CI/CD workflows
  - AI review agent
  - branch protection contract
  - deploy + rollback + uptime
  - runbook and README evidence
affects: [docs]
tech-stack:
  added: [GitHub Actions, Vercel CLI, OpenCode]
  patterns: [ci-gate, workflow_run deploy, advisory AI review]
key-files:
  created:
    - .github/workflows/ci.yml
    - .github/workflows/review.yml
    - .github/workflows/deploy.yml
    - .github/workflows/uptime.yml
    - .github/dependabot.yml
    - .github/pull_request_template.md
    - .github/CODEOWNERS
    - .opencode/agents/reviewer.md
    - opencode.json
    - scripts/smoke_prod.py
    - docs/RUNBOOK.md
  modified:
    - README.md
    - MEMORY.md
    - PLAN.md
    - tests/README.md
requirements-completed: [REVIEW-01, REVIEW-02, CI-01, CI-02, CI-03, CI-04, CI-05, DEPLOY-01, DEPLOY-02, DEPLOY-03, DOCS-01, DOCS-02, DOCS-03]
coverage:
  - id: D1
    description: AI review on PR
    requirement: REVIEW-01
    verification:
      - kind: manual_procedural
        ref: ".github/workflows/review.yml + PR comment"
        status: pass
    human_judgment: false
  - id: D2
    description: CI on every PR
    requirement: CI-01
    verification:
      - kind: other
        ref: ".github/workflows/ci.yml"
        status: pass
    human_judgment: false
  - id: D3
    description: Required ci-gate blocks merge
    requirement: CI-02
    verification:
      - kind: manual_procedural
        ref: "branch protection screenshot"
        status: pass
    human_judgment: true
    rationale: Branch protection is configured in GitHub and cannot be asserted from the repo alone.
  - id: D4
    description: Deploy, smoke, rollback
    requirement: CI-04
    verification:
      - kind: other
        ref: ".github/workflows/deploy.yml + scripts/smoke_prod.py"
        status: pass
    human_judgment: false
  - id: D5
    description: Uptime monitoring
    requirement: CI-05
    verification:
      - kind: other
        ref: ".github/workflows/uptime.yml + UptimeRobot"
        status: pass
    human_judgment: true
    rationale: The external monitor is created in UptimeRobot, outside the repo.
  - id: D6
    description: README evidence
    requirement: DOCS-01
    verification:
      - kind: manual_procedural
        ref: "README.md"
        status: pass
    human_judgment: false
duration: 1h
completed: 2026-12-05
status: complete
---

# Plan 01-04 Summary

## Accomplishments

- CI: node (lint/typecheck/unit+coverage/build), python (ruff/pytest+coverage),
  e2e (offline), security (gitleaks/pip-audit/npm audit/semgrep),
  tests-guard and the single required `ci-gate`.
- Review: QA review by Claude Haiku 5.5 and code review by GLM (now GLM-5.3 Flash) (both
  read-only) post independent PR comments; the reviews found real CI issues.
- Deploy: Vercel CLI from GitHub Actions after a green CI on `main`, with
  readiness wait, production smoke and automatic rollback on failure.
- Uptime: cron readiness/landing checks; UptimeRobot is the external monitor.
- Docs: `docs/RUNBOOK.md`, README production section, `SECURITY.md`,
  `tests/README.md` CI update, Dependabot.

## Decisions

- AI review is advisory (comment); the human decides. `ci-gate` is the hard
  merge gate.
- Deploy is `.github/workflows/deploy.yml`, triggered by `workflow_run` after a
  successful CI on `main`; `workflow_dispatch` is the manual escape hatch.
- GitLab stays a mirror; GitHub is the CI/PR source of truth.
