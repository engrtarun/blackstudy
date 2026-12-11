# Article embeds — work session log (2026-12-10)

Task: article editor/renderer me audio, video (mp4/webm), image, GIF, YouTube link
aur YouTube iframe embed code support karna — parser → Tiptap JSON → renderer → CSP.

## Proof controls (user requirement)

| Control | Evidence |
|---|---|
| Timebox (`timeboxed-work`) | id `blackstudy-embed-fix`, deadline `2026-12-10 23:11:23 IST`, state `%TEMP%\opencode\timebox\blackstudy-embed-fix\state.json` |
| TODO (`todo-tracker`) | `TODO.md` high-priority entry, added 2026-12-10 |
| 12-min webfetch (`web-fetch`) | automation `aut_260a1de2c001SrzBDLoDugZE0j`, every 12 min, first due 21:27 IST, expires 23:15 IST; manual fetches logged below |

## Webfetch log (IST)

- 21:15 — MDN `<audio>` — https://developer.mozilla.org/en-US/docs/Web/HTML/Element/audio — `controls` + `preload="metadata"`; plain playback needs no CORS flag.
- 21:15 — MDN `<video>` — https://developer.mozilla.org/en-US/docs/Web/HTML/Element/video — `controls`, `playsInline`, `preload="metadata"`; correct MIME type on the host matters.
- 21:28 — MDN media containers — https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Formats/Containers — MP4 + WebM + MP3/Ogg/WAV are the broadly supported web containers; native `<audio>`/`<video>` can use them directly, which is why the parser now maps extensions to native players.
- 21:40 — YouTube IFrame player parameters — https://developers.google.com/youtube/player_parameters — embeds need a ≥200×200 viewport (16:9 at least 480×270) and `playsinline=1` keeps iOS playback inline, matching the renderer's responsive `aspect-video` iframe.
- 21:51 — Next.js CSP guide — https://nextjs.org/docs/app/guides/content-security-policy — for non-nonce apps the CSP belongs in `next.config` `headers()`, and `media-src` is the directive that governs native `<audio>`/`<video>`; confirms the `media-src 'self' https: blob:` addition is the right hook (policy stays Report-Only as documented in `next.config.ts`).
- 22:04 — Tiptap custom-extension page — https://tiptap.dev/docs/editor/extensions/custom-extensions/create-new-extension — **fetch failed (404)**; logged per checkpoint rule, next source fetched instead.
- 22:04 — OWASP XSS Prevention Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html — untrusted values placed in `src`/`href` attributes must be allowlisted and must never accept `javascript:`/`data:` URLs; the media sanitizers already enforce http(s) + extension allowlists, so paste-time and save-time validation match this rule.
- 22:04 — Tiptap React node views — https://tiptap.dev/docs/editor/extensions/custom-extensions/node-views/react — `ReactNodeViewRenderer` + `addNodeView()` is the supported way to render interactive React UI inside the editor; confirms the current split (editor stores sanitized JSON, `tiptap-renderer` draws players) needs no custom node view until in-editor playback is wanted.
- 22:22 — Tiptap custom extensions index — https://tiptap.dev/docs/editor/extensions/custom-extensions.md — custom nodes/marks are the documented way to add content types, and the correct "create new" slug is `/create-new` (the earlier `/create-new-extension` URL was a 404); the `audio`/`videoFile` nodes follow the same schema-with-attrs pattern, so the parser/sanitizer contract is the only integration point.
- 22:27 — MDN `<iframe>` — https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe — `title` is mandatory for assistive tech, `loading="lazy"` defers off-screen embeds, and `referrerpolicy` defaults to `strict-origin-when-cross-origin`; the renderer already sets the first two, so no change needed and no new referrer leak.
- 22:40 — MDN CSP `media-src` — https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/media-src — `media-src` governs `<audio>`, `<video>` and `<track>` and falls back to `default-src` when absent; with our `default-src 'self'`, omitting it would block every external MP3/MP4, confirming the directive is load-bearing rather than cosmetic.
- 22:51 — YouTube "Embed videos & playlists" — https://support.google.com/youtube/answer/171780?hl=en — privacy-enhanced mode is exactly `youtube-nocookie.com`, and YouTube now **requires a HTTP Referer**; a missing referrer blocks playback with error 153. The article renderer's default already sends it, but the diary embed had `referrerPolicy="no-referrer"`, which would break diary YouTube playback.
- 23:04 — Cloudflare Workers startup limits (via the docs search index, `Worker startup time`) — https://developers.cloudflare.com/workers/platform/limits/ — the startup budget is **1 second** to parse and run global scope, and exceeding it returns exactly `Script startup exceeded CPU time limit` (error 10021). Upload reported 391 ms startup, well under the limit, so the failed validation was a transient cold-start measurement; the retry succeeded with an unchanged bundle. Lesson: keep heavy work out of module scope so future embed/parser additions do not push startup over 1 s.

