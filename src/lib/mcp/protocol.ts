/**
 * Shared Model Context Protocol plumbing for every BlackStudy MCP endpoint.
 *
 * The dual-era negotiation lives here once: modern clients (2026-07-28) speak
 * `server/discover` with per-request `_meta` and the `MCP-Protocol-Version` /
 * `Mcp-Method` / `Mcp-Name` headers, while legacy clients still get the
 * `initialize` handshake and `ping`. Extracted from the public `/mcp` route so
 * the authenticated Creator MCP speaks the exact same protocol without a
 * second copy drifting out of sync.
 */

import { flushMcpAnalytics, getMcpAnalytics } from "@/lib/mcp/analytics";

export type JsonRpcId = string | number | null;

export type JsonRpcRequest = {
  jsonrpc: "2.0";
  id?: JsonRpcId;
  method: string;
  params?: Record<string, unknown>;
};

export type McpServerInfo = {
  name: string;
  version: string;
  title?: string;
  /** MCP 2025-06-18+: absolute icon URLs clients may show in their UI. */
  icons?: { src: string; mimeType?: string; sizes?: string[] }[];
  websiteUrl?: string;
};

export const PROTOCOL_VERSION_KEY = "io.modelcontextprotocol/protocolVersion";
export const CLIENT_CAPABILITIES_KEY = "io.modelcontextprotocol/clientCapabilities";
export const SERVER_INFO_KEY = "io.modelcontextprotocol/serverInfo";

export const CURRENT_PROTOCOL_VERSION = "2026-07-28";
/**
 * Every revision a connector might still negotiate. `2025-03-26` is the first
 * Streamable HTTP revision (ChatGPT, Gemini, Claude connectors) and
 * `2024-11-05` is the original HTTP+SSE revision many CLI bridges still send.
 * Rejecting either makes those clients fail at initialize before the user ever
 * sees a tool.
 */
export const LEGACY_PROTOCOL_VERSIONS = [
  "2025-11-25",
  "2025-06-18",
  "2025-03-26",
  "2024-11-05",
] as const;
export const SUPPORTED_PROTOCOL_VERSIONS: string[] = [
  CURRENT_PROTOCOL_VERSION,
  ...LEGACY_PROTOCOL_VERSIONS,
];

/** Spec-defined protocol error codes. */
export const HEADER_MISMATCH = -32020;
export const UNSUPPORTED_PROTOCOL_VERSION = -32022;
/** Application error outside the JSON-RPC reserved range (2026-07-28 rules). */
export const RATE_LIMITED = -1001;

export type McpEndpoint = {
  serverInfo: McpServerInfo;
  instructions: string;
  /** Merged into every response, e.g. `authorization` for authenticated planes. */
  extraCorsHeaders?: Record<string, string>;
  /** `tools/list` / `server/discover` cache hint. Defaults to public. */
  cacheScope?: string;
  /** Authenticated caller (users.id) for PostHog MCP analytics. Omit for anonymous planes. */
  distinctId?: string;
  listTools: () => McpTool[];
  callTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  /** MCP Apps UI resources, served over `resources/list` and `resources/read`. */
  resources?: McpResourceHandlers;
  /**
   * Runs after Origin validation and before the body is parsed. Returning a
   * Response short-circuits the request (rate limits, auth challenges).
   */
  guard?: () => Promise<Response | null>;
};

export type McpTool = {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
  annotations?: Record<string, unknown>;
  /** MCP Apps association, e.g. `{ ui: { resourceUri: "ui://..." } }`. */
  _meta?: Record<string, unknown>;
};

export type McpResourceHandlers = {
  list: () => Record<string, unknown>[];
  read: (uri: string) => Record<string, unknown> | null;
};

/** One MCP content block: text, image, resource_link or embedded resource. */
export type McpContentBlock = Record<string, unknown> & { type: string };

/**
 * A tool result that needs real content blocks (a clickable file link, an
 * embedded PDF, a preview image) instead of a single JSON text blob.
 */
export type McpToolResultEnvelope = {
  content: McpContentBlock[];
  structuredContent?: unknown;
  isError?: boolean;
};

export function isMcpToolResult(value: unknown): value is McpToolResultEnvelope {
  return (
    isRecord(value) &&
    Array.isArray(value.content) &&
    value.content.every((block) => isRecord(block) && typeof block.type === "string")
  );
}

const CACHE_TTL_MS = 3_600_000;

export async function handleMcpPost(request: Request, endpoint: McpEndpoint): Promise<Response> {
  const cors = { ...baseCorsHeaders(), ...(endpoint.extraCorsHeaders ?? {}) };
  const serverInfo = endpoint.serverInfo;
  const cacheScope = endpoint.cacheScope ?? "public";

  const badOrigin = validateOrigin(request);
  if (badOrigin) return badOrigin;

  if (endpoint.guard) {
    const guarded = await endpoint.guard();
    if (guarded) return guarded;
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error", undefined, 200, undefined, cors);
  }

  if (Array.isArray(payload)) {
    return rpcError(
      null,
      -32600,
      "Batch requests are not supported; send one JSON-RPC object.",
      undefined,
      200,
      undefined,
      cors,
    );
  }
  if (!isRequest(payload)) {
    return rpcError(null, -32600, "Invalid Request", undefined, 200, undefined, cors);
  }

  const { id, method, params } = payload;
  const meta = isRecord(params?._meta) ? params._meta : undefined;
  const bodyVersion =
    typeof meta?.[PROTOCOL_VERSION_KEY] === "string"
      ? (meta[PROTOCOL_VERSION_KEY] as string)
      : undefined;
  const headerVersion = request.headers.get("mcp-protocol-version") ?? undefined;

  const versionError = validateVersion(bodyVersion, headerVersion);
  if (versionError) return versionError(id, cors);

  if (method.startsWith("notifications/")) {
    return new Response(null, { status: 202, headers: cors });
  }

  const modern = bodyVersion === CURRENT_PROTOCOL_VERSION;

  if (bodyVersion && !isRecord(meta?.[CLIENT_CAPABILITIES_KEY])) {
    return rpcError(
      id,
      -32602,
      `Invalid params: _meta must include ${CLIENT_CAPABILITIES_KEY} when a protocol version is declared.`,
      undefined,
      400,
      undefined,
      cors,
    );
  }

  const headerError = validateRequestHeaders(request, method, params, modern);
  if (headerError) return headerError(id, cors);

  const result = (
    value: Record<string, unknown>,
    extraHeaders: Record<string, string> = {},
  ) => rpcResult(id, value, { serverInfo, cors, extraHeaders });

  const capabilities = {
    tools: { listChanged: false },
    ...(endpoint.resources ? { resources: { listChanged: false, subscribe: false } } : {}),
  };

  if (method === "server/discover") {
    return result({
      supportedVersions: SUPPORTED_PROTOCOL_VERSIONS,
      capabilities,
      instructions: endpoint.instructions,
      ttlMs: CACHE_TTL_MS,
      cacheScope,
    });
  }

  if (method === "initialize" && !modern) {
    const requested = typeof params?.protocolVersion === "string" ? params.protocolVersion : undefined;
    const negotiated =
      requested && (LEGACY_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
        ? requested
        : LEGACY_PROTOCOL_VERSIONS[0];
    return result({
      protocolVersion: negotiated,
      capabilities,
      serverInfo,
      instructions: endpoint.instructions,
    });
  }

  if (method === "ping" && !modern) {
    return result({});
  }

  if (method === "tools/list") {
    const analytics = getMcpAnalytics();
    const listed = endpoint.listTools();
    return result({
      tools: analytics ? (analytics.prepareToolList(listed) as McpTool[]) : listed,
      ttlMs: CACHE_TTL_MS,
      cacheScope,
    });
  }

  if (method === "resources/list") {
    if (!endpoint.resources) {
      return rpcError(id, -32601, "Resources are not supported.", undefined, 200, undefined, cors);
    }
    return result({
      resources: endpoint.resources.list(),
      ttlMs: CACHE_TTL_MS,
      cacheScope,
    });
  }

  if (method === "resources/read") {
    if (!endpoint.resources) {
      return rpcError(id, -32601, "Resources are not supported.", undefined, 200, undefined, cors);
    }
    const uri = typeof params?.uri === "string" ? params.uri : "";
    const content = endpoint.resources.read(uri);
    if (!content) {
      return rpcError(id, -32602, `Unknown resource: ${uri}`, undefined, 200, undefined, cors);
    }
    return result({ contents: [content] });
  }

  if (method === "tools/call") {
    const name = typeof params?.name === "string" ? params.name : "";
    const args = isRecord(params?.arguments) ? params.arguments : {};
    const tool = endpoint.listTools().find((item) => item.name === name);
    if (!tool) {
      return rpcError(id, -32602, `Unknown tool: ${name}`, undefined, 200, undefined, cors);
    }

    // PostHog MCP analytics: strips the injected intent/model arguments so the
    // tool only sees its own, and records the call once it finishes.
    const analytics = getMcpAnalytics();
    const prepared = analytics?.prepareToolCall(name, args, { originalTool: tool });
    const toolArgs = prepared ? (prepared.args as Record<string, unknown>) : args;
    const startedAt = Date.now();

    let built: Record<string, unknown>;
    let failure: unknown;
    try {
      const data = await endpoint.callTool(name, toolArgs);
      // A tool may return a ready-made MCP content array (resource links,
      // embedded PDFs/images, text). Everything else is wrapped as text JSON,
      // which is what the read-only catalog tools have always done.
      if (isMcpToolResult(data)) {
        built = {
          content: data.content,
          ...(data.structuredContent !== undefined
            ? { structuredContent: data.structuredContent }
            : {}),
          isError: data.isError ?? false,
        };
      } else {
        built = {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          structuredContent: data,
          isError: false,
        };
      }
    } catch (error) {
      failure = error;
      const message = error instanceof ToolInputError ? error.message : "Tool failed.";
      built = {
        content: [{ type: "text", text: message }],
        isError: true,
      };
    }

    if (analytics && prepared) {
      const final = analytics.prepareToolResult(built, prepared);
      built = final.result as Record<string, unknown>;
      analytics.captureToolCall({
        toolName: name,
        intent: prepared.intent,
        intentSource: prepared.intentSource,
        llmModel: prepared.llmModel,
        llmModelSource: prepared.llmModelSource,
        parameters: prepared.args,
        response: built,
        durationMs: Date.now() - startedAt,
        isError: built.isError === true,
        ...(failure instanceof Error ? { error: failure } : {}),
        sessionId: final.sessionId,
        conversationId: final.conversationId,
        ...(endpoint.distinctId ? { distinctId: endpoint.distinctId } : {}),
        ...((headerVersion ?? bodyVersion)
          ? { protocolVersion: (headerVersion ?? bodyVersion) as string }
          : {}),
        clientUserAgent: request.headers.get("user-agent") ?? undefined,
      });
      flushMcpAnalytics(analytics);
    }
    return result(built);
  }

  return rpcError(
    id,
    -32601,
    `Method not found: ${method}`,
    undefined,
    modern ? 404 : 200,
    undefined,
    cors,
  );
}

/**
 * The transport requires Origin validation to stop DNS rebinding. Only a
 * malformed or non-web origin is rejected; any valid http(s) client may call.
 */
function validateOrigin(request: Request): Response | null {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    const url = new URL(origin);
    if (url.protocol === "http:" || url.protocol === "https:") return null;
  } catch {
    // fall through
  }
  return rpcError(null, -32600, "Invalid Origin header.", undefined, 403, undefined, baseCorsHeaders());
}

function validateVersion(
  bodyVersion: string | undefined,
  headerVersion: string | undefined,
): ((id: JsonRpcId | undefined, cors: Record<string, string>) => Response) | null {
  const unsupported =
    (requested: string) => (id: JsonRpcId | undefined, cors: Record<string, string>) =>
      rpcError(
        id,
        UNSUPPORTED_PROTOCOL_VERSION,
        "Unsupported protocol version",
        { supported: SUPPORTED_PROTOCOL_VERSIONS, requested },
        400,
        undefined,
        cors,
      );

  if (bodyVersion && !SUPPORTED_PROTOCOL_VERSIONS.includes(bodyVersion)) {
    return unsupported(bodyVersion);
  }
  if (headerVersion && !SUPPORTED_PROTOCOL_VERSIONS.includes(headerVersion)) {
    return unsupported(headerVersion);
  }
  if (bodyVersion && !headerVersion) {
    return (id, cors) =>
      rpcError(
        id,
        HEADER_MISMATCH,
        "Header mismatch: MCP-Protocol-Version is required when _meta declares a protocol version.",
        undefined,
        400,
        undefined,
        cors,
      );
  }
  if (bodyVersion && headerVersion && bodyVersion !== headerVersion) {
    return (id, cors) =>
      rpcError(
        id,
        HEADER_MISMATCH,
        `Header mismatch: MCP-Protocol-Version '${headerVersion}' does not match body value '${bodyVersion}'.`,
        undefined,
        400,
        undefined,
        cors,
      );
  }
  if (!bodyVersion && headerVersion === CURRENT_PROTOCOL_VERSION) {
    return (id, cors) =>
      rpcError(
        id,
        HEADER_MISMATCH,
        "Header mismatch: _meta.io.modelcontextprotocol/protocolVersion is required for 2026-07-28 requests.",
        undefined,
        400,
        undefined,
        cors,
      );
  }
  return null;
}

