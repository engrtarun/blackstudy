import { expect, test } from "@playwright/test";

/**
 * Public API, feed and MCP contract. The backend is read-only; these tests
 * prove the envelope, pagination, privacy shape and the dual-era MCP handshake.
 */

const MODERN_VERSION = "2026-07-28";
const META = {
  "io.modelcontextprotocol/protocolVersion": MODERN_VERSION,
  "io.modelcontextprotocol/clientCapabilities": {},
};

function modernHeaders(method: string, name?: string) {
  return {
    "MCP-Protocol-Version": MODERN_VERSION,
    "Mcp-Method": method,
    ...(name ? { "Mcp-Name": name } : {}),
  };
}

test("API index describes a read-only, keyless surface", async ({ request }) => {
  const response = await request.get("/api/v1");
  expect(response.status()).toBe(200);
  expect(response.headers()["access-control-allow-origin"]).toBe("*");
  expect(response.headers()["cache-control"]).toContain("public");

  const body = await response.json();
  expect(body.data.readOnly).toBe(true);
  expect(body.data.authentication).toBe("none");
  expect(body.data.endpoints.length).toBeGreaterThanOrEqual(13);
  expect(body.data.entrypoints.atom).toContain("/atom.xml");
});

test("subject list paginates and hides internal columns", async ({ request }) => {
  const response = await request.get("/api/v1/subjects?pageSize=5");
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(Array.isArray(body.data)).toBe(true);
  expect(body.data.length).toBeLessThanOrEqual(5);
  expect(body.meta.pageSize).toBe(5);
  expect(body.meta.total).toBeGreaterThan(0);

  const subject = body.data[0];
  expect(subject.slug).toBeTruthy();
  expect(subject.links.api).toContain("/api/v1/subjects/");
  // `indexable` is an editorial switch, not public API data.
  expect(subject.indexable).toBeUndefined();
  // Optional dates are normalised: never an empty string.
  expect(subject.updatedAt).toBeTruthy();
});

test("programmes include the curated CBSE course", async ({ request }) => {
  const response = await request.get("/api/v1/programmes");
  expect(response.status()).toBe(200);

  const body = await response.json();
  const cbse = body.data.find(
    (programme: { slug: string }) => programme.slug === "class-12-cbse",
  );
  expect(cbse).toBeDefined();
  expect(cbse.source).toBe("curated");
  expect(cbse.subjectCount).toBe(7);
});

test("resources expose provenance and link status separately", async ({ request }) => {
  const response = await request.get("/api/v1/resources?pageSize=1");
  expect(response.status()).toBe(200);

  const body = await response.json();
  const resource = body.data[0];
  expect(resource.provenance).toBeDefined();
  expect(["pending", "link_verified", "source_verified", "academically_verified", "needs_review", "broken", "archived"]).toContain(
    resource.provenance.verificationStatus,
  );
  expect(["unknown", "working", "redirected", "unavailable"]).toContain(
    resource.provenance.linkStatus,
  );
  // Internal relation ids are not part of the public shape.
  expect(resource.subjectId).toBeUndefined();
});

test("missing subject is a 404 envelope, not a crash", async ({ request }) => {
  const response = await request.get("/api/v1/subjects/not-a-real-subject");
  expect(response.status()).toBe(404);

  const body = await response.json();
  expect(body.error.code).toBe("not_found");
  expect(typeof body.error.message).toBe("string");
});

test("short search query is a 400 envelope", async ({ request }) => {
  const response = await request.get("/api/v1/search?q=x");
  expect(response.status()).toBe(400);

  const body = await response.json();
  expect(body.error.code).toBe("invalid_query");
});

test("search groups subjects, resources and articles", async ({ request }) => {
  const response = await request.get("/api/v1/search?q=Database");
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.data.query).toBe("Database");
  expect(Array.isArray(body.data.subjects)).toBe(true);
  expect(Array.isArray(body.data.resources)).toBe(true);
  expect(Array.isArray(body.data.articles)).toBe(true);
  expect(body.data.subjects.length).toBeLessThanOrEqual(5);
  expect(body.meta.counts.subjects).toBeGreaterThan(0);
});

test("missing profile is not found and carries no personal data", async ({
  request,
}) => {
  // A syntactically valid username that no row owns, so the request reaches
  // the profile lookup instead of stopping at format validation.
  const response = await request.get("/api/v1/profiles/zz-missing-profile-9f3a");
  expect(response.status()).toBe(404);

  const text = await response.text();
  const body = JSON.parse(text);
  expect(body.error.code).toBe("not_found");
  for (const banned of ["email", "phone", "password", "session", "notifyEmail"]) {
    expect(text.toLowerCase()).not.toContain(banned);
  }
});

