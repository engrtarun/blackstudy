# Local development container. Production runs on Cloudflare Workers via
# `bun run deploy` — this image exists so contributors and CI can run the
# app (including a real, local D1) without installing bun, wrangler and
# node_modules toolchains on the host.
FROM oven/bun:1.4.4 AS base
WORKDIR /app
# Cached dependency layer: only re-installs when the manifest changes.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .

FROM base AS dev
EXPOSE 3000
# Migrations and seed are idempotent (OR IGNORE / migration ledger), so a
# restart re-runs them safely against the volume-mounted D1 state.
CMD ["sh", "-c", "bun run db:migrate:local && bun run db:seed:local && bun run dev --hostname 0.0.0.0"]

FROM base AS test
# Lint, types, security gates, and the Playwright suite against the dev
# server started by playwright.config.ts.
CMD ["sh", "-c", "bun run verify && bun run test:e2e"]
