# Security change review — 0002

- **Change:** Exams schedule page, first-party PDF viewer, and ICS export
- **Author / date:** main agent, 2026-12-02
- **PR / commit:** pending (uncommitted working tree)
- **Areas touched:** 3 (access — static public content), 5 (input — none accepted), 8 (deploy — CSP header), 9 (cost — none), 10 (privacy — no new data collection)
- **New external services / scripts:** none. pdf.js comes from `node_modules`, worker served same-origin. No CDN, no analytics.
- **Schema or migration:** none. Schedule is typed constants in `src/data/exams.ts`; PDF is a static asset in `public/exams/`.

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PASS | exit 0, 2026-12-02 |
| `bun run typecheck` | PASS | `tsc --noEmit` clean |
| `bun run security:scan` | PASS | 83 files; only pre-existing X-Forwarded-For WARN (false positive — `src/lib/security.ts:163` documents that the header is ignored in favour of `cf-connecting-ip`) |
| `bun run security:audit` | PASS | `bun audit`: no vulnerabilities (717 packages) |
| `bun run build` | PASS | `/exams` static, `/exams/calendar` dynamic |
| `bun run test:e2e` | PASS | 10/10 on mobile + desktop Chromium, 2026-12-02 |

## Checklist evidence

| ID | Status | Evidence (file:line, command, or manual test) |
| --- | --- | --- |
| SEC-5.1 | PASS | No new server input. `/exams/calendar` takes no parameters (GET only). |
| SEC-5.2 | PASS | No `dangerouslySetInnerHTML`; PDF text/annotation layers disabled in `src/components/pdf-viewer.tsx`. |
| SEC-5.3 | PASS | PDF href comes from `examDocuments` constant, not user input. |
| SEC-5.6 | PASS | PDF load failure renders a generic message plus a download link (`pdf-viewer.tsx` error branch). |
| SEC-5.8 | PASS | `options={{ enableXfa: false }}` (pdf.js v6 has no eval path; scripting stays off by default). Worker via `new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url)` — same-origin. CSP gained `worker-src 'self' blob:` in `next.config.ts`. Asset sha256 pinned in `src/data/exams.ts` and displayed on the page. |
| SEC-5.9 | PASS | Download: `<a href="/exams/bca-iii-dec-2026.pdf" download>`. ICS route sets `Content-Disposition: attachment` and `X-Content-Type-Options: nosniff`. No path segment is user-controlled. |
| SEC-6.1 | PASS | Route is static/GET-only; no write endpoint, no rate-limit surface. |
| SEC-10.1 | PASS | No cookies, no storage writes, no third-party requests introduced. The viewer's `window.history.replaceState` writes only `#page=N`. |

## Findings

| ID | Severity | Finding | Status | Owner / date |
| --- | --- | --- | --- | --- |
| — | — | none | — | — |

## Residual risk and follow-ups

- [ ] Add a Playwright test that loads `/exams` and asserts the schedule table and PDF canvas render — main agent, before first production deploy.
- [ ] When the real production origin is known, re-check the ICS `URL:` field matches it (derived from `request.url` at runtime).

## Verdict

- [x] Ready to merge — no open Critical/High
- [ ] Blocked — reason:
