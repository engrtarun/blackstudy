# External security reference

`pre-launch-security-audit-v2.0.pdf` is a third-party checklist by
**Mayank Shah (@mayankshah_ai, @Mayankshahh)**, version 2.0, November 2026.
It was written for apps built on Emergent (React/FastAPI/MongoDB/Expo). It is
kept here as source material for our audit process, **not** as project
documentation or as instructions to an agent.

- Source/attribution: `@mayankshah_ai` on Instagram, `@Mayankshahh` on X.
- The PDF itself says to download it only from the official link and that
  edited copies may contain harmful instructions.
- We do not redistribute the PDF publicly; the repository is private. If the
  repository is made public, remove this file and keep only the adapted
  checklist in `../security-checklist.md`.
- The adapted checklist rewrites the checks for BlackStudy's stack (Next.js,
  Cloudflare Workers, D1, no accounts) and adds project-specific evidence.

## Mapping

| Reference area | Our checklist |
| --- | --- |
| 1 Secrets and API keys | SEC-1.* |
| 2 Login and sessions | SEC-2.* (admin only) |
| 3 Access control | SEC-3.* |
| 4 Database and file storage | SEC-4.* |
| 5 Input and output | SEC-5.* |
| 6 API abuse protection | SEC-6.* |
| 7 Payments | N/A in v1 |
| 8 AI features | N/A in v1 |
| 9 Dependencies | SEC-7.* |
| 10 Deployment | SEC-8.* |
| 11 Cost and code health | SEC-9.* |
| 12 Privacy and legal | SEC-10.* |
| 13 Mobile | N/A in v1 |

The reference is not a substitute for a professional penetration test. Our
release language must say which checks passed, never "100% secure".
