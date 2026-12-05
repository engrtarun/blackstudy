# Video downloader

A small HTTP service around `yt-dlp` + `ffmpeg`. BlackStudy uses it so the
**Download video** button works on Cloudflare, where Workers cannot spawn
binaries. It is deliberately project-agnostic: copy this folder into any
project, point a URL at it, and it downloads any YouTube id.

> **Status (2026-12-05): opt-in fallback, not the production path.** YouTube
> bot-checks Render, GitHub Actions and AWS IPs, so the site defaults to external
> provider links. Run this service only on a residential/VPS host that YouTube
> still trusts, then set `VIDEO_DOWNLOAD_PROVIDER=self` on the site. See
> [`docs/downloads/README.md`](../../docs/downloads/README.md) for the whole
> decision and [`docs/HANDOFF-2026-12-05.md`](../../docs/HANDOFF-2026-12-05.md)
> for the dead ends already explored.

```
Browser
  │  GET /api/videos/<id>/download
  ▼
Next route (Cloudflare Worker)
  │  302 + HMAC signature
  ▼
This service (Render / Docker / VPS / Cloudflare Container)
  │  yt-dlp + ffmpeg → one MP4
  ▼
MP4 attachment
```

## Why not do it inside the Worker?

Cloudflare Workers have no `child_process`, no `yt-dlp`, no `ffmpeg`, and a
small memory/CPU budget. A 6-hour one-shot is hundreds of MB before merging.
The downloader runs in a normal Linux container with a disk, then streams the
finished file. The site only signs a URL and redirects, so no large file passes
through the Next.js Worker.

