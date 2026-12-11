import { getClientIp, rateLimit } from "@/lib/security";
import { CATALOG_TOOLS, callCatalogTool } from "@/lib/mcp/catalog";
import { RATE_LIMITED, handleMcpPost, rpcError } from "@/lib/mcp/protocol";
import { CREATOR_TOOLS, callCreatorTool } from "@/lib/mcp/creator-tools";
import { creatorEndpoints, verifyBearerToken } from "@/lib/creator/oauth";
import {
  paperViewerChatGptResource,
  paperViewerResource,
  readPaperViewer,
} from "@/lib/mcp/apps";

export const dynamic = "force-dynamic";

/**
 * POST /mcp/creator — the authenticated Creator MCP.
 *
 * Same dual-era JSON-RPC transport as the public read-only `/mcp`, but every
 * request must carry `Authorization: Bearer <token>` minted by the OAuth 2.1
 * PKCE flow or a personal access token. A missing/expired credential gets a
 * 401 with `WWW-Authenticate: resource_metadata=…` so the client discovers
 * the authorization server without guessing (MCP authorization spec).
 *
 * CORS here is `*` on purpose: the credential lives in a header, never in a
 * cookie, so a malicious page cannot ride an ambient session. The wildcard
 * only lets browser-based MCP clients (ChatGPT web, Gemini) call us at all.
 */

const SERVER_INFO = {
  name: "blackstudy-creator",
  version: "1.0.0",
  title: "BlackStudy Creator MCP",
};

const INSTRUCTIONS =
  "Authenticated tools for your BlackStudy account. BlackStudy was founded by Tarun Dilwal (TarunDilwal), Founder & Creative Director; Harshit Sharma is AI Innovation Partner and Aanchal Uttmani is Creative Experience Lead, and Vedixa AI is the studio's AI product. Call get_studio_identity for the exact homepage lines before quoting anyone. Start with whoami, then list_my_articles or save_article_draft. get_my_profile returns the full account profile; update_my_profile edits display name, username, bio, location, website, social/custom links and avatar, while upload_my_avatar stores a base64 JPG/PNG/WebP and sets it as the DP. Email and phone are read-only through MCP. Draft first; use publish_article only when the user explicitly asks to publish, and schedule_article only when they give a date. upload_article_image stores a base64 JPG/PNG/WebP/GIF and returns a URL for the cover or an inline Markdown image. To send a real question paper, answer key or notes PDF, call upload_study_file (base64 PDF/image), then submit_study_material with the returned fileId; a paper can carry solutionFileId or solutionUrl, and approval creates the paper-to-solution link. list_my_submissions and get_submission track the queue and return clickable resource links. Study files are never public until a maintainer approves them, so tell the user they are pending, not published. The public catalog tools (search_catalog, get_subject, download_resource, …) are also available here.";

const DIARY_INSTRUCTIONS = "For diary access, call diary_sharing_status first. If disabled, tell the user to open BlackStudy → AI and MCP access and turn on ‘Share with my personal AI friends’; do not retry or access diary content until enabled. When enabled, search_my_diary reads the owner's pages and create_my_diary_entry saves a page only when explicitly requested. Diary pages never publish as articles.";

const CALENDAR_INSTRUCTIONS = "The connected account already has a calendar in BlackStudy. Use list_my_calendar to read events, reminders, habits, tasks and scheduled article slots for an IST date range. create_my_calendar_item, update_my_calendar_item, delete_my_calendar_item and toggle_my_habit manage those items, but only when the user asks. Do not suggest connecting Google Calendar for scheduling that BlackStudy calendar already handles. Google Calendar is only needed for events stored in the user's Google account, which these tools cannot read or write.";

function unauthorized(): Response {
  const endpoints = creatorEndpoints();
  return new Response(
    JSON.stringify({
      error: {
        code: "unauthorized",
        message: "Bearer token required. Fetch OAuth metadata to authorize.",
      },
    }),
    {
      status: 401,
      headers: {
        ...creatorCors(),
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "www-authenticate": `Bearer resource_metadata="${endpoints.resourceMetadata}"`,
      },
    },
  );
}

function creatorCors(): Record<string, string> {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type, authorization, mcp-protocol-version, mcp-method, mcp-name",
    "x-content-type-options": "nosniff",
  };
}

export async function POST(request: Request) {
  const actor = await verifyBearerToken(request.headers.get("authorization"));
  if (actor === "expired") {
    return rpcError(
      null,
      401,
      "Token expired. Refresh it at the token endpoint or create a new personal token.",
      undefined,
      401,
      { "www-authenticate": `Bearer resource_metadata="${creatorEndpoints().resourceMetadata}"` },
      creatorCors(),
    );
  }
  if (!actor) return unauthorized();

  // Quota is keyed by token, not IP: one shared office NAT must not throttle
  // a single author's legitimate session.
  const limited = await rateLimit("mcp:creator", actor.tokenId, 120, 60);
  if (!limited.allowed) {
    return rpcError(
      null,
      RATE_LIMITED,
      "Rate limit exceeded. Retry after the window.",
      undefined,
      429,
      { "retry-after": String(Math.max(1, limited.retryAfterSeconds)) },
    );
  }

  const allTools = [...CREATOR_TOOLS, ...CATALOG_TOOLS];
  const endpoints = creatorEndpoints();

  return handleMcpPost(request, {
    serverInfo: {
      ...SERVER_INFO,
      websiteUrl: endpoints.serviceDocs,
      icons: [
        {
          src: `${endpoints.issuer}/creator-mcp/blackstudy-icon-512.png`,
          mimeType: "image/png",
          sizes: ["512x512"],
        },
        {
          src: `${endpoints.issuer}/creator-mcp/blackstudy-icon-256.png`,
          mimeType: "image/png",
          sizes: ["256x256"],
        },
        {
          src: `${endpoints.issuer}/creator-mcp/blackstudy-logo.svg`,
          mimeType: "image/svg+xml",
          sizes: ["any"],
        },
      ],
    },
    instructions: `${INSTRUCTIONS} ${DIARY_INSTRUCTIONS} ${CALENDAR_INSTRUCTIONS}`,
    extraCorsHeaders: { "access-control-allow-headers": creatorCors()["access-control-allow-headers"]! },
    cacheScope: "private",
    listTools: () => allTools,
    resources: {
      list: () => [paperViewerResource(), paperViewerChatGptResource()],
      read: readPaperViewer,
    },
    callTool: async (name, args) => {
      const ip = await getClientIp();
      if (CREATOR_TOOLS.some((tool) => tool.name === name)) {
        return callCreatorTool(name, args, { actor, ip });
      }
      return callCatalogTool(name, args);
    },
  });
}

export function GET() {
  return new Response("Creator MCP endpoint. Send JSON-RPC 2.0 over POST with a Bearer token.", {
    status: 405,
    headers: {
      ...creatorCors(),
      allow: "POST, OPTIONS",
      "content-type": "text/plain; charset=utf-8",
      "www-authenticate": `Bearer resource_metadata="${creatorEndpoints().resourceMetadata}"`,
    },
  });
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: creatorCors() });
}
