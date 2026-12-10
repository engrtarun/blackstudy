import "server-only";
import { after } from "next/server";
import { SeverityNumber, type AnyValueMap, type Logger } from "@opentelemetry/api-logs";
import { OTLPLogExporter } from "@opentelemetry/exporter-logs-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { BatchLogRecordProcessor, LoggerProvider } from "@opentelemetry/sdk-logs";

/**
 * PostHog Logs (OTLP) for server code.
 *
 * This is a dedicated logger: only lines written through `postHogLog` are
 * exported. The app's existing `console.*` output is untouched and is NOT sent.
 * To route more of the app into PostHog Logs, call `postHogLog` from that code.
 *
 * Logging must never fail or stall the app: a missing config only warns outside
 * production, emitting is synchronous, and delivery is flushed after the response.
 */

type Level = "debug" | "info" | "warn" | "error";

const SEVERITY: Record<Level, SeverityNumber> = {
  debug: SeverityNumber.DEBUG,
  info: SeverityNumber.INFO,
  warn: SeverityNumber.WARN,
  error: SeverityNumber.ERROR,
};

let state: { provider: LoggerProvider; logger: Logger } | null | undefined;

function getState() {
  if (state !== undefined) return state;
  const token = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN?.trim();
  const host = process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim().replace(/\/+$/, "");
  const missing = !token
    ? "NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN"
    : !host
      ? "NEXT_PUBLIC_POSTHOG_HOST"
      : null;
  if (missing || !token || !host) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `${missing} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missing} is configured`,
      );
    }
    state = null;
    return state;
  }
  try {
    const provider = new LoggerProvider({
      resource: resourceFromAttributes({ "service.name": "blackstudy" }),
      processors: [
        new BatchLogRecordProcessor({
          exporter: new OTLPLogExporter({
            url: `${host}/i/v1/logs`,
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }),
        }),
      ],
    });
    // Take the logger from the provider we built, not the global `logs` API.
    state = { provider, logger: provider.getLogger("blackstudy-server") };
  } catch {
    state = null;
  }
  return state;
}

/** Emit one structured log line to PostHog Logs. Never throws. Never put secrets or user data in `attributes`. */
export function postHogLog(level: Level, body: string, attributes?: AnyValueMap): void {
  try {
    const current = getState();
    if (!current) return;
    current.logger.emit({
      body,
      severityNumber: SEVERITY[level],
      severityText: level.toUpperCase(),
      attributes,
    });
    // Send after the response; never block the request on delivery.
    try {
      after(() => current.provider.forceFlush().catch(() => {}));
    } catch {
      void current.provider.forceFlush().catch(() => {});
    }
  } catch {
    // Logging must never break the app.
  }
}
