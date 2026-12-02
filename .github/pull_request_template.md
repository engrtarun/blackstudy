## What changed

<!-- One paragraph. Link the issue/PR. -->

## Screenshots / recordings

<!-- For UI changes: before + after, desktop and 390px mobile. -->

## Checks

- [ ] `bun run verify` passes locally
- [ ] `bun run test:e2e` passes (UI/forms changed)
- [ ] Tested at 390px, 768px, 1024px, 1440px
- [ ] Keyboard-only pass on new controls
- [ ] No new console errors

## Security

- Areas touched (see `docs/security/security-checklist.md`):
- [ ] `docs/security/reviews/NNNN-*.md` completed
- [ ] No secrets, raw IPs, or personal data added
- [ ] Writes validated on the server with Zod
- [ ] New links/URLs validated; no raw HTML
- [ ] Auth/moderation checked server-side (if touched)
- [ ] Dependency/lockfile change reviewed
- [ ] No open Critical/High findings

## Deployment notes

<!-- Migrations, new env vars/secrets, Cloudflare bindings, rollback. -->
