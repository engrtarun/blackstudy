# Downloads

Last updated: 2026-12-05. Owner: whichever agent next touches video, media or
deployment code. **Read this before changing the download button, the API
route, or the downloader service.**

The download feature is a small subsystem, not a `fetch` inside a card. It has
three paths (external links, self-hosted remote, local), one error contract for
the self-hosted path and one reusable UI component. Other subjects and other
projects are meant to reuse it without editing the service.

> **Production status (2026-12-05):** the default path is **external provider
> links** (SSYouTube / GENYT). YouTube answers every player client on Render,
> GitHub Actions and AWS with `Sign in to confirm you're not a bot`, so a
> self-hosted downloader cannot serve production from a datacenter IP. The
> standalone service stays in the repo for a home/VPS host with a clean IP and
> is selected with `VIDEO_DOWNLOAD_PROVIDER=self`. The button opens a small menu
> instead of pretending to download in-page.

## TL;DR

- Cloudflare Workers cannot run `yt-dlp`/`ffmpeg`, and YouTube blocks cloud
  IPs. Production uses **external provider links** by default.
- One button, one menu: **SSYouTube** or **GENYT** opens in a new tab with the
  video id already filled in.
- The self-hosted service is opt-in (`VIDEO_DOWNLOAD_PROVIDER=self`) and is the
  right choice only on a residential/host IP that YouTube still trusts.
- One API route for every self-hosted video:
  `/api/videos/[youtubeId]/download`.
- Every self-hosted failure is
  `{ "error": { code, message, retryable, requestId } }` with a stable code and
  HTTP status.
- To add another video: pass its 11-char YouTube id to `YouTubeCard`. No route,
  no service and no per-subject code changes.

## Why the paths exist

| Attempt | Problem |
| --- | --- |
| `yt-dlp` inside the Next route | Works locally; Workers have no binaries or child processes |
| Browser-side downloader | CORS, no MP4 merge, breaks on phones |
| Separate downloader service | Works on Linux, but YouTube bot-checks datacenter IPs |
| **External provider links** | Works from any IP; the other site owns the download UI and ads |
| Self-hosted service on a clean IP | Best UX when you have a home/VPS host; opt-in |

The site only **signs a URL** and redirects (self-hosted remote mode). A
multi-hundred-MB file never passes through the Next.js Worker. On a Node host
without the service, the route downloads and streams the file itself (local
mode). In the default external mode the browser leaves the site entirely.

The service was built first because an in-site MP4 is the nicest experience.
GitHub Actions proved that no yt-dlp client gets past YouTube from a datacenter
IP, so production now sends the student to a provider that already solves it.
The service is kept because the same code works from a home connection and
because the signed-link/local logic is reusable.

## Modes

`provider` picks the family; `mode` describes the self-hosted path.

| Path | Condition | Button click |
| --- | --- | --- |
| `external` (default) | `VIDEO_DOWNLOAD_PROVIDER` unset or `external` | Opens a menu: SSYouTube / GENYT in a new tab |
| `remote` | `VIDEO_DOWNLOAD_PROVIDER=self` and a valid `VIDEO_DOWNLOAD_URL` | Wake `/health`, then `302` to `{service}/download/{id}?exp=&sig=` |
| `off` | `VIDEO_DOWNLOAD_PROVIDER=self`, invalid URL, and `VIDEO_DOWNLOAD_LOCAL=0` | Card renders **Watch on YouTube** |
| `local` | `VIDEO_DOWNLOAD_PROVIDER=self`, no service URL, host has `yt-dlp` | Temp dir → yt-dlp → streamed MP4 |

Self-hosted selection order is **remote → off → local**.

Remote mode does **not** probe `/health` during page render: a free host sleeps
and would time out the probe, hiding the button exactly when it is needed.

The probe runs on **click**, inside the download route, before the redirect.
That is what wakes a sleeping host: the iframe waits on our same-origin route
(no page navigation, no Render loading page), then receives the signed `302`
once `/health` answers. A warm host adds one fast request; a cold one adds up to
`VIDEO_DOWNLOAD_WARM_TIMEOUT_MS`, which the button labels **Still preparing…**.
If the host never answers, the route returns `service_unreachable` and the
button offers **Try again** / **Watch on YouTube**.

The production `wrangler.jsonc` sets `VIDEO_DOWNLOAD_LOCAL=0`. That value only
matters when `provider=self`.

## File map

