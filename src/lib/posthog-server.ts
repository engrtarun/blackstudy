import "server-only";
import { PostHog } from "posthog-node";

/**
 * Server-side PostHog capture for server actions and route handlers.
 *
 * Analytics must never fail or stall the app's own work: a missing token only
 * logs a warning (outside production) and every send error is swallowed.
 */

let client: PostHog | null | undefined;

function getClient(): PostHog | null {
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
  client = new PostHog(token, {
    host: process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || undefined,
    enableExceptionAutocapture: true,
    // Server actions are short-lived: send right away and keep the wait short.
    flushAt: 1,
    flushInterval: 0,
    requestTimeout: 2000,
    fetchRetryCount: 0,
  });
  return client;
}

/**
 * Capture AI Observability events (`$ai_generation`, `$ai_span`) in one batch and
 * flush once. Omit `distinctId` for work no signed-in user triggered; the events
 * are then recorded personless. Never throws and never waits longer than the
 * client's 2s request timeout.
 */
export async function captureServerAiEvents(
  distinctId: string | undefined,
  events: Array<{ event: string; properties: Record<string, unknown> }>,
): Promise<void> {
  if (events.length === 0) return;
  try {
    const posthog = getClient();
    if (!posthog) return;
    for (const { event, properties } of events) {
      posthog.captureAi({
        distinctId: distinctId ?? crypto.randomUUID(),
        event,
        properties: distinctId ? properties : { ...properties, $process_person_profile: false },
      });
    }
    await posthog.flush().catch(() => {});
  } catch {
    // Never let analytics break the work being observed.
  }
}

/**
 * Capture one event. Pass the authenticated user's id as `distinctId`; omit it
 * for a genuinely anonymous action and the event is recorded personless.
 */
export async function captureServerEvent({
  distinctId,
  event,
  properties,
}: {
  distinctId?: string;
  event: string;
  properties?: Record<string, unknown>;
}): Promise<void> {
  try {
    const posthog = getClient();
    if (!posthog) return;
    posthog.capture({
      distinctId: distinctId ?? crypto.randomUUID(),
      event,
      properties: distinctId ? properties : { ...properties, $process_person_profile: false },
    });
    await posthog.flush().catch(() => {});
  } catch {
    // Never let analytics break the action.
  }
}