## Routes

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` / `HEAD` | `/health` | `200` when yt-dlp is runnable, `503` otherwise |
| `GET` | `/download/:id?exp=&sig=` | Download an 11-char YouTube id as MP4 |

`id` must match `^[A-Za-z0-9_-]{11}$`. Everything else is a `400`.
`exp`/`sig` are required only when `DOWNLOAD_SIGNING_SECRET` is set.

### Error shape

Every failure is JSON, with the same code the site uses:

```json
{
  "error": {
    "code": "timeout",
    "message": "The video took too long to prepare. Try again or watch on YouTube.",
    "retryable": true,
    "requestId": "…"
  }
}
```

| Code | HTTP | Retry? | Meaning |
| --- | --- | --- | --- |
| `invalid_id` | 400 | no | Not an 11-char YouTube id |
| `unauthorized` | 403 | no | Missing, expired or wrong signature |
| `busy` | 429 | yes | `MAX_CONCURRENT` downloads already running |
| `video_unavailable` | 404 | no | Private, removed or members-only |
| `upstream_blocked` | 502 | yes | YouTube wants a sign-in / bot check |
| `upstream_busy` | 503 | yes | YouTube returned 429 |
| `format_unavailable` | 422 | no | No downloadable MP4 |
| `file_too_large` | 413 | no | Exceeds `MAX_FILESIZE` |
| `storage_full` | 507 | yes | Temp disk is full |
| `timeout` | 504 | yes | Exceeded `DOWNLOAD_TIMEOUT_MS` |
| `client_aborted` | 499 | no | Browser disconnected mid-download |
| `no_file` | 502 | no | yt-dlp exited 0 but wrote no MP4 |
| `upstream_failed` | 502 | yes | Anything else from yt-dlp |
| `internal` | 500 | yes | Bug or spawn failure |

The web app also has `not_configured` (501) and `service_unreachable` (503)
codes that never come from this service.

## Configuration

All values are clamped, so a typo cannot create a 4K or one-hour download.

| Env | Default | Notes |
| --- | --- | --- |
| `PORT` | `8787` (Docker sets `8080`) | Listen port |
| `DOWNLOAD_SIGNING_SECRET` | empty | When set, `sig` is required |
| `MAX_CONCURRENT` | `2` | `1` on Cloudflare Containers |
| `MAX_HEIGHT` | `480` | 144–1080 |
| `MAX_FILESIZE` | `1200M` | Passed to `yt-dlp --max-filesize` |
| `DOWNLOAD_TIMEOUT_MS` | `1200000` (20 min) | 1 min–1 h |
| `YTDLP_BINARY` | `yt-dlp` | Override for a custom path |
| `YTDLP_COOKIES_B64` | empty | Base64 Netscape `cookies.txt`; keep it secret |
| `YTDLP_COOKIES_FILE` | empty | Path to a writable `cookies.txt` |
| `YTDLP_PROXY` | empty | Optional residential proxy for `--proxy` |
| `YTDLP_PLAYER_CLIENT` | empty | Optional client override, e.g. `mweb,tv` |

### When YouTube says “Sign in to confirm you’re not a bot”

That is IP reputation, not a code bug. AWS, GCP, Azure, Render and GitHub
Actions are datacenter ranges. We tested every player client from GitHub
Actions and all of them failed, so `YTDLP_PLAYER_CLIENT` is not a fix on its
own. The service reports this as `upstream_blocked`.

Options, most reliable first:

1. **Run the service on a home connection.** A residential IP is what YouTube
   expects. The same Docker image works; point `VIDEO_DOWNLOAD_URL` at a
   tunnel to that machine.
2. **Cookies from a throwaway account.** Export a Netscape `cookies.txt` from
   a private window, base64 it, and set `YTDLP_COOKIES_B64`. Cookies raise
   trust, but they do not guarantee a flagged datacenter IP will pass, and
   they expire. Never use your main account.
3. **A residential proxy.** Set `YTDLP_PROXY`. Datacenter proxies are already
   in the same blocked category and usually do not help.

```powershell
# Windows: copy the base64 value without printing the cookies
[Convert]::ToBase64String([IO.File]::ReadAllBytes("cookies.txt")) | Set-Clipboard
```

The service writes the decoded copy to a private temp file and deletes it on
shutdown. It never logs cookie contents.

### Signing

The site signs `HMAC-SHA256(secret, "<id>.<exp>")` as lowercase hex, puts
`exp` (unix seconds) and `sig` in the query string, and the service verifies
it before spawning yt-dlp. Links expire after 10 minutes (the service accepts
15 minutes of clock skew/future). Both sides need the **same**
`DOWNLOAD_SIGNING_SECRET`; when it is unset, signatures are disabled — only do
that on a private host.

## Run locally

```powershell
node services/video-downloader/server.mjs
# another terminal
curl http://127.0.0.1:8787/health
curl -L -o test.mp4 http://127.0.0.1:8787/download/jNQXAC9IVRw
```

Then add to `.env.local` in the web app and restart `next dev`:

```dotenv
VIDEO_DOWNLOAD_URL=http://127.0.0.1:8787
```

With no secret, the unsigned URL above is accepted. Set a secret in both
places to exercise the signed path.

### Tests

```powershell
node --test services/video-downloader/lib.test.mjs
```

The tests cover config clamping, id validation, HMAC round-trip/expiry,
yt-dlp argument building, stderr classification and MP4 selection. They do not
touch the network.

## Docker (any host)

```powershell
docker build -t blackstudy-video-downloader services/video-downloader
docker run --rm -p 8787:8787 `
  -e DOWNLOAD_SIGNING_SECRET=change-me `
  blackstudy-video-downloader
```

Deploy the image to Render, Fly.io, Railway, a VPS, or Cloudflare Containers.
The only requirement is outbound HTTPS to YouTube and a writable `/tmp` with
room for one video.

## Deploy without Docker locally (Render)

The repo has a root [`render.yaml`](../../render.yaml). Render builds this
Dockerfile on its own machines, so Docker is **not** needed on your laptop.

1. Push the repo to GitHub.
2. Render Dashboard → **New** → **Blueprint** → connect the repo → **Apply**.
3. Wait until the service's `/health` check is green.
4. Copy the service URL (`https://<name>.onrender.com`) and the generated
   `DOWNLOAD_SIGNING_SECRET` from the Render dashboard.
5. Set the URL in `wrangler.jsonc`:
   `"VIDEO_DOWNLOAD_URL": "https://<name>.onrender.com"`.
6. Put the **same** secret on the main Worker:
   `npx wrangler secret put DOWNLOAD_SIGNING_SECRET --config wrangler.jsonc`.
7. Redeploy the site (`bun run deploy`).