| File | Why it exists |
| --- | --- |
| `src/lib/video-download/config.ts` | Reads and clamps env; one source of truth for mode/provider |
| `src/lib/video-download/external.ts` | Provider registry: label, hint, URL builder, env parsing |
| `src/lib/video-download/target.ts` | Turns a provider + video id into a renderable target |
| `src/lib/video-download/errors.ts` | Stable codes, HTTP statuses, retryable flags, safe messages |
| `src/lib/video-download/remote.ts` | HMAC-signed redirect URL + click-time warm-up probe |
| `src/lib/video-download/local.ts` | Lazy Node imports, yt-dlp args, stderr classification, temp cleanup |
| `src/lib/video-download/index.ts` | `getDownloadTargets()`, `canDownloadVideos()`, local cache |
| `src/app/api/videos/[youtubeId]/download/route.ts` | Thin HTTP adapter over the lib |
| `src/components/media/download-menu.tsx` | One button, provider menu, outside-click/Escape close |
| `src/components/media/download-actions.tsx` | Picks menu / self-hosted button / YouTube fallback |
| `src/components/media/download-button.tsx` | Self-hosted `<a download>` with waiting states |
| `src/components/media/youtube-card.tsx` | Embed + title + download slot |
| `services/video-downloader/` | Standalone yt-dlp service (Docker / Render / VPS) |
| `services/video-downloader/README.md` | Deploy, env, API, error table, reuse steps |
| `docs/downloads/README.md` | This map |

## Request flow

### External (default production)

```
MathsPage (server)
  getDownloadTargets(env, youtubeId)
    → provider=external
    → [ssyoutube, genyt] targets built from the registry
Click "Download video"
  → menu opens (no navigation)
Choose a provider
  → new tab: https://ssyoutube.is/convert/?videoId=<id>
              https://video.genyt.net/<id>#download
  → the provider extracts and serves the file
```

No request touches our Worker. A provider can change its URL or go offline; the
menu still leaves the student one click from YouTube.

### Remote (self-hosted)

```
MathsPage (server)
  getDownloadTargets() → provider=self → canDownloadVideos()
    → remote + valid URL? one API-route target
    → local? yt-dlp --version probe (once), then button or "Watch on YouTube"
Click
  GET /api/videos/y5bDGjfSMbI/download
    → validate id
    → readDownloadConfig() → remote
    → HMAC-SHA256(secret, "y5bDGjfSMbI.<exp>")
    → 302 {service}/download/y5bDGjfSMbI?exp=…&sig=…
  Downloader service
    → verify exp/sig
    → concurrency check
    → yt-dlp (480p cap, 1.2 GB cap, 20 min timeout)
    → stream MP4 attachment
    → delete temp dir
```

### Local (next dev / Node host)

```
GET /api/videos/<id>/download
  → no VIDEO_DOWNLOAD_URL
  → yt-dlp --version probe (once)
  → mkdtemp
  → yt-dlp (same caps)
  → largest .mp4 → stream
  → rm on response close (success or cancel)
```

Every failure on both paths goes through `DownloadError` and comes back as the
same JSON shape. The route logs `[video-download] <requestId> <code>: <message>`
on the server; the browser gets a safe message and the request id.

## Configuration

Set these on the **site** (`.env.local` for dev, `wrangler.jsonc`/dashboard for
production):

| Env | Default | Why |
| --- | --- | --- |
| `VIDEO_DOWNLOAD_PROVIDER` | `external` | `external` = third-party menu; `self` = yt-dlp service/route |
| `VIDEO_DOWNLOAD_EXTERNAL_PROVIDERS` | `ssyoutube,genyt` | Menu order; unknown names are dropped. `y2mate` exists but was unreachable in testing |
| `VIDEO_DOWNLOAD_URL` | empty | Base URL of the self-hosted service (only when `provider=self`) |
| `VIDEO_DOWNLOAD_LOCAL` | unset | `0` disables the in-process path (Workers) |
| `DOWNLOAD_SIGNING_SECRET` | empty | Must match the service; enables signed links |
| `VIDEO_DOWNLOAD_MAX_HEIGHT` | `480` | Clamped 144–1080 |
| `VIDEO_DOWNLOAD_MAX_FILESIZE` | `1200M` | Passed to yt-dlp; protects the disk |
| `VIDEO_DOWNLOAD_TIMEOUT_MS` | `900000` (15 min) | Local mode only |
| `VIDEO_DOWNLOAD_HEALTH_TIMEOUT_MS` | `1500` | Timeout for the fast ops health probe |
| `VIDEO_DOWNLOAD_WARM_TIMEOUT_MS` | `80000` | Click-time budget for waking a sleeping host (clamped 5–90 s) |
| `VIDEO_DOWNLOAD_BINARY` | `yt-dlp` | Custom binary path |

