# Security policy

## Supported versions

The `main` branch is the supported production line. Every production release
is built and deployed by GitHub Actions after a green CI run; Git-based preview
deployments are disabled, so build any branch locally before publishing it.

## Reporting a vulnerability

Do not open a public issue for a security problem. Use GitHub private
vulnerability reporting (Security → Report a vulnerability) or contact the
repository owner directly. Include:

- affected route or component;
- reproduction steps or a proof-of-concept request;
- impact and any known mitigation.

You should receive an initial response within 7 days.

## Scope

In scope:

- `https://engineering-toolbox-livid.vercel.app` and `/api/*`;
- the Next.js frontend, FastAPI backend and Supabase RLS policies;
- CI workflows and deployment configuration.

Out of scope:

- findings that require a compromised Supabase service key;
- denial-of-service volumes beyond Vercel's platform limits;
- social engineering and physical access.

## Security controls

See `docs/security-audit.md` for the OWASP review, dependency audit and accepted
risks. CI runs gitleaks, pip-audit, npm audit and semgrep on every pull request.
