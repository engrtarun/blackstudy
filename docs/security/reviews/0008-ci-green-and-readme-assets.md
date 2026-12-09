# Security Review 0008 — E2E suite repair, Dependabot Bun ecosystem, README assets

- **Change:** Test-only fixes for the profile 404 check, the owner profile header/tab assertions, the BCA-302 search race, and the article delete cleanup; the Dependabot root updater moves from `npm` to `bun`; the README gets the logo and production screenshots.
- **Author / date:** Agent session, 2026-12-09
- **PR / commit:** branch `ci/green-main-and-readme-assets` (not merged)
- **Areas touched:** 7 dependencies
- **New external services / scripts:** none
- **Schema or migration:** none

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PASS | 0 errors, 10 pre-existing warnings in scripts, vendored skills, and unrelated components. |
| `bun run typecheck` | PASS | `tsc --noEmit` completed with no diagnostics. |
| `bun run security:scan` | PASS | 419 files checked, passed. |
| `bun run security:audit` | PASS | `bun audit`: no vulnerabilities across 731 packages. |
| `bun run build` | PASS | `next build` finished and printed the full route table. |
| `bun run test:e2e` | NOT RUN LOCALLY | Project policy: browser E2E runs only in GitHub Actions. The pull request runs the full suite on `ubuntu-latest`. |

## Checklist evidence

| ID | Status | Evidence |
| --- | --- | --- |
| SEC-3.5 | PASS | No route, debug, seed, or test endpoint was added. The only app-adjacent changes are under `tests/e2e`, `docs/assets`, `.github/dependabot.yml`, and `README.md`. |
| SEC-7.1 | PASS | `bun.lock` stays committed and `package.json` is unchanged. |
| SEC-7.2 | PASS | `bun audit` reports no open High or Critical findings. |
| SEC-7.3 | PASS | Dependabot now reads `bun.lock`; CodeQL, dependency review, and the CI gate are unchanged. |
| SEC-7.4 | PASS | No dependency was added or upgraded, so no lifecycle script or trusted dependency changed. |

## Findings

| ID | Severity | Finding | Status | Owner / date |
| --- | --- | --- | --- | --- |
| | | None. | | |

## Residual risk and follow-ups

- [ ] Confirm the first Dependabot run after merge uses the Bun updater (maintainer, after merge).
- [ ] Merge and production deploy stay blocked until the maintainer gives explicit permission, because `DEPLOY_ENABLED=true`.

## Verdict

- [x] Ready to merge — no open Critical/High
- [ ] Blocked — reason:
