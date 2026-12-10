import "server-only";
import { after } from "next/server";
import { PostHogMCP } from "@posthog/mcp";

/**
 * PostHog MCP analytics for the shared JSON-RPC dispatcher in `protocol.ts`.
 * Both `/mcp` and `/mcp/creator` go through `handleMcpPost`, so one client
 * here records every `tools/call` as `$mcp_tool_call`.
 *
 * Analytics must never stop the server: a missing token only logs a warning
 * and returns null, and the dispatcher then runs exactly as it did before.
 */

let client: PostHogMCP | null | undefined;

export function getMcpAnalytics(): PostHogMCP | null {
  if (client !== undefined) return client;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  if (!token) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN is configured",
      );
    }
    client = null;
    return client;
  }
  client = new PostHogMCP(token, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || undefined,
    enableExceptionAutocapture: true,
    // Serverless: send each event right away instead of waiting for a batch.
    flushAt: 1,
    flushInterval: 0,
  });
  return client;
}

/** Drain queued events after the response. On Workers `after` maps to waitUntil. */
export function flushMcpAnalytics(analytics: PostHogMCP) {
  try {
    after(() => analytics.flush());
  } catch {
    void analytics.flush().catch(() => {});
  }
}
