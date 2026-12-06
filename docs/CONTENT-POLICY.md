# Content policy

BlackStudy is an index, not a warehouse. The repository stores links and short
descriptions. It does not re-host notes, textbooks, or question papers unless
the license clearly allows it.

## What can be linked

- Official university syllabus and question-paper pages.
- Open textbooks and open courseware (NPTEL, MIT OCW, OpenStax, NCERT).
- Official YouTube channels and lecture playlists.
- Notes published by the author with permission to share.
- Reference documentation (MDN, Python docs, PostgreSQL docs).

## What must not be uploaded or linked

- Paywalled or login-only material, or links that bypass a paywall.
- Scanned textbooks you do not own the rights to distribute.
- Personal data: roll numbers, phone numbers, private email threads, addresses.
- Malware, shortened URLs that hide their destination, or affiliate links.
- Content that violates a university's examination rules.

## Attribution

Every entry names the contributor and, where possible, the original author or
institution. A link does not transfer ownership. If the source asks for
attribution or a specific license, record it in the description.

## Takedown

If you own material linked here and want it removed, open a private report with
the URL and proof of ownership. We remove or replace the link within a
reasonable period and record the change. Repeated bad-faith reports are ignored.

## Review

Suggestions are reviewed by a maintainer before publication. The check covers:
the link works, the source is identifiable, the material matches the subject,
and the copyright position is acceptable. "It was on WhatsApp" is not a source.

## Link health checks

Maintainers can run a manual link check from `/admin/seo`. It fetches only the
headers of a linked page (the body is cancelled immediately), follows at most
four validated redirects, and records one of `working`, `redirected` or
`unavailable`. Only a 404 or 410 is treated as unavailable; an auth wall, rate
limit, server error or timeout is inconclusive and does not overwrite an earlier
status. The check never fetches private addresses, credentials in URLs or
non-web ports.

## AI crawlers and model training

Search and user-requested fetch crawlers (Googlebot, Bingbot, OAI-SearchBot,
ChatGPT-User, PerplexityBot/User, Claude-SearchBot/User) may read public pages.
Crawlers that build model-training corpora (GPTBot, ClaudeBot, Google-Extended,
CCBot, Applebot-Extended, Bytespider, meta-externalagent) are **disallowed** by
default in `src/app/robots.ts`.

Training stays opt-in through `AI_TRAINING_CRAWLERS=allow`. Do not set it until
the maintainer records a licensing decision here: which content is included,
whether user-authored articles are included, how attribution is expected, and
how a takedown request is handled. The default must remain disallow if that
decision is missing.

## License of catalog metadata

Descriptions and catalog metadata contributed to BlackStudy are published under
CC BY-SA 4.0. The source code is MIT. Linked material keeps its original license.
