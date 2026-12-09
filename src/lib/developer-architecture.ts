export type McpTierId = "live" | "creator" | "developer" | "admin";

export type McpTierSpec = {
  id: McpTierId;
  badge: string;
  name: string;
  tagline: string;
  status: "LIVE NOW" | "PLANNED" | "RESTRICTED PLAN";
  access: string;
  auth: string;
  endpoint: string;
  rateLimit: string;
  summary: string;
  tools: { name: string; scope: string; description: string }[];
  guarantees: string[];
  configSnippet: string;
};

export const LIVE_MCP_TOOLS: { name: string; description: string; sampleArgs: Record<string, unknown> }[] = [
  {
    name: "search_catalog",
    description: "Search published subjects, notes, papers, videos, links and community articles.",
    sampleArgs: { query: "DBMS" },
  },
  {
    name: "list_programmes",
    description: "List all indexed academic programmes with subject and resource counts.",
    sampleArgs: {},
  },
  {
    name: "list_universities",
    description: "List universities and boards with programme and semester coverage.",
    sampleArgs: {},
  },
  {
    name: "list_subjects",
    description: "Filter subjects by programme, university, semester, or search query.",
    sampleArgs: { programme: "BCA", semester: 3, limit: 5 },
  },
  {
    name: "get_subject",
    description: "Return one subject with published material, syllabus link, and syllabus units.",
    sampleArgs: { slug: "dbms" },
  },
  {
    name: "get_syllabus",
    description: "Return verified official syllabus units by subject slug (never invented).",
    sampleArgs: { subject: "dbms" },
  },
  {
    name: "get_question_papers",
    description: "Retrieve previous-year exam papers filterable by subject, programme, and year.",
    sampleArgs: { programme: "BCA", limit: 5 },
  },
  {
    name: "get_resource",
    description: "Fetch one note, paper, video, or reference link with provenance and licence.",
    sampleArgs: { slug: "normalisation-notes" },
  },
  {
    name: "download_resource",
    description: "Get a study file or a direct link; BlackStudy-hosted PDFs/images are embedded, external files return a URL.",
    sampleArgs: { slug: "normalisation-notes" },
  },
  {
    name: "list_articles",
    description: "List published community study guides and tutorials sorted newest first.",
    sampleArgs: { limit: 5 },
  },
  {
    name: "get_article",
    description: "Fetch one published article with its full YAML front-matter and Markdown body.",
    sampleArgs: { slug: "welcome" },
  },
  {
    name: "get_exam_schedule",
    description: "Fetch official IST exam timetable sessions and papers by programme.",
    sampleArgs: { programme: "BCA" },
  },
  {
    name: "get_exam_paper",
    description: "Read a published paper or answer key as extracted text, an embedded PDF, and PNG/JPG page images; link mode when asked.",
    sampleArgs: { documentId: "bca-iii-dbms-2026" },
  },
  {
    name: "get_paper_solutions",
    description: "Fetch previous-year question papers paired with official marking schemes and worked solutions.",
    sampleArgs: { subject: "dbms", limit: 5 },
  },
  {
    name: "get_solved_questions",
    description: "Fetch exam-style solved questions with worked Markdown answers by subject, marks (2/5/10), or year.",
    sampleArgs: { subject: "dbms", marks: 10 },
  },
  {
    name: "get_profile",
    description: "Fetch public creator DP, bio, social links, published articles, approved comments, and reviews (zero PII).",
    sampleArgs: { username: "tarun" },
  },
  {
    name: "get_studio_identity",
    description: "Return the founder, studio and creative leads with their exact homepage names and quotes.",
    sampleArgs: {},
  },
  {
    name: "get_site_index",
    description: "Return machine-readable links for sitemap, RSS, llms.txt, OpenAPI, and API v1.",
    sampleArgs: {},
  },
];