test("malformed profile username is a 400 envelope", async ({ request }) => {
  const response = await request.get("/api/v1/profiles/__missing_user__");
  expect(response.status()).toBe(400);

  const body = await response.json();
  expect(body.error.code).toBe("invalid_username");
});

test("OpenAPI is 3.1 and covers every implemented path", async ({ request }) => {
  const response = await request.get("/openapi.json");
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.openapi).toBe("3.1.0");
  expect(body.info.title).toContain("BlackStudy");

  for (const path of [
    "/api/v1",
    "/api/v1/programmes",
    "/api/v1/universities",
    "/api/v1/subjects",
    "/api/v1/subjects/{slug}",
    "/api/v1/resources",
    "/api/v1/resources/{slug}",
    "/api/v1/papers",
    "/api/v1/questions",
    "/api/v1/articles",
    "/api/v1/articles/{slug}",
    "/api/v1/profiles/{username}",
    "/api/v1/exams",
    "/api/v1/search",
    "/api/v1/skills",
    "/llms.txt",
    "/feed.xml",
    "/atom.xml",
  ]) {
    expect(body.paths[path], `OpenAPI documents ${path}`).toBeDefined();
  }
});

test("Atom feed and papers/questions API + Markdown routes work with cursor pagination", async ({
  request,
}) => {
  const atomRes = await request.get("/atom.xml");
  expect(atomRes.status()).toBe(200);
  expect(atomRes.headers()["content-type"]).toContain("application/atom+xml");
  expect(await atomRes.text()).toContain('<feed xmlns="http://www.w3.org/2005/Atom"');

  const papersRes = await request.get("/api/v1/papers?subject=dbms");
  expect(papersRes.status()).toBe(200);
  const papersBody = await papersRes.json();
  expect(Array.isArray(papersBody.data)).toBe(true);
  expect("nextCursor" in papersBody.meta).toBe(true);

  const qRes = await request.get("/api/v1/questions?subject=dbms&marks=10");
  expect(qRes.status()).toBe(200);
  const qBody = await qRes.json();
  expect(Array.isArray(qBody.data)).toBe(true);
  expect(qBody.data.length).toBeGreaterThan(0);

  const mdSubj = await request.get("/subjects/dbms.md");
  expect(mdSubj.status()).toBe(200);
  expect(mdSubj.headers()["content-type"]).toContain("text/markdown");
  expect(await mdSubj.text()).toContain("# Database Management Systems");

  const mdLib = await request.get("/library/dbms-normalisation-cheatsheet.md");
  expect(mdLib.status()).toBe(200);
  expect(mdLib.headers()["content-type"]).toContain("text/markdown");

  // Cron endpoint must fail closed without a Bearer CRON_SECRET.
  const cronRes = await request.post("/api/internal/cron");
  expect([401, 503]).toContain(cronRes.status());
});

test("RSS feed is a well-formed channel", async ({ request }) => {
  const response = await request.get("/feed.xml");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("application/rss+xml");

  const body = await response.text();
  expect(body).toContain('<rss version="2.0"');
  expect(body).toContain("<channel>");
  expect(body).toContain("</channel>");
  expect(body).toContain("</rss>");
});

test("llms.txt points at the machine-readable entry points", async ({ request }) => {
  const response = await request.get("/llms.txt");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toContain("text/plain");

  const body = await response.text();
  expect(body).toContain("/openapi.json");
  expect(body).toContain("/mcp");
  expect(body).toContain("/feed.xml");
  expect(body).toContain("/courses/class-12-cbse");
});

test("legacy MCP initialize still negotiates a protocol", async ({ request }) => {
  const response = await request.post("/mcp", {
    data: {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: { protocolVersion: "2025-06-18" },
    },
  });
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.result.protocolVersion).toBe("2025-06-18");
  expect(body.result.serverInfo.name).toBe("blackstudy");
  expect(body.result.capabilities.tools).toBeDefined();
});

test("modern MCP server/discover returns versions and cache hints", async ({
  request,
}) => {
  const response = await request.post("/mcp", {
    headers: modernHeaders("server/discover"),
    data: {
      jsonrpc: "2.0",
      id: 2,
      method: "server/discover",
      params: { _meta: META },
    },
  });
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.result.resultType).toBe("complete");
  expect(body.result.supportedVersions).toContain(MODERN_VERSION);
  expect(body.result.capabilities.tools).toBeDefined();
  expect(typeof body.result.ttlMs).toBe("number");
  expect(body.result.cacheScope).toBe("public");
  expect(
    body.result._meta["io.modelcontextprotocol/serverInfo"].name,
  ).toBe("blackstudy");
});