## New request added mid-session (2026-12-10)

User reported the cover cropper is unusable on PC and mobile and asked for a
GitHub-quality image tool reused across DP, article cover, inline images and
diary covers. Tracked in `TODO.md` as a high-priority item; research below.

## Baseline probe (before fix)

- image `.jpg` bare URL → bookmark card
- `.gif` bare URL → bookmark card
- `.mp3` bare URL → bookmark card
- `.mp4` bare URL → bookmark card
- single-line YouTube `<iframe>` embed code → paragraph text (link mangled with trailing `%22`)
- `youtube.com/watch?v=` link → video iframe (already worked)

## Code changes

### 1. Article embeds (parser → Tiptap → renderer → CSP)

- `src/lib/article-markdown.ts` — audio/video/image/GIF extension sets, URL sanitizers for each media type, iframe `src` extraction, `classifyMediaUrl()` (video → audio → video file → image → bookmark); YouTube embeds now normalize to `youtube-nocookie.com/embed/<id>?playsinline=1&rel=0`.
- `src/lib/tiptap-doc.ts` — `audio` + `videoFile` nodes, bare-URL classification, single-line iframe collapse, media paragraph breaks, server-side sanitization for both new node types.
- `src/components/tiptap-renderer.tsx` — native `<audio controls preload="metadata">` and `<video controls playsInline preload="metadata">`.
- `src/components/forms/article-editor.tsx` — paste/drop auto-embed, iframe normalization to `youtube-nocookie.com/embed/<id>`, fixed video-ref bugs, clearer Video/Audio panel.
- `next.config.ts` — CSP `media-src 'self' https: blob:`.

### 2. Search-based article media picker (no API keys, ₹0)

- `src/lib/media-search.ts` — Openverse primary + Wikimedia Commons fallback, query normalization, URL safety, credit builder, 24-result cap. Commons GIF results insert the original animated file because MediaWiki thumbnails are static frames; photo results keep the 1280 px thumbnail.
- `src/app/api/media/search/route.ts` — auth-gated, 2-char minimum, photo/GIF kinds, rate limit 60/hour, 9 s timeout, 502 on provider failure.
- `src/components/forms/article-media-picker.tsx` — native `<dialog>` modal, debounced query, Photos/GIFs tabs, responsive grid, credits, loading/error/empty states; inserts `![alt](url "credit")` at the cursor.
- Toolbar button: **Find image / GIF** in `article-editor.tsx`.

### 3. Universal image editor (new request, 21:40 IST)

Problem: old cover tool was slider-only and unusable on PC/mobile. Research
(see GitHub/npm checks below) picked **react-easy-crop 6.2.5** — MIT, 275 KB
unpacked, only `normalize-wheel`, React ≥16.4 peer (works on React 19), touch,
pinch, wheel, keyboard and rotation built in. No API key, no paid tier.

- `src/lib/image-crop.ts` — rotation bounding-box math, canvas crop + downscale, WebP with JPEG fallback, horizontal flip via canvas, MIME → extension.
- `src/components/media/image-editor-dialog.tsx` — one reusable full-screen-on-mobile dialog: drag/pinch crop, aspect presets (Original/16:9/4:3/1:1), zoom slider, rotate ±90°, flip, reset, live output-size hint, save-as-WebP.
- Wired everywhere a photo is picked:
  - `avatar-uploader.tsx` — square DP (primary + secondary), 640 px.
  - `article-cover-manager.tsx` — hero/gallery covers, 16:9 default, 1600 px; old per-cover focus/zoom panel removed.
  - `article-editor.tsx` — inline article images, Original default, 1600 px.
  - `diary-cover-field.tsx` + `diary/page.tsx` — diary book cover, 16:9 default, 1400 px, stays under the 900 KB server cap via DataTransfer file replacement.