export const MCP_TIERS: McpTierSpec[] = [
  {
    id: "live",
    badge: "ACTIVE · PUBLIC READ-ONLY",
    name: "Catalog MCP (/mcp)",
    tagline: "Zero-auth Streamable HTTP MCP already running in production.",
    status: "LIVE NOW",
    access: "Public · Any IDE, CLI, or AI Agent",
    auth: "None (Stateless JSON-RPC 2.0)",
    endpoint: "POST /mcp",
    rateLimit: "60 req/min per IP",
    summary:
      "Existing read-only MCP endpoint supporting MCP 2026-07-28 server/discover plus legacy initialize & ping handshakes. Exposes 18 deterministic academic tools with strict input validation and zero private fields.",
    tools: LIVE_MCP_TOOLS.slice(0, 6).map((t) => ({
      name: t.name,
      scope: "read:public",
      description: t.description,
    })),
    guarantees: [
      "Read-only annotations on all 18 tools (destructiveHint: false)",
      "Zero emails, phone numbers, sessions, or admin data in responses",
      "Dual-era protocol negotiation (2026-07-28 + 2025-11-25 + 2025-06-18)",
    ],
    configSnippet: `{
  "mcpServers": {
    "blackstudy": {
      "type": "http",
      "url": "https://blackstudy.pages.dev/mcp"
    }
  }
}`,
  },
  {
    id: "creator",
    badge: "ACTIVE · AUTHENTICATED",
    name: "Creator MCP (/mcp/creator)",
    tagline: "Draft and publish study guides from Gemini, ChatGPT, Claude Code, Grok or any MCP client.",
    status: "LIVE NOW",
    access: "Signed-in authors · OAuth consent once, then headless",
    auth: "OAuth 2.1 + PKCE (S256) · Personal bearer token fallback",
    endpoint: "POST /mcp/creator",
    rateLimit: "120 requests/min per token · 20-40 saves/hr (same as web editor)",
    summary:
      "The authenticated writing plane. A user connects an AI client with the MCP server URL, approves once on BlackStudy, and from then on their AI drafts, edits and (only when asked) publishes articles as that account. The web editor's moderation, quota, cover and first-post rules are the exact same code path.",
    tools: [
      {
        name: "whoami",
        scope: "articles:read",
        description: "Which account the token acts as, its role, scopes and hourly quota.",
      },
      {
        name: "get_my_diary_streak",
        scope: "diary:streak:read",
        description: "Read current/best writing streak and seven daily marks only. Does not read diary content and does not require diary sharing to be enabled.",
      },
      {
        name: "diary_sharing_status / search_my_diary / create_my_diary_entry",
        scope: "diary:content (owner opt-in)",
        description: "Read/write the connected account's private diary only after the owner turns on Share with my personal AI friends. Never grants another person access.",
      },
      {
        name: "list_my_articles / get_my_article",
        scope: "articles:read",
        description: "Own drafts, pending, scheduled, published and rejected pieces with full Markdown.",
      },
      {
        name: "save_article_draft",
        scope: "articles:write",
        description: "Create or update a draft. Omitted fields keep their stored value; live pieces stay live.",
      },
      {
        name: "publish_article",
        scope: "articles:publish",
        description: "Publish when the user asks. Fails with exact fixes if the editorial gate blocks.",
      },
      {
        name: "get_setup_guide + 15 catalog read tools",
        scope: "read:public",
        description: "Client configs plus the full public catalog for research while writing.",
      },
    ],
    guarantees: [
      "Access token is bound to the user: authorId always comes from the token, never from the request",
      "Same editorial gate and moderation queue as the website, first article always reviewed",
      "sha256-only token storage; revoke from Gemini, Claude Code or /creator-mcp instantly",
    ],
    configSnippet: `{
  "mcpServers": {
    "blackstudy-creator": {
      "type": "http",
      "url": "https://blackstudy.pages.dev/mcp/creator",
      "headers": {
        "Authorization": "Bearer \${BLACKSTUDY_CREATOR_TOKEN}"
      }
    }
  }
}`,
  },
  {
    id: "developer",
    badge: "TIER 02 · DEVELOPER & AGENTS",
    name: "Developer MCP",
    tagline: "Extends live /mcp with schema inspection, skills indexing, and API validation.",
    status: "PLANNED",
    access: "Open-Source Maintainers, Client Builders & IDE Coding Agents",
    auth: "Public Read + Optional Project API Key",
    endpoint: "POST /mcp/developer (Builds on /mcp)",
    rateLimit: "120 req/min",
    summary:
      "Unifies the live 18-tool read-only catalog server with schema contract inspection (/openapi.json), llms.txt tree planning, Markdown extraction, and BlackStudy UI/security skill lookup so agents build accurate integrations on the first pass.",
    tools: [
      {
        name: "search_catalog + 17 live tools",
        scope: "catalog:read",
        description: "Full access to all 18 production tools already active on POST /mcp.",
      },
      {
        name: "inspect_openapi",
        scope: "schema:read",
        description: "Query live OpenAPI 3.1 paths, response envelopes, and query parameters.",
      },
      {
        name: "get_article_markdown",
        scope: "content:read",
        description: "Stream YAML front-matter + clean Markdown without scraping DOM HTML.",
      },
      {
        name: "list_workspace_skills",
        scope: "agent:playbook",
        description: "Inspect repository engineering rules and public blackstudy-catalog SKILL.md docs.",
      },
    ],
    guarantees: [
      "Built strictly as a non-breaking superset of existing POST /mcp",
      "Never exposes private routes, PII columns, or admin tokens",
      "Deterministic JSON + Markdown outputs engineered for LLM context budgets",
    ],
    configSnippet: `{
  "mcpServers": {
    "blackstudy-dev": {
      "type": "http",
      "url": "https://blackstudy.pages.dev/mcp",
      "notes": "Live today at /mcp; extended schema & skill tools queued in Developer MCP roadmap"
    }
  }
}`,
  },
  {
    id: "admin",
    badge: "TIER 03 · RESTRICTED OPERATORS",
    name: "Admin MCP",
    tagline: "Privileged moderation & health plane — NOT for public distribution.",
    status: "RESTRICTED PLAN",
    access: "Site Operators Only (Never Public / Never Advertised in llms.txt)",
    auth: "Cloudflare Access mTLS + Admin HMAC Session + Audit Log",
    endpoint: "Private Worker Route (Isolated)",
    rateLimit: "Strict Per-Operator Quota + Full D1 Audit Trail",
    summary:
      "Reserved exclusively for platform operators handling moderation queues, community reports triage, verified badges, link audits, and IndexNow flushes. Note: robots.txt Disallow and meta noindex on /admin are SEO directives only — never security controls.",
    tools: [
      {
        name: "list_moderation_queue",
        scope: "admin:moderation:read",
        description: "Review pending articles, unapproved links, and open content_reports.",
      },
      {
        name: "decide_content_report",
        scope: "admin:moderation:write",
        description: "Hide abusive reviews/comments or dismiss triaged community flags.",
      },
      {
        name: "set_verified_badge",
        scope: "admin:users:verify",
        description: "Grant or revoke verified account status cleanly with reason audit.",
      },
      {
        name: "run_link_health_audit",
        scope: "admin:seo:audit",
        description: "Trigger SSRF-safe broken-link checks across external library links.",
      },
      {
        name: "flush_indexnow_queue",
        scope: "admin:seo:indexnow",
        description: "Submit queued URL changes to participating search engines.",
      },
    ],
    guarantees: [
      "Explicit separation: robots.txt disallow & noindex are SEO hints, NEVER auth checks",
      "Every call verifies cryptographic session + origin + Cloudflare Access policy",
      "Destructive or mass operations require explicit two-step confirmation tokens",
    ],
    configSnippet: `// RESTRICTED — Not publicly connectable.
// Requires Cloudflare Access Service Token + Admin Operator Role.
// Public /admin navigation links are hidden; direct route enforces getAdminSession().`,
  },
];