Adding a provider is one entry in `EXTERNAL_PROVIDERS`
(`src/lib/video-download/external.ts`) plus its id in `ExternalProviderId` and,
if it should be on by default, `DEFAULT_EXTERNAL_PROVIDERS`. Each entry is
`{ label, hint, build(id) }`. Prefer a URL that carries the id; never scrape the
provider, because that breaks silently.

Service-side env is documented in
[`services/video-downloader/README.md`](../../services/video-downloader/README.md).

`DOWNLOAD_SIGNING_SECRET` is a **secret**, not a var. Set the same value on
both sides. For the Render path, copy the generated value from the Render
dashboard into the main Worker:

```powershell
npx wrangler secret put DOWNLOAD_SIGNING_SECRET --config wrangler.jsonc
```

For the Cloudflare Containers path, set it on both Workers:

```powershell
npx wrangler secret put DOWNLOAD_SIGNING_SECRET --config wrangler.jsonc
npx wrangler secret put DOWNLOAD_SIGNING_SECRET `
  --config services/video-downloader/cloudflare/wrangler.jsonc
```

If only one side has it, signed links fail with `unauthorized` (403). If
neither side has it, links work unsigned — only acceptable on a private host.

## Error contract

The site adds `requestId`; the service also returns it in `X-Request-Id`.

| Code | HTTP | Retry? | Retry advice |
| --- | --- | --- | --- |
| `invalid_id` | 400 | no | Bug or tampered URL; do not retry |
| `unauthorized` | 403 | no | Reload the page (new link), check secrets |
| `not_configured` | 501 | no | Set `VIDEO_DOWNLOAD_URL`, or deploy the service |
| `service_unreachable` | 503 | yes | Service asleep/down; retry later |
| `busy` / `service_busy` | 429 | yes | Wait 30 s; only N downloads at once |
| `video_unavailable` | 404 | no | Private/removed; link to YouTube |
| `upstream_blocked` | 502 | yes | YouTube bot check; retry later |
| `upstream_busy` | 503 | yes | YouTube 429; wait minutes |
| `format_unavailable` | 422 | no | No MP4 offered; watch on YouTube |
| `file_too_large` | 413 | no | Raise `MAX_FILESIZE` only with disk headroom |
| `storage_full` | 507 | yes | Free temp disk |
| `timeout` | 504 | yes | Retry, or lower `MAX_HEIGHT` |
| `client_aborted` | 499 | no | Browser cancelled; temp dir already removed |
| `no_file` | 502 | no | yt-dlp wrote nothing; inspect logs |
| `upstream_failed` | 502 | yes | Generic yt-dlp failure; inspect `detail` in logs |
| `internal` | 500 | yes | Bug; inspect the request id |

Never change a code's meaning without updating `errors.ts`, `lib.mjs` and this
table together.

## Button behaviour

- JS disabled: it is a normal `<a download>` and still works.
- Click: same link, `aria-busy`, spinner, **"Starting the download…"**.
- The request runs in a **hidden iframe**. A plain link would navigate to the
  downloader when the API answers with a cross-origin redirect, and an error
  (busy, expired link) would replace the lesson with raw JSON. The iframe keeps
  the page on screen.
- The iframe's `load` event fires when the response is a document (an error),
  not an attachment. The button then shows **"The download didn't start."**,
  **Try again**, and **Watch on YouTube** immediately instead of waiting.
- 7 s: **"Still preparing…"** + lime sweep bar. This is honest: the server
  prepares the whole file before the first byte.
- 12 min: resets so the button is usable again. A still-preparing iframe is
  kept alive so a slow download is not cancelled.
- Double clicks are blocked by a ref guard; the server also caps concurrency.
- Reduced motion: the sweep is disabled by `prefers-reduced-motion`; the text
  and spinner still update.
- The animation lives in `src/app/globals.css` (`.download-sweep`), not in a
  component, so it is paid for once.

## Add another video or subject

The service is video-agnostic. A subject page only needs one capability check
and one card per video:

```tsx
import { canDownloadVideos } from "@/lib/video-download";
import { YouTubeCard } from "@/components/media/youtube-card";

