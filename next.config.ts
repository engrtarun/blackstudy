import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

/**
 * Security headers are applied to every dynamic response.
 * The CSP starts as report-only on purpose: Next injects inline bootstrap
 * scripts, and a strict enforcing policy must be rolled out with nonces.
 * See docs/security/security-checklist.md (area 10).
 */
// The Agentation toolbar (dev only) talks to its local MCP/HTTP server.
const agentationEndpoint =
  process.env.NODE_ENV === "development" ? " http://localhost:4747" : "";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https://challenges.cloudflare.com${agentationEndpoint}`,
  "frame-src https://challenges.cloudflare.com https://www.youtube-nocookie.com https://player.vimeo.com",
  // pdf.js spawns its worker from a same-origin URL; blob: covers the
  // fallback path when the module URL worker cannot be constructed.
  "worker-src 'self' blob:",
  "upgrade-insecure-requests",
].join("; ");

// PostHog reverse proxy targets, following the region in NEXT_PUBLIC_POSTHOG_HOST.
const posthogApiHost = new URL(
  process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
).hostname;
const posthogAssetHost = posthogApiHost.replace(".i.posthog.com", "-assets.i.posthog.com");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The dev indicator defaults to bottom-left, where it sits on top of the
  // sidebar's "More" button and swallows clicks. Compile/runtime errors still
  // surface; only the route badge is hidden.
  devIndicators: false,
  // Ensure search & AI fetch bots receive full blocking <head> metadata instead of streaming chunks.
  htmlLimitedBots:
    /[\w-]+-Google|Google-[\w-]+|Googlebot|Bingbot|BingPreview|DuckDuckBot|Slurp|baiduspider|yandex|sogou|applebot|Applebot-Extended|PerplexityBot|Perplexity-User|OAI-SearchBot|ChatGPT-User|GPTBot|Claude-SearchBot|Claude-User|ClaudeBot|meta-externalagent|Brave|Chrome-Lighthouse|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|redditbot|quora link preview|tumblr|vkShare|bitlybot|ia_archiver|Yeti|googleweblight/i,
  // Thumbnails are already small YouTube images; skipping the optimizer keeps
  // the Worker request path lean and avoids an extra Cloudflare binding.
  images: { unoptimized: true },
  async rewrites() {
    return [
      { source: "/articles/:slug.md", destination: "/articles/:slug/index.md" },
      { source: "/subjects/:slug.md", destination: "/subjects/:slug/index.md" },
      { source: "/library/:slug.md", destination: "/library/:slug/index.md" },
      // PostHog reverse proxy (same-origin, so CSP connect-src 'self' covers it).
      { source: "/ingest/static/:path*", destination: `https://${posthogAssetHost}/static/:path*` },
      { source: "/ingest/array/:path*", destination: `https://${posthogAssetHost}/array/:path*` },
      { source: "/ingest/:path*", destination: `https://${posthogApiHost}/:path*` },
    ];
  },
  // Required to support PostHog trailing-slash API requests.
  skipTrailingSlashRedirect: true,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Content-Security-Policy-Report-Only", value: contentSecurityPolicy },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

// Gives `next dev` the same D1 binding the deployed Worker uses.
initOpenNextCloudflareForDev();