export const AGENTIC_WORKFLOW_STAGES = [
  {
    step: "01",
    phase: "Discovery & Policy Gate",
    endpoint: "/robots.txt · /sitemap.xml",
    summary:
      "Agents check crawler rules first: search and user-fetch bots index public study material, while model-training crawlers stay opt-in. /admin disallow + noindex act as SEO directives only.",
  },
  {
    step: "02",
    phase: "Manifest & Schema Load",
    endpoint: "/llms.txt · /openapi.json",
    summary:
      "One request to /llms.txt yields every course, subject, article Markdown link, and discovery surface. OpenAPI 3.1 documents every /api/v1 REST parameter and response envelope.",
  },
  {
    step: "03",
    phase: "Deterministic Tool Calls",
    endpoint: "POST /mcp (12 Live Tools)",
    summary:
      "Call search_catalog, list_subjects, get_syllabus, get_question_papers, or get_article directly over Streamable HTTP JSON-RPC 2.0 with read-only provenance metadata.",
  },
  {
    step: "04",
    phase: "Skills & Rules",
    endpoint: "/api/v1/skills · skills/*/SKILL.md",
    summary:
      "External agents download blackstudy-catalog SKILL.md via /api/v1/skills; repo contributors load all 16 local SKILL.md playbooks for UI, security, and Workers deploys.",
  },
  {
    step: "05",
    phase: "Scoped Creator & Operator Planes",
    endpoint: "Creator MCP · Admin MCP (Planned)",
    summary:
      "Upcoming write automation isolates Creator MCP behind user OAuth PKCE tokens and locks Admin MCP behind Cloudflare Access + HMAC operator sessions.",
  },
];

export type SkillEntry = {
  id: string;
  category: "UI & Design" | "Security & Quality" | "Agentic Workflow" | "Research & Infra";
  summary: string;
  trigger: string;
};

