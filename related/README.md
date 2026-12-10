# related/

The six repositories owned by the [`blackstudy`](https://github.com/blackstudy)
GitHub account, mounted here as git submodules. They are siblings of this app,
not dependencies: nothing under `related/` is imported, built, linted or
type-checked from this repository, and the site never reads them back.

They live here so one clone shows the whole project - the app plus every
archive it feeds - instead of requiring six separate lookups.

| Submodule | What it holds | How it gets content |
| --- | --- | --- |
| [`blackstudy-resources`](https://github.com/blackstudy/blackstudy-resources) | CDN manifests (subjects, index, schema) served through jsDelivr | `bun run sync:cdn` |
| [`blackstudy-pdfs`](https://github.com/blackstudy/blackstudy-pdfs) | Approved contribution and exam PDFs | `bun run sync:pdfs` |
| [`blackstudy-articles`](https://github.com/blackstudy/blackstudy-articles) | Published articles as markdown with full frontmatter | `bun run sync:articles` |
| [`blackstudy-ebooksHUB`](https://github.com/blackstudy/blackstudy-ebooksHUB) | Published ebooks as markdown; empty until the ebooks feature ships | `bun run sync:ebooks` |
| [`blackstudy-diary`](https://github.com/blackstudy/blackstudy-diary) | Exported diary entries with the format rules in `RULES.md` | manual export |
| [`blackstudy-ebooks`](https://github.com/blackstudy/blackstudy-ebooks) | The standalone ebook app (landing page, health check) | its own repo |

## Rules

1. **A submodule is a pinned snapshot.** The archive repos receive commits
   every six hours from the Sync CDN workflow, so these pointers go stale by
   design. Move one forward deliberately:

   ```bash
   git submodule update --remote --merge
   git add related/
   git commit -m "Point the archives at their latest state"
   ```

2. **CI never fetches them.** `actions/checkout` runs without
   `submodules: true`, so the directories are empty in every workflow. A
   broken archive cannot break this repository's build.

3. **They are excluded from this repo's checks.** `tsconfig.json` drops
   `related` from `include`, and `eslint.config.mjs` ignores `related/**` -
   each sibling has its own lint and type configuration.

4. **No credentials in `.gitmodules`.** Every URL is HTTPS against a public
   repository, so a plain `git clone --recurse-submodules` works for anyone
   without a deploy key.

Design notes for the lanes themselves: `docs/cdn-sync.md` in this repository.