test("modern MCP tools/list exposes eighteen read-only tools", async ({ request }) => {
  const response = await request.post("/mcp", {
    headers: modernHeaders("tools/list"),
    data: {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/list",
      params: { _meta: META },
    },
  });
  expect(response.status()).toBe(200);

  const body = await response.json();
  expect(body.result.tools).toHaveLength(18);
  for (const tool of body.result.tools) {
    expect(tool.name).toBeTruthy();
    expect(tool.inputSchema.type).toBe("object");
    expect(tool.annotations.readOnlyHint).toBe(true);
  }
  expect(body.result.ttlMs).toBeGreaterThan(0);
  expect(body.result.cacheScope).toBe("public");
});

test("exam paper tool returns extracted text and a PDF link", async ({ request }) => {
  const response = await request.post("/mcp", {
    headers: modernHeaders("tools/call", "get_exam_paper"),
    data: {
      jsonrpc: "2.0",
      id: 16,
      method: "tools/call",
      params: {
        _meta: META,
        name: "get_exam_paper",
        arguments: {
          documentId: "bca-iii-dbms-2026",
          includePdf: false,
        },
      },
    },
  });
  expect(response.status()).toBe(200);

  const body = await response.json();
  const result = body.result;
  expect(result.structuredContent.document.paperCode).toBe("0322302");
  expect(result.structuredContent.embeddedPdf).toBe(false);
  expect(result.structuredContent.document.viewerUrl).toContain("/paper/bca-iii-dbms-2026");

  const text = result.content.find(
    (block: { type: string }) => block.type === "text",
  )?.text;
  expect(text).toContain("Course Code: 0322302");
  expect(text).toContain("Explain two-phase locking");

  const link = result.content.find(
    (block: { type: string }) => block.type === "resource_link",
  );
  expect(link.uri).toContain("/exams/bca-iii-dbms-2026.pdf");
  expect(link.mimeType).toBe("application/pdf");

  expect(result.structuredContent.embeddedImages).toBe(1);
  const image = result.content.find(
    (block: { type: string }) => block.type === "image",
  );
  expect(image.mimeType).toBe("image/png");
  expect(image.data.length).toBeGreaterThan(1000);
  expect(result.structuredContent.document.attachmentUrl).toContain(
    "/api/download/bca-iii-dbms-2026.pdf",
  );
});

test("exam paper tool can return page images or link-only mode", async ({ request }) => {
  const images = await request.post("/mcp", {
    headers: modernHeaders("tools/call", "get_exam_paper"),
    data: {
      jsonrpc: "2.0",
      id: 17,
      method: "tools/call",
      params: {
        _meta: META,
        name: "get_exam_paper",
        arguments: {
          documentId: "bca-iii-dbms-2026",
          format: "images",
          page: 2,
          imageFormat: "jpg",
        },
      },
    },
  });
  expect(images.status()).toBe(200);
  const imageBody = await images.json();
  expect(imageBody.result.structuredContent.embeddedImages).toBe(1);
  expect(imageBody.result.structuredContent.embeddedImageResources).toBe(1);
  const jpg = imageBody.result.content.find(
    (block: { type: string }) => block.type === "image",
  );
  expect(jpg.mimeType).toBe("image/jpeg");
  expect(jpg.data.length).toBeGreaterThan(1000);
  const jpgResource = imageBody.result.content.find(
    (block: { type: string; resource?: { mimeType?: string } }) =>
      block.type === "resource" && block.resource?.mimeType === "image/jpeg",
  );
  expect(jpgResource).toBeTruthy();
  expect(jpgResource.resource.blob.length).toBeGreaterThan(1000);

  const imageText = imageBody.result.content.find(
    (block: { type: string }) => block.type === "text",
  )?.text;
  expect(imageText).toContain("![");
  expect(imageText).toContain("page-02.jpg");
  // Image mode stays compact: the full extracted text belongs to format:"file".
  expect(imageText).not.toContain("Explain two-phase locking");

  const viewer = await request.get("/paper/bca-iii-dbms-2026");
  expect(viewer.status()).toBe(200);
  const viewerHtml = await viewer.text();
  expect(viewerHtml).toContain("page-01.png");
  expect(viewerHtml).toContain("Download PDF");

  const links = await request.post("/mcp", {
    headers: modernHeaders("tools/call", "get_exam_paper"),
    data: {
      jsonrpc: "2.0",
      id: 18,
      method: "tools/call",
      params: {
        _meta: META,
        name: "get_exam_paper",
        arguments: {
          documentId: "bca-iii-dbms-2026-answer-key",
          format: "link",
        },
      },
    },
  });
  expect(links.status()).toBe(200);
  const linkBody = await links.json();
  expect(linkBody.result.structuredContent.embeddedPdf).toBe(false);
  expect(linkBody.result.structuredContent.embeddedImages).toBe(0);
  expect(
    linkBody.result.content.some(
      (block: { type: string }) => block.type === "resource" || block.type === "image",
    ),
  ).toBe(false);
  expect(
    linkBody.result.content.some(
      (block: { type: string; uri?: string }) =>
        block.type === "resource_link" && block.uri?.includes("/api/download/"),
    ),
  ).toBe(true);
});