export const WORKSPACE_SKILLS: SkillEntry[] = [
  {
    id: "blackstudy-ui",
    category: "UI & Design",
    summary: "BlackStudy editorial tokens, component vocabulary, 390px mobile-first & accessibility pass.",
    trigger: "Designing or updating any page, card, or layout",
  },
  {
    id: "frontend-ui-engineering",
    category: "UI & Design",
    summary: "Composable React 19 UI architecture, contrast/WCAG rules, and state separation.",
    trigger: "Interactive portals, tabs, modals, or responsive components",
  },
  {
    id: "no-ai-slop",
    category: "UI & Design",
    summary: "Eliminates hype copy, bloated card wrappers, and fake placeholder stats.",
    trigger: "Pre-ship audit of UI, headings, and documentation copy",
  },
  {
    id: "our-voice",
    category: "UI & Design",
    summary: "Direct, concise, student-respectful tone without marketing filler.",
    trigger: "Writing release notes, PR bodies, or product copy",
  },
  {
    id: "security-audit",
    category: "Security & Quality",
    summary: "Produces SEC-1..10 change reviews verifying origin, auth, SQL parameterization, and CSP.",
    trigger: "Any touch on auth, forms, D1 migrations, headers, or MCP",
  },
  {
    id: "security-best-practices",
    category: "Security & Quality",
    summary: "Language-specific TypeScript / Next.js / Worker hardening checks.",
    trigger: "API endpoints, cookies, file uploads, and Server Actions",
  },
  {
    id: "code-review-and-quality",
    category: "Security & Quality",
    summary: "Multi-axis correctness, duplication, edge-case, and regression review.",
    trigger: "Before committing or declaring changes ready",
  },
  {
    id: "dispatching-parallel-agents",
    category: "Agentic Workflow",
    summary: "Splits independent modules across isolated agents cleanly without shared state collisions.",
    trigger: "2+ orthogonal coding or research tracks",
  },
  {
    id: "timeboxed-work",
    category: "Agentic Workflow",
    summary: "Deterministic milestone tracking and strict handoff discipline under time limits.",
    trigger: "Multi-phase migrations and deadline builds",
  },
  {
    id: "git-workflow-and-versioning",
    category: "Agentic Workflow",
    summary: "Clean branch hygiene, atomic diffs, and review snapshot verification.",
    trigger: "Splitting or preparing review branches",
  },
  {
    id: "gh-address-comments",
    category: "Agentic Workflow",
    summary: "Fetch PR review comments over gh CLI, fix root causes, and draft plain replies.",
    trigger: "Resolving open GitHub pull request feedback",
  },
  {
    id: "web-ui-extractor",
    category: "Research & Infra",
    summary: "Extracts layout geometry and CSS tokens from live references cleanly into workspace templates.",
    trigger: "Rebuilding reference experiences inside local palette",
  },
  {
    id: "page-layout-extractor",
    category: "Research & Infra",
    summary: "Audits page grids, section spacing, and visual hierarchy across desktop and mobile.",
    trigger: "Comparing rendered layouts against reference frames",
  },
  {
    id: "cloudflare-deploy",
    category: "Research & Infra",
    summary: "OpenNext + Cloudflare Workers, D1 migrations, and Worker runtime configuration.",
    trigger: "D1 bindings, wrangler config, edge deployments",
  },
  {
    id: "web-fetch",
    category: "Research & Infra",
    summary: "Safe URL retrieval and structured extraction of external docs & specs.",
    trigger: "Reading documentation URLs or linked issues",
  },
  {
    id: "web-research",
    category: "Research & Infra",
    summary: "Multi-source verification and technical comparison without link dumps.",
    trigger: "Comparing specs or verifying protocol rules",
  },
];

export const DEV_FAQS = [
  {
    q: "Is an MCP server already live right now?",
    a: "Yes. POST /mcp is live and read-only today with 18 tools (search_catalog, get_subject, get_question_papers, get_exam_schedule, get_exam_paper, get_paper_solutions, get_resource and more). It uses Streamable HTTP JSON-RPC 2.0 and needs no API key.",
  },
  {
    q: "Why split the roadmap into Creator MCP, Developer MCP, and Admin MCP?",
    a: "Separation of privilege. Public developers and research bots never need write scopes; creators need scoped article authoring without seeing moderation tools; operators need strict isolated auth and audit logs that should never sit alongside public endpoints.",
  },
  {
    q: "Wait — if /admin is hidden from nav and in robots.txt, is it secure?",
    a: "No! Hiding links and adding Disallow: /admin in robots.txt or meta noindex are SEO/UX directives only, NEVER security boundaries. Actual security lives in server-side getAdminSession() HMAC verification, assertSameOrigin() CSRF checks, and per-action RBAC.",
  },
  {
    q: "How should AI agents read BlackStudy articles cleanly?",
    a: "Start at /llms.txt for the full index, or append /index.md to any article URL (for example /articles/<slug>/index.md) to fetch clean YAML front-matter plus Markdown without parsing HTML.",
  },
  {
    q: "Are Playwright tests, email, or phone numbers ever exposed via API/MCP?",
    a: "Never. Both /api/v1 and /mcp select public catalog columns and public profile fields only. Emails, phone numbers, password hashes, sessions, and private moderation notes stay physically excluded from serialization.",
  },
];
