# Contributing to BlackStudy

BlackStudy is an open catalog of study material. You do not need to write code
to help. If you know a good notes PDF, a previous-year paper, a lecture series,
or a subject that is missing, open an issue and a maintainer will review it.

## Ways to contribute

| You want to | Do this |
| --- | --- |
| Add a course, subject, or resource | Use the **Add a resource** issue form |
| Suggest a course or university | Use the **Course suggestion** form |
| Report a broken link or a wrong detail | Use the **Bug report** form |
| Propose a feature | Use the **Feature request** form |
| Fix code or docs | Open a pull request |
| Report a security issue | Follow [SECURITY.md](SECURITY.md), not a public issue |

Issue forms are the fastest path for non-developers. A maintainer turns accepted
suggestions into catalog entries or a pull request.

## What we accept

- Links to material that is publicly accessible (university sites, NPTEL,
  open textbooks, official YouTube channels).
- Course and subject metadata: programme, university, semester, code.
- Corrections, better descriptions, and missing chapters.
- Code, tests, documentation, design, and accessibility improvements.

## What we do not accept

- Re-uploaded copyrighted PDFs or paywalled content. Link to the source.
- Personal data: phone numbers, private emails, roll numbers, addresses.
- Content that is illegal, hateful, or designed to harass.
- SEO spam, affiliate links, or unrelated promotions.
- Bulk AI-generated entries with no source and no review.

Read [docs/CONTENT-POLICY.md](docs/CONTENT-POLICY.md) before suggesting material.

## Suggesting material

Include as much of this as you know:

1. Programme and university (for example, BCA, Guru Gobind Singh Indraprastha
   University).
2. Semester and subject, with the subject code if available.
3. Resource type: notes, previous-year paper, video, or reference.
4. A direct, publicly accessible URL.
5. The chapter/topic it covers, and why it is useful.
6. Your display name if you want credit in the catalog.

A maintainer checks the link, the source, and the copyright position before it
is published. Pending suggestions do not appear in the library.

## Development setup

Requirements: Bun 1.4+, Node 24+, and a Cloudflare account only when deploying.
Local D1 is emulated; no cloud account is needed for development.

```bash
bun install
cp .dev.vars.example .dev.vars
bun run db:migrate:local
bun run db:seed:local
bun run dev
```

Read `AGENTS.md` and `docs/security/security-checklist.md` before changing code.

## Pull requests

1. Open an issue first for anything larger than a typo.
2. Branch from `main`: `feat/catalog-filters`, `fix/mobile-nav`, `docs/contributing`.
3. Keep the change focused. One concern per pull request.
4. Use conventional commit subjects in English:
   `feat(library): add semester filter`, `fix(auth): reject expired admin cookie`.
   The body explains **why**, not a line-by-line replay of the diff.
5. Run the verification gate:

   ```bash
   bun run verify
   bun run test:e2e   # when UI or forms change
   ```

6. Complete the security section of the pull request template and add
   `docs/security/reviews/NNNN-short-name.md` when the change touches auth,
   data, forms, dependencies, or deployment.
7. Include screenshots for visual changes at 390px and 1440px.

A maintainer reviews within a few days. Reviews are about the change, not the
person. If a review comment is unclear, ask for clarification instead of
guessing.

## Code conventions

- TypeScript strict; no `any` unless the boundary genuinely requires it.
- Server Components by default. Add `"use client"` only for interaction.
- Validate at the server boundary with Zod; the client copy is for UX.
- Reuse `src/components/ui` primitives instead of one-off styles.
- Comments explain **why** a non-obvious decision exists, not what the next line
  does. Delete commented-out code.
- Keep user-facing copy plain and specific. No lorem ipsum.
- Respect `prefers-reduced-motion`.

## Content and code licensing

Code is MIT. Submitted metadata is published under CC BY-SA 4.0. Linked study
material remains the property of its author or institution. By contributing you
confirm you have the right to share the link and the description.

## Community

Be decent. Read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Harassment, spam, and
bad-faith reviews are removed.
