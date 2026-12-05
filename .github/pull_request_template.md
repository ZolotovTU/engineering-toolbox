## Summary

<!-- What changed and why. Link the phase/issue. -->

## Verification

- [ ] `npm run check`
- [ ] `cd backend && python -m pytest -q`
- [ ] `python -m pytest tests/e2e -q` (or live suite)
- [ ] Security scans are green
- [ ] Production smoke after deploy

## Risk

<!-- Data migrations, env vars, rollback plan, user-visible changes. -->

## Checklist

- [ ] Tests cover error paths and boundaries, not only the happy path
- [ ] No secrets, tokens or service keys in the diff
- [ ] AI review comment read and resolved
- [ ] `ci-gate` is green
- [ ] README/RUNBOOK updated when behaviour or operations changed