- GIFs bypass canvas cropping at every entry point so animation is never flattened.

### 4. Follow-up fixes from checkpoint research (22:05 IST)

- YouTube embed URLs are now idempotent: re-sanitizing an already-normalized `?playsinline=1&rel=0` URL returns the same string, and trailing slashes after `/embed/<id>/` no longer drop the embed. Covered by a regression test.
- Wikimedia Commons GIF results now insert the original animated file; the 1280 px thumbnail is only the grid preview, so picking a GIF no longer produces a still frame.
- Markdown image lines now accept one level of balanced parentheses in the URL, so Commons filenames like `Foo_(bar).jpg` survive paste, save, autosave and render. The same matcher is shared by the block parser and the Markdown→Tiptap converter.
- YouTube embeds now set `referrerPolicy="strict-origin-when-cross-origin"` explicitly in both the article renderer and diary embeds. The diary component previously sent `no-referrer`, which YouTube's current embed rules reject with error 153.

### Deploy (22:45 IST, re-deployed 23:00 IST)

- `bun run deploy` → Worker `blackstudy` version `2f31e099-d472-496f-85bd-726cfe7f2281`, startup 364 ms, 10 new assets uploaded and 185 reused.
- Live checks: `https://blackstudy.pages.dev` → 200; `GET /login` CSP includes `media-src 'self' https: blob:` and the YouTube/Vimeo `frame-src`; `GET /api/media/search?q=cat&kind=gif` → 401 `{"error":"Sign in to search images."}`, proving the new route is live and auth-gated.
- No remote D1 migration was needed (0029/0030 already applied); Pages proxy unchanged.
- Second deploy (diary YouTube referrer fix): first attempt failed with Cloudflare `10021 Script startup exceeded CPU time limit`; the active version stayed on `2f31e099`, so the site stayed up. A retry with `bunx opennextjs-cloudflare deploy` succeeded → version `1a00115e-2d64-4e90-b6fc-5f2c7ab0a189`, startup 391 ms.
- Post-retry proof: `https://blackstudy.pages.dev/BUILD_ID` equals local `.open-next/assets/BUILD_ID` (`_1txTf-S_5Yr0FZjRHIcz`), and the new chunk `/_next/static/chunks/1d4o-lwio0_x3.js` is live (200, 84 KB, contains `strict-origin-when-cross-origin`).

### Verification (2026-12-10)

- `bun test tests/unit/article-embeds.test.ts tests/unit/media-search.test.ts tests/unit/image-crop.test.ts` → 49 pass, 0 fail, 91 expects (includes live Openverse/Commons checks); re-run at 23:05 IST after the YouTube referrer fix, still 49/49.
- `bun run typecheck` → clean (`tsc --noEmit`); re-run at 22:24 IST after the parentheses/GIF follow-ups, still clean.
- `bun run lint` → 0 errors, 10 pre-existing warnings (scripts + unrelated files).
- `bunx eslint` on all new/changed files → 0 errors.
- `bun run build` → success on Next.js 16.4.6 (Turbopack), all routes compiled including `/api/media/search`; re-run at 22:32 IST after the follow-up fixes, still green.
- 22:40 IST live dev check: `GET http://localhost:3000/login` headers include `img-src 'self' data: blob: https:`, `media-src 'self' https: blob:` and the YouTube/Vimeo `frame-src` allowlist, so embeds are not blocked by CSP at runtime.
- Local browser run deliberately not executed; E2E belongs to GitHub Actions per repo policy.

### Research notes

- GitHub API: `tui.image-editor` (7.6k stars) is archived; `filerobot-image-editor` is 43 MB and drags Konva + styled-components; `react-image-crop` is selection-only. `react-easy-crop` was the only small, maintained, touch-first fit.
- npm registry probe confirmed MIT license, React peer range and dependency footprint before install.

