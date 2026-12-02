# Security documentation

This folder follows the structure used by production codebases: a policy at the
repository root, a threat model, an enforceable checklist, immutable review
records, and the external reference that informed the process.

| File | Purpose |
| --- | --- |
| [`../../SECURITY.md`](../../SECURITY.md) | Reporting, secret storage, non-negotiables |
| [`threat-model.md`](threat-model.md) | Assets, actors, trust boundaries, abuse cases |
| [`security-checklist.md`](security-checklist.md) | The rulebook every change is tested against |
| [`change-review-template.md`](change-review-template.md) | Per-change evidence form |
| [`reviews/`](reviews/) | Completed reviews, one file per change |
| [`references/`](references/) | Source material, kept for auditability |

## How a review flows

```
change -> classify areas -> run `bun run verify`
       -> fill reviews/NNNN-name.md -> PR security section
       -> CI (lint, types, audit, scan, build, e2e)
       -> merge -> deploy -> post-deploy smoke test
```

The checklist is intentionally stricter than the current feature set. Items
that do not apply are marked `N/A` with one line explaining why — never left
blank.

## What is committed and what is not

- **Committed:** this folder, the checklist, the template, completed reviews
  with masked evidence, and the reference PDF.
- **Not committed:** `AUDIT.md` (local working report, git-ignored), raw logs
  that contain personal data, and any value copied from `.dev.vars`.

## Updating the rulebook

A new feature that introduces a new class of risk (accounts, uploads, payments,
AI, email) must add checks **before** implementation, not after. Update the
checklist in the same pull request as the threat-model change, and note the
source of the new rule.