test("MCP Apps paper viewer is discoverable and serves HTML", async ({ request }) => {
  const tools = await request.post("/mcp", {
    headers: modernHeaders("tools/list"),
    data: { jsonrpc: "2.0", id: 19, method: "tools/list", params: { _meta: META } },
  });
  expect(tools.status()).toBe(200);
  const toolsBody = await tools.json();
  const paperTool = toolsBody.result.tools.find(
    (tool: { name: string }) => tool.name === "get_exam_paper",
  );
  expect(paperTool._meta.ui.resourceUri).toBe("ui://blackstudy/paper-viewer");

  const list = await request.post("/mcp", {
    headers: modernHeaders("resources/list"),
    data: { jsonrpc: "2.0", id: 20, method: "resources/list", params: { _meta: META } },
  });
  expect(list.status()).toBe(200);
  const listBody = await list.json();
  const resource = listBody.result.resources.find(
    (item: { uri: string }) => item.uri === "ui://blackstudy/paper-viewer",
  );
  expect(resource.mimeType).toBe("text/html;profile=mcp-app");

  const read = await request.post("/mcp", {
    headers: modernHeaders("resources/read"),
    data: {
      jsonrpc: "2.0",
      id: 21,
      method: "resources/read",
      params: { _meta: META, uri: "ui://blackstudy/paper-viewer" },
    },
  });
  expect(read.status()).toBe(200);
  const readBody = await read.json();
  const content = readBody.result.contents[0];
  expect(content.mimeType).toBe("text/html;profile=mcp-app");
  expect(content.text).toContain("BlackStudy / exam paper");
  expect(content._meta.ui.csp.resourceDomains[0]).toContain("http");
});

test("exam paper attachment route sends the real PDF as a download", async ({ request }) => {
  const response = await request.get("/api/download/bca-iii-dbms-2026.pdf");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["content-disposition"]).toContain("attachment");
  expect((await response.body()).byteLength).toBe(104569);
});

test("modern tools/call needs Mcp-Name and matches it to the body", async ({
  request,
}) => {
  const missing = await request.post("/mcp", {
    headers: modernHeaders("tools/call"),
    data: {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: { _meta: META, name: "list_programmes", arguments: {} },
    },
  });
  expect(missing.status()).toBe(400);
  expect((await missing.json()).error.code).toBe(-32020);

  const mismatch = await request.post("/mcp", {
    headers: modernHeaders("tools/call", "list_universities"),
    data: {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: { _meta: META, name: "list_programmes", arguments: {} },
    },
  });
  expect(mismatch.status()).toBe(400);
  expect((await mismatch.json()).error.code).toBe(-32020);
});

test("modern MCP rejects a version mismatch with -32020", async ({ request }) => {
  const response = await request.post("/mcp", {
    headers: {
      "MCP-Protocol-Version": "2025-06-18",
      "Mcp-Method": "tools/list",
    },
    data: {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/list",
      params: { _meta: META },
    },
  });
  expect(response.status()).toBe(400);

  const body = await response.json();
  expect(body.error.code).toBe(-32020);
});

test("modern unknown method is an HTTP 404", async ({ request }) => {
  const response = await request.post("/mcp", {
    headers: modernHeaders("does/not/exist"),
    data: {
      jsonrpc: "2.0",
      id: 7,
      method: "does/not/exist",
      params: { _meta: META },
    },
  });
  expect(response.status()).toBe(404);

  const body = await response.json();
  expect(body.error.code).toBe(-32601);
});

test("MCP GET is 405 and OPTIONS is CORS-open", async ({ request }) => {
  const get = await request.get("/mcp");
  expect(get.status()).toBe(405);

  const options = await request.fetch("/mcp", { method: "OPTIONS" });
  expect(options.status()).toBe(204);
  expect(options.headers()["access-control-allow-origin"]).toBe("*");
});
