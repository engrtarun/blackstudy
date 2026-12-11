/**
 * Public Pages proxy for BlackStudy.
 *
 * The Worker's native hostname contains the Cloudflare account subdomain
 * (`blackstudy.t9dev.workers.dev` — the account subdomain changed from
 * `poco-tarundilwal` to `t9dev` on 2026-12-12; see docs/ops/workers-subdomain-change.md).
 * This Pages project gives the
 * site a clean public origin (`blackstudy.pages.dev`) while the Worker remains
 * the backend that owns D1, secrets, and the OpenNext bundle.
 *
 * The Worker's Server Actions compare the request Origin with its own Host.
 * A browser request through Pages has the Pages Origin, so this proxy rewrites
 * a matching Origin/Referer to the Worker origin. Foreign origins are left
 * untouched and are still rejected by the Worker.
 */
const TARGET_ORIGIN = "https://blackstudy.t9dev.workers.dev";

const worker = {
  async fetch(request) {
    const incoming = new URL(request.url);
    const target = new URL(incoming.pathname + incoming.search, TARGET_ORIGIN);
    const headers = new Headers(request.headers);

    // The Worker only sees its own workers.dev hostname. Pass the visitor's
    // public host so canonical-host checks (Google OAuth) do not mistake the
    // live Pages site for a preview deployment. A private header is used
    // because Cloudflare overwrites standard forwarding headers.
    headers.set("x-blackstudy-public-host", incoming.host);
    headers.set("x-forwarded-host", incoming.host);
    headers.set("x-forwarded-proto", incoming.protocol.replace(":", ""));

    const origin = headers.get("origin");
    if (origin === incoming.origin) headers.set("origin", TARGET_ORIGIN);

    const referer = headers.get("referer");
    if (referer?.startsWith(`${incoming.origin}/`)) {
      headers.set("referer", TARGET_ORIGIN + referer.slice(incoming.origin.length));
    }

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
    }

    const upstream = await fetch(target, init);
    const responseHeaders = new Headers(upstream.headers);

    // Keep absolute redirects and Link headers on the public Pages origin.
    const location = responseHeaders.get("location");
    if (location?.startsWith(TARGET_ORIGIN)) {
      responseHeaders.set("location", incoming.origin + location.slice(TARGET_ORIGIN.length));
    }
    const link = responseHeaders.get("link");
    if (link?.includes(TARGET_ORIGIN)) {
      responseHeaders.set("link", link.split(TARGET_ORIGIN).join(incoming.origin));
    }

    // The runtime decodes the upstream body, so stale length/encoding headers
    // would make the proxied response unreadable.
    responseHeaders.delete("content-length");
    responseHeaders.delete("content-encoding");
    responseHeaders.delete("transfer-encoding");

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders,
    });
  },
};

export default worker;