export default async function Page() {
  const canDownload = await canDownloadVideos();

  return (
    <YouTubeCard
      id="one-shot"
      video={{ youtubeId, title, channel, uploaded }}
      download={
        canDownload ? { href: `/api/videos/${youtubeId}/download` } : null
      }
    />
  );
}
```

Rules:

1. Call `canDownloadVideos()` **once per page**, not once per card.
2. Pass `null` when false. Never render a button that will fail.
3. The id must be the 11-char YouTube id, not a full URL.
4. Playlists are not supported by the download service; download one video.
5. Do not hardcode an `.mp4` URL or a third-party scraper.

If the video data comes from D1 (`resource.youtubeId`), the same snippet works;
see `src/app/(site)/library/[slug]/page.tsx`.

## Reuse in another project

The downloader service has no BlackStudy imports. Copy
`services/video-downloader/` and follow its README. For a Next.js client:

1. Copy `src/lib/video-download/`, the API route and
   `src/components/media/download-button.tsx`.
2. Set `VIDEO_DOWNLOAD_URL` and `DOWNLOAD_SIGNING_SECRET`.
3. Or implement the three-step contract yourself:
   - show the button when the service URL is configured (never gate rendering
     on `/health`; a sleeping host would hide it);
   - on click, warm `GET {service}/health` (retry while it boots), then sign
     `HMAC-SHA256(secret, "<id>.<exp>")` and redirect;
   - map the JSON codes above to UI copy.

Nothing depends on the CBSE data shape, the D1 schema or the React design
system. The button only needs an `href`.

## Testing

> Use `http://localhost:3000`, not `http://127.0.0.1:3000`. Next 16 blocks
> cross-origin dev resources for `127.0.0.1`, the HMR socket fails, React does
> not finish hydrating, and the menu looks dead even though the HTML is correct.

```powershell
# 1. Pure service logic (no network)
node --test services/video-downloader/lib.test.mjs

# 2. Service end-to-end
node services/video-downloader/server.mjs
curl http://127.0.0.1:8787/health
curl -L -o short.mp4 http://127.0.0.1:8787/download/jNQXAC9IVRw

# 3. Site, external mode (default)
# .env.local: nothing required
# bun run dev → /cbse/class-12/maths → Download video → menu → provider tab.

# 4. Site, self-hosted remote mode
# .env.local: VIDEO_DOWNLOAD_PROVIDER=self
#            VIDEO_DOWNLOAD_URL=http://127.0.0.1:8787
# restart next dev, open the subject page, click Download.

# 5. Site, local mode
# .env.local: VIDEO_DOWNLOAD_PROVIDER=self, no VIDEO_DOWNLOAD_URL
# restart next dev, click Download.

# 6. Static checks
bun run typecheck
bun run lint
```

For a production check, `curl -I https://<site>/api/videos/jNQXAC9IVRw/download`
should return `302` with a `location` pointing at the downloader when remote
mode is on. The downloader's `/health` should return `200` and a yt-dlp version.
In external mode the route still exists but the page never links to it.

## Deployment checklist

### Option 0 — external providers (current default)

Nothing to deploy. `VIDEO_DOWNLOAD_PROVIDER` defaults to `external`, so
`bun run deploy` only needs the site build. Verify on the deployed page that
**Download video** opens the menu and each item carries the right video id.

If a provider dies, fix or remove its entry, redeploy, and the menu falls back
to the remaining provider. If all are removed, the card shows **Watch on
YouTube**.

### Option A — self-hosted service on an external host

This used to be the recommended path. It only works where YouTube trusts the
IP; Render, AWS and GitHub Actions do not, so treat it as a home/VPS option.

1. Push the repo to GitHub and create a Render Blueprint from the root
   [`render.yaml`](../../render.yaml). Render builds the Docker image remotely,
   so Docker is not needed locally.
2. Wait for `https://<service>.onrender.com/health` to return `200`.
3. Copy the service URL and its generated `DOWNLOAD_SIGNING_SECRET`.
4. Set `VIDEO_DOWNLOAD_PROVIDER=self` and `VIDEO_DOWNLOAD_URL` in
   `wrangler.jsonc` to the service URL.
5. Set the **same** secret on the main Worker:
   `npx wrangler secret put DOWNLOAD_SIGNING_SECRET --config wrangler.jsonc`.
6. Redeploy the site. The button appears once the URL is set; the first click
   may wait for the free service to wake.
7. Click a short video first; confirm an MP4 lands. Then check the service
   logs for `download.ready` / `download.error`.
8. To roll back, clear `VIDEO_DOWNLOAD_URL`, keep
   `VIDEO_DOWNLOAD_PROVIDER=self`, and redeploy: the UI falls back to
   **Watch on YouTube** with no broken control. To go back to the default menu,
   remove `VIDEO_DOWNLOAD_PROVIDER` instead.

### Option B — Cloudflare Containers (paid plan)

1. `npx wrangler containers list` must not return `requires the Workers Paid
   plan`. Docker must be installed where you deploy.
