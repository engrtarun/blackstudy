# Security change review - 0010

- **Change:** Add a SolidJS face-unlock panel that calls the existing WebAuthn diary unlock actions; no camera capture and no new credential storage.
- **Author / date:** OpenCode agent, 2026-12-14
- **PR / commit:** branch `feat/seo-audit-fixes` (uncommitted at review time)
- **Areas touched:** 1 secrets (review only), 5 input/output, 7 dependencies and supply chain, 8 deployment/configuration, 9 cost and code health, 10 privacy.
- **New external services / scripts:** none. `@simplewebauthn/browser` was already a dependency; `solid-js`, `@solidjs/web`, `@solidjs/babel-plugin`, `babel-loader` and `@babel/core` are new local build/runtime packages.
- **Schema or migration:** none. No biometric image or template is stored by this change.

## Gate results

| Command | Result | Evidence |
| --- | --- | --- |
| `bun run lint` | PASS | Final targeted `bunx eslint` on changed TS/TSX/JSX and `next.config.ts`: exit 0. Full `bun run lint` has 9 pre-existing warnings in unrelated files, 0 errors. |
| `bun run typecheck` | PASS | `tsc --noEmit` exit 0 after the Turbopack rule was added. |
| `bun run security:scan` | PASS | `545 files checked`, passed; four pre-existing warnings about the public `NEXT_PUBLIC_GIPHY_API_KEY`. |
| `bun run security:audit` | PASS | `No vulnerabilities found (checked 777 packages)`. |
| `bun run build` | PASS | Final `bun run build` exited 0 with the Solid Babel rule and `turbopackUseBuiltinBabel: false`; route manifest includes `/diary/unlock`. |
| `bun run test:e2e` | N/A | E2E suites are CI-only in this repo (AGENTS.md). A scoped Playwright probe was run locally instead; see the manual checks below. |

## Checklist evidence

| ID | Status | Evidence (file:line, command, or manual test) |
| --- | --- | --- |
| SEC-1.1 | PASS | No `NEXT_PUBLIC_*` added. `security:scan` output lists only the pre-existing Giphy key warnings. |
| SEC-1.2 | PASS | `.gitignore` still ignores `.dev.vars` and `.env*`; no env file touched. |
| SEC-1.3 | PASS | No credential or secret literal added; the Solid island calls `startBiometricUnlock` / `finishBiometricUnlockAction` only. |
| SEC-1.4 | PASS | No `console.*` in `src/components/diary/solid/face-unlock.jsx` or the React host. |
| SEC-2.1 | N/A | No admin page or admin action changed. |
| SEC-2.2 | N/A | No admin bootstrap changed. |
| SEC-2.3 | N/A | No admin password code changed. |
| SEC-2.4 | N/A | No admin cookie changed. |
| SEC-2.5 | N/A | No admin login changed. |
| SEC-3.1 | N/A | No public content field changed. |
| SEC-3.2 | N/A | No contribution flow changed. |
| SEC-3.4 | N/A | No admin Server Action changed. |
| SEC-4.1 | N/A | No SQL or query changed. |
| SEC-5.1 | PASS | The island sends no user-written text. The WebAuthn response goes to the unchanged Zod/verification path in `src/lib/actions/diary-biometric.ts`; rejection messages are surfaced in the island. |
| SEC-5.2 | PASS | No `dangerouslySetInnerHTML`, `innerHTML`, or `eval` in the new files; `security:scan` passed. |
| SEC-5.6 | PASS | Device errors are mapped to short generic messages in `face-unlock.jsx`; no stack trace or path rendered. |
| SEC-6.7 | PASS | Both actions called by the island already run `assertSameOrigin()` (`src/lib/actions/diary-biometric.ts`); no new unauthenticated endpoint. |
| SEC-7.1 | PASS | `bun.lock` updated by `bun add`; `package.json` records the five new packages. |
| SEC-7.2 | PASS | `bun run security:audit`: no vulnerabilities in 777 packages. |
| SEC-8.1 | PASS | `next.config.ts` Permissions-Policy still contains `camera=()`; no camera permission was added. CSP unchanged (report-only). |
| SEC-9.1 | PASS | No new polling loop. The breathing animation is CSS and stops under `prefers-reduced-motion`. |
| SEC-10.2 | PASS | No face image, template, or raw IP is collected; the frame is an inline SVG illustration and server-side WebAuthn data is unchanged. |

## Manual checks

- Local Playwright at 390x844: the Solid island mounts (`[data-solid-face-unlock] .face-unlock` = 1), the frame is `data-scanning="false"`, and `document.documentElement.scrollWidth === window.innerWidth` (no horizontal scroll).
- After clicking *Unlock with face*: the frame flips to `data-scanning="true"` and the button copy becomes `Scanning…`, proving the Solid signal path runs. The device prompt is owned by the OS; headless Chromium has no authenticator, so the actual successful unlock is `CAN'T VERIFY` locally.
- The preview credential row in local D1 is labelled `preview-face-unlock-0001` and holds `preview-only-not-a-real-key`. It exists only in local D1 to expose the UI and is not a usable authenticator. Remote D1 was not touched.

## Findings

| ID | Severity | Finding | Status | Owner / date |
| --- | --- | --- | --- | --- |
| | | none | | |

## Residual risk and follow-ups

- [ ] Real Face ID / Windows Hello success path needs a device with a registered passkey; verify manually on macOS and Windows before merge. Owner: maintainer, 2026-12-15.
- [ ] Remove the local preview credential row from local D1 after the UI review; it was never applied remotely. Owner: agent, 2026-12-14.

## Verdict

- [x] Ready to merge - no open Critical/High
- [ ] Blocked - reason:
