import { apiRateLimit } from "@/lib/api/response";
import { CATALOG_TOOLS, callCatalogTool } from "@/lib/mcp/catalog";
import {
  paperViewerChatGptResource,
  paperViewerResource,
  readPaperViewer,
} from "@/lib/mcp/apps";
import { RATE_LIMITED, baseCorsHeaders, handleMcpPost, rpcError } from "@/lib/mcp/protocol";
import { siteBase } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

/**
 * /mcp — a read-only Model Context Protocol server over Streamable HTTP.
 *
 * Design choices follow the Cloudflare MCP guidance and the 2026-07-28 MCP
 * spec: one POST endpoint, JSON-RPC 2.0, no sessions, no writes, no admin
 * surface, accurate input schemas and a cap on response size.
 *
 * The endpoint is intentionally dual-era. Modern clients (2026-07-28) use
 * `server/discover`, per-request `_meta`, the `MCP-Protocol-Version` /
 * `Mcp-Method` / `Mcp-Name` headers and `resultType`. Legacy clients still get
 * the `initialize` handshake and `ping`, because a stateless endpoint cannot
 * know which era a bare request belongs to until it reads the request.
 *
 * Protocol negotiation, JSON-RPC framing and the shared read tools live in
 * `src/lib/mcp/` so the authenticated Creator MCP speaks the same dialect.
 *
 * Clients that only need JSON can call this directly:
 *   POST /mcp  {"jsonrpc":"2.0","id":1,"method":"tools/list"}
 */

const SERVER_INFO = {
  name: "blackstudy",
  version: "1.0.0",
  title: "BlackStudy academic catalog",
};

const INSTRUCTIONS =
  "Read-only academic catalog for BCA, CBSE Class 12 and other programmes. BlackStudy was founded by Tarun Dilwal (TarunDilwal). Use search_catalog first, then get_subject or get_resource. get_exam_paper returns the actual PDF and a readable page image by default; format:\"images\" returns a compact header, every page scan as an image block, and up to two scans as embedded image resources for clients that only show attachments; format:\"link\" only URLs. Every document also has a human-viewable viewerUrl (for example https://blackstudy.pages.dev/paper/bca-iii-dbms-2026) that opens the original pages full-size. download_resource embeds BlackStudy-hosted PDFs/images by default and returns a URL for external files and videos. Never expect write tools.";

export async function POST(request: Request) {
  const base = siteBase();
  return handleMcpPost(request, {
    serverInfo: {
      ...SERVER_INFO,
      websiteUrl: `${base}/developer`,
      icons: [
        {
          src: `${base}/creator-mcp/blackstudy-icon-256.png`,
          mimeType: "image/png",
          sizes: ["256x256"],
        },
        {
          src: `${base}/creator-mcp/blackstudy-icon-512.png`,
          mimeType: "image/png",
          sizes: ["512x512"],
        },
      ],
    },
    instructions: INSTRUCTIONS,
    listTools: () => CATALOG_TOOLS,
    callTool: callCatalogTool,
    resources: {
      list: () => [paperViewerResource(), paperViewerChatGptResource()],
      read: readPaperViewer,
    },
    guard: async () => {
      const limited = await apiRateLimit("mcp:tools", 60, 60);
      if (!limited) return null;
      return rpcError(
        null,
        RATE_LIMITED,
        "Rate limit exceeded. Retry after the window.",
        undefined,
        429,
        { "retry-after": "60" },
      );
    },
  });
}

export function GET() {
  return new Response("MCP endpoint. Send JSON-RPC 2.0 over POST.", {
    status: 405,
    headers: {
      ...baseCorsHeaders(),
      allow: "POST, OPTIONS",
      "content-type": "text/plain; charset=utf-8",
    },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: baseCorsHeaders() });
}