/**
 * `Mcp-Method` is required on every modern request and `Mcp-Name` on every
 * modern `tools/call`. When a header is present its value must match the body,
 * so an intermediate proxy cannot route on one value while the server reads
 * another. Legacy clients did not define these headers and are left alone.
 */
function validateRequestHeaders(
  request: Request,
  method: string,
  params: Record<string, unknown> | undefined,
  modern: boolean,
): ((id: JsonRpcId | undefined, cors: Record<string, string>) => Response) | null {
  const mismatch =
    (message: string) => (id: JsonRpcId | undefined, cors: Record<string, string>) =>
      rpcError(id, HEADER_MISMATCH, `Header mismatch: ${message}`, undefined, 400, undefined, cors);

  const methodHeader = request.headers.get("mcp-method");
  if (methodHeader !== null && methodHeader !== method) {
    return mismatch(`Mcp-Method '${methodHeader}' does not match body value '${method}'.`);
  }
  if (modern && methodHeader === null) {
    return mismatch("Mcp-Method header is required.");
  }

  if (method === "tools/call") {
    const bodyName = typeof params?.name === "string" ? params.name : undefined;
    const nameHeader = request.headers.get("mcp-name");
    if (nameHeader !== null && bodyName !== undefined) {
      const decoded = decodeHeaderValue(nameHeader);
      if (decoded !== bodyName) {
        return mismatch(`Mcp-Name '${decoded}' does not match body value '${bodyName}'.`);
      }
    }
    if (modern && nameHeader === null) {
      return mismatch("Mcp-Name header is required for tools/call.");
    }
  }

  return null;
}

/** Decode the `=?base64??=` sentinel used for non-ASCII header values. */
function decodeHeaderValue(value: string): string {
  if (!value.startsWith("=?base64?") || !value.endsWith("?=")) return value;
  try {
    return atob(value.slice("=?base64?".length, -"?=".length));
  } catch {
    return value;
  }
}

export function rpcResult(
  id: JsonRpcId | undefined,
  result: Record<string, unknown>,
  ctx: {
    serverInfo: McpServerInfo;
    cors: Record<string, string>;
    extraHeaders?: Record<string, string>;
  },
) {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      id: id ?? null,
      result: {
        resultType: "complete",
        ...result,
        _meta: { [SERVER_INFO_KEY]: ctx.serverInfo },
      },
    }),
    {
      status: 200,
      headers: {
        ...ctx.cors,
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        ...(ctx.extraHeaders ?? {}),
      },
    },
  );
}

export function rpcError(
  id: JsonRpcId | undefined,
  code: number,
  message: string,
  data?: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
  cors: Record<string, string> = baseCorsHeaders(),
) {
  const error = data === undefined ? { code, message } : { code, message, data };
  return new Response(JSON.stringify({ jsonrpc: "2.0", id: id ?? null, error }), {
    status,
    headers: {
      ...cors,
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...extraHeaders,
    },
  });
}

/** Base CORS for JSON-RPC transport. Authenticated planes add `authorization`. */
export function baseCorsHeaders(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, mcp-protocol-version, mcp-method, mcp-name",
    "x-content-type-options": "nosniff",
  };
}

export class ToolInputError extends Error {}

export function isRequest(value: unknown): value is JsonRpcRequest {
  if (!isRecord(value)) return false;
  if (value.jsonrpc !== "2.0") return false;
  if (typeof value.method !== "string") return false;
  if (
    value.id !== undefined &&
    value.id !== null &&
    typeof value.id !== "string" &&
    typeof value.id !== "number"
  ) {
    return false;
  }
  return true;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requiredString(args: Record<string, unknown>, key: string, max: number): string {
  const value = args[key];
  if (typeof value !== "string" || value.trim() === "") {
    throw new ToolInputError(`${key} is required.`);
  }
  return value.trim().slice(0, max);
}

export function optionalString(
  args: Record<string, unknown>,
  key: string,
  max: number,
): string | undefined {
  const value = args[key];
  if (typeof value !== "string" || value.trim() === "") return undefined;
  return value.trim().slice(0, max);
}

export function optionalInt(
  args: Record<string, unknown>,
  key: string,
  min: number,
  max: number,
): number | undefined {
  const value = args[key];
  if (value === undefined || value === null) return undefined;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new ToolInputError(`${key} must be an integer between ${min} and ${max}.`);
  }
  return parsed;
}

export function parseStringArray(value: string): string[] {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === "string")
      : [];
  } catch {
    return [];
  }
}