The free plan is 0.1 CPU / 512 MB and sleeps after inactivity. Short videos are
fine; the 6-hour Maths one-shot needs `1c-2g` (change `plan` in `render.yaml`)
or a VPS. A sleeping service only means the first click waits for a cold start:
the site's download route warms `/health` before redirecting (up to 80 s), and
the button already shows **Still preparing…** for that. The iframe never lands
on Render's "spinning up" page, so the user does not need a second click.

## Cloudflare Containers

Requirements: **Workers Paid plan**, Docker running on the machine that
deploys (Wrangler builds the image locally), and a `workers.dev` subdomain or
custom domain.

Check access before starting:

```powershell
npx wrangler containers list
```

On a free account this returns `requires the Workers Paid plan`. If you see
that, use the Render path above instead — the rest of this section cannot work
without the upgrade. If you do upgrade, use
[`cloudflare/wrangler.jsonc`](cloudflare/wrangler.jsonc).

The config uses the current Durable Object scheduling policy
(`"scheduling_policy": "durable_object"`). Do **not** add `max_instances` or
`instance_type` there: Wrangler rejects those fields for this policy. The
singleton Durable Object is the single instance, and the instance size is
passed by `worker.js` from `CONTAINER_INSTANCE` (`basic` by default; use
`standard-1` if long merges run out of disk or memory).

```powershell
# 1. Secret used to verify signed links
npx wrangler secret put DOWNLOAD_SIGNING_SECRET `
  --config services/video-downloader/cloudflare/wrangler.jsonc

# 2. Build the image and deploy the downloader Worker
npx wrangler deploy --config services/video-downloader/cloudflare/wrangler.jsonc
```

If `docker info` fails, this deploy cannot build the image. Run the same
command from a machine with Docker (or a CI runner); Docker is not needed on
the machine that runs the site.

Wrangler prints the deployed URL, for example:

```
https://blackstudy-video-downloader.<account>.workers.dev
```

Then tell the main site about it and set the **same** secret on the main
Worker:

```powershell
npx wrangler secret put DOWNLOAD_SIGNING_SECRET --config wrangler.jsonc
```

Set `VIDEO_DOWNLOAD_URL` in `wrangler.jsonc` to the downloader URL, then
redeploy the site. The dashboard also works for a quick test, but the next
`wrangler deploy` restores the value in `wrangler.jsonc`; keep the config in
sync. Until that variable is set, the site hides the button and shows **Watch
on YouTube** — that is intentional, not a bug.

The container sleeps after 30 minutes idle. The first click after a sleep
waits for a cold start (tens of seconds) before the MP4 download begins. The
site's route probes `/health` first, so that wait happens behind the button's
**Still preparing…** state rather than on a host loading page.

## Reuse in another project

1. Copy `services/video-downloader/` (`lib.mjs`, `server.mjs`,
   `package.json`, `Dockerfile`). It has zero npm dependencies.
2. Deploy it anywhere that can run Docker or Node 20+ with `yt-dlp` and
   `ffmpeg` installed.
3. In the other app, set `VIDEO_DOWNLOAD_URL` and, for public hosts, a shared
   `DOWNLOAD_SIGNING_SECRET`.
4. Sign links as `HMAC-SHA256(secret, "<id>.<exp>")`; or keep the service
   private and skip signing.
5. Reuse `src/lib/video-download/` and
   `src/components/media/download-button.tsx` from this repo if the other app
   is also Next.js.

Nothing in this folder imports BlackStudy code, database clients or React.
The service only knows YouTube ids, yt-dlp and HTTP.

## Operational notes

- **480p cap** keeps a 6-hour one-shot around a few hundred MB instead of
  >1 GB. Raise `MAX_HEIGHT` only if the host has the disk.
- **The whole file is prepared before the first byte is sent.** A long video
  can take minutes; the site shows a spinner and a slow sweep during that
  wait.
- **One file per request.** The temp dir is removed when the response closes,
  including when the browser cancels.
- **Concurrency is capped**, not queued: the next click gets a `busy` 429 with
  `Retry-After: 30`. That is better than two 6-hour yt-dlp processes fighting
  for disk.
- **Logs are JSON lines** (`download.start`, `download.ready`,
  `download.error`, `download.busy`) with a request id. Use them to debug a
  failed click without ever logging the video title or URL.