2. Deploy the downloader with
   `services/video-downloader/cloudflare/wrangler.jsonc` and set its
   `DOWNLOAD_SIGNING_SECRET`.
3. Set the site's `VIDEO_DOWNLOAD_URL` and the **same** secret, then redeploy.
4. Repeat steps 4–7 from Option A.

## Known limits

- **External providers are third-party.** They show ads, can change their URL
  without notice, and may be blocked on some ISPs (y2mate timed out from an
  Indian ISP during testing; GENYT served a Cloudflare verification page to a
  headless browser). The menu labels this; the embedded player still leads to
  YouTube.
- **Whole file first.** yt-dlp merges before responding; a 6-hour one-shot can
  take minutes before the first byte. The button explains the wait.
- **480p** by default. 1080p on a 6-hour video is >1 GB and slow to merge.
- **One file per request**, `1200M` cap, two concurrent downloads (one on
  Cloudflare Containers). Excess clicks get a retryable `busy` 429.
- **Cold start.** A free Render service sleeps after 15 minutes of inactivity;
  the first click after that waits for a boot (up to 80 s), and the button shows
  **Still preparing…** during the wait. The route retries `/health` until the
  host answers, so the iframe never lands on Render's loading page.
- **Free CPU.** Render Free is 0.1 CPU / 512 MB. Short videos work; a 6-hour
  one-shot needs a paid instance or a VPS, otherwise it hits the service
  timeout and returns a retryable `timeout`.
- **Datacenter IPs.** YouTube answers every player client with a bot check on
  Render, GitHub Actions and AWS ranges (`upstream_blocked`). This is IP
  reputation, not a code bug. Options: run the service on a home connection,
  set `YTDLP_COOKIES_B64` from a throwaway account (may still fail, and the
  cookies expire), or use a residential proxy. Never commit cookies.
- **Public downloader URL.** Always set the signing secret on a public host,
  otherwise anyone can use it as an open relay.
- **Copyright.** Downloading is for the student's personal offline study. Do
  not re-host or redistribute the files.

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| Button missing, YouTube link shown | provider=self and URL empty/invalid, `VIDEO_DOWNLOAD_LOCAL=0`, or local `yt-dlp` missing | Check `VIDEO_DOWNLOAD_PROVIDER` first; then `VIDEO_DOWNLOAD_URL`; `curl {url}/health` for ops |
| Menu opens, provider page is blank/blocked | ISP or provider outage | Pick the other provider, or open YouTube |
| y2mate option missing | Not in `VIDEO_DOWNLOAD_EXTERNAL_PROVIDERS` | Set it explicitly; it is not a default |
| 403 `unauthorized` | Secrets differ, or the link is older than 10 min | Set the same secret on both; reload the page |
| 429 `busy` | Concurrency cap reached | Wait 30 s; don't queue downloads |
| 502 `upstream_blocked` | YouTube bot check on a datacenter IP | Home connection or throwaway cookies; see the service README |
| 504 `timeout` | Long video / slow network | Retry, raise timeout, lower height |
| 507 `storage_full` | Temp disk full | Free disk, remove stale `blackstudy-dl-*` |
| Download starts, 0 bytes | Container killed or client cancelled | Check `download.error` logs by request id |
| Button shows "The download didn't start." | The iframe received an error document (busy, expired link, service down) | Click **Try again**, or use the YouTube link |
| Button stuck on "Still preparing…" | Long video is still merging, or the request failed silently | It resets after 12 min; check the network tab and service logs |

## Changelog

- 2026-12-05: extracted a reusable module (`config`, `errors`, `remote`,
  `local`), added signed remote links, a standalone service with tests, and
  moved the button/card to `src/components/media/`.
- 2026-12-05: added optional `YTDLP_COOKIES_B64`, `YTDLP_COOKIES_FILE`,
  `YTDLP_PROXY` and `YTDLP_PLAYER_CLIENT` to the service. YouTube blocks all
  player clients from datacenter IPs, so these exist for a home host, a
  throwaway cookie jar, or a residential proxy.
- 2026-12-05: switched production to **external provider links** after the
  datacenter block proved unfixable from GitHub Actions. One **Download video**
  button now opens a small menu (SSYouTube, GENYT). y2mate logic is kept but
  not enabled: `y2mate.com`, `.nu` and `.is` timed out from the user's network.
  `VIDEO_DOWNLOAD_PROVIDER` defaults to `external`; `self` restores the old
  yt-dlp route. The card no longer clips the menu (`overflow-hidden` moved to
  the video wrapper).
