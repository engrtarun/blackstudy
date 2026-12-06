<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Production constraints

- **Production budget: ₹0.** Do not add paid services, paid plans, paid SMS/email
  credits, or anything that needs a card. Free tiers only.
- Phone SMS OTP is not a ₹0 feature in India: TRAI/DLT registration and a
  per-SMS gateway are both paid. The zero-cost verification path is **Gmail OTP
  through the existing Brevo free tier**.
- If a requirement genuinely needs paid infrastructure, stop and ask. Do not
  silently pick a paid provider or assume a trial credit is a budget.
- Current decision record: `docs/security/phone-verification.md`.

## E2E Testing Policy (GitHub Actions Only)

- **Do NOT run E2E tests locally** (`bun run test:e2e`, `bunx playwright test`)
  on this device unless the user explicitly asks for a local browser test run.
- Heavy browser/dev-server E2E suites must run in **GitHub Actions**
  (`.github/workflows/ci.yml` -> `e2e` job on `ubuntu-latest`) via pull requests,
  `workflow_dispatch`, or `deploy.yml` on `main`.
- Keep local verification lightweight: `bun run lint`, `bun run typecheck`,
  `bun run security:scan`, `bun run security:audit`, and `bun run build` /
  `bunx opennextjs-cloudflare build` when verifying build changes.
