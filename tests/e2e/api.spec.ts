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
  const response = await request.get("/api/v1/profiles/__missing_user__");
  expect(response.status()).toBe(404);

  const text = await response.text();
  const body = JSON.parse(text);
  expect(body.error.code).toBe("not_found");
  for (const banned of ["email", "phone", "password", "session", "notifyEmail"]) {
    expect(text.toLowerCase()).not.toContain(banned);
  }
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

test("modern MCP tools/list exposes fifteen read-only tools", async ({ request }) => {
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
  expect(body.result.tools).toHaveLength(15);
  for (const tool of body.result.tools) {
    expect(tool.name).toBeTruthy();
    expect(tool.inputSchema.type).toBe("object");
    expect(tool.annotations.readOnlyHint).toBe(true);
  }
  expect(body.result.ttlMs).toBeGreaterThan(0);
  expect(body.result.cacheScope).toBe("public");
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
