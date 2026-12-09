export interface MdnNavGroup {
  group: string;
  items: { id: string; title: string; badge?: string }[];
}

export const MDN_SIDEBAR_GROUPS: MdnNavGroup[] = [
  {
    group: "Getting Started",
    items: [
      { id: "overview", title: "Platform Overview" },
      { id: "quickstarts", title: "Human & Agent Quickstarts", badge: "Start" },
    ],
  },
  {
    group: "Architecture & Data",
    items: [
      { id: "d1-schema", title: "D1 Data Model (20 Tables)", badge: "SQLite" },
      { id: "provenance", title: "Provenance & Verification" },
    ],
  },
  {
    group: "Web Application Routes",
    items: [
      { id: "web-routes", title: "Public, Auth & Board Routes" },
      { id: "error-boundary", title: "Error & 404 Robot Boundary" },
    ],
  },
  {
    group: "HTTP & REST APIs",
    items: [
      { id: "rest-api-v1", title: "Public REST /api/v1 (16)" },
      { id: "internal-apis", title: "App Operational APIs" },
      { id: "markdown-feeds", title: "Markdown, RSS, Atom & llms.txt" },
    ],
  },
  {
    group: "MCP Protocol & Workflows",
    items: [
      { id: "live-mcp", title: "Live POST /mcp (15 Tools)", badge: "LIVE" },
      { id: "diary-mcp", title: "Personal Diary & MCP Access", badge: "PRIVATE" },
      { id: "mcp-tiers", title: "3-Tier MCP Roadmap" },
    ],
  },
  {
    group: "Users, Trust & Discussions",
    items: [
      { id: "verified-perks", title: "Verified Account Perks" },
      { id: "discussions", title: "Reddit Threads, Reposts & Save" },
    ],
  },
  {
    group: "Security, Limits & SEO",
    items: [
      { id: "security-seo", title: "Crypto, CSRF & SEO vs Auth" },
      { id: "crawlers", title: "Crawler Registry & Headers" },
    ],
  },
  {
    group: "UI Systems & Skills",
    items: [
      { id: "ui-skills", title: "Dual Surfaces & 14 Skills" },
      { id: "faq", title: "Reference FAQ" },
    ],
  },
];

export const D1_SCHEMA_GROUPS = [
  {
    domain: "Academic Catalog",
    tables: [
      { name: "subjects", role: "Courses, semester index, programme code, syllabusUrl, indexable flag" },
      { name: "syllabus_units", role: "Ordered verified unit numbers, topics, session effective dates, and diff changelog" },
      { name: "solved_questions", role: "Exam-style 2/5/10 mark solved questions with Markdown worked solutions" },
      { name: "paper_solutions", role: "Explicit links pairing past papers with marking schemes, PDFs, and walkthroughs" },
      { name: "crawler_daily_stats", role: "Daily bot-family verification & self-audit aggregates (no raw IPs)" },
      { name: "resources", role: "Notes, papers, YouTube videos, links + provenance & verificationStatus" },
      { name: "contributions", role: "Public link submissions queued for admin approval" },
      { name: "exam_sessions", role: "Official programme exam session windows and date-sheet notes" },
      { name: "exam_papers", role: "Subject exam dates in IST, paper codes, shift timings, sessions" },
    ],
  },
  {
    domain: "Identity & Creator Studio",
    tables: [
      { name: "users", role: "Accounts with username, role, avatarUrl, bio, trusted, verifiedBadge, ban status" },
      { name: "user_sessions", role: "Hashed cookie session tokens paired with expiry and revocation" },
      { name: "articles", role: "Community tutorials/study guides, series links, Markdown/HTML bodies" },
      { name: "article_reposts", role: "User repost relationships displayed inside public profile Reposts tab" },
      { name: "user_follows", role: "Creator follow graph powering dashboard metrics and notifications" },
      { name: "media_uploads", role: "Validated image/media attachments bound to authenticated uploaders" },
    ],
  },
  {
    domain: "Community, Moderation & Platform",
    tables: [
      { name: "reviews", role: "Course/resource reviews sorted verified-first with realism avatars" },
      { name: "comments", role: "Reddit-style nested recursive parentId discussion tree (articles, reviews, resources)" },
      { name: "content_reports", role: "Abuse/spam flags raised against comments or reviews for /admin/reviews" },
      { name: "notifications", role: "Unread reply, mention, follow, and moderation events for signed-in users" },
      { name: "rate_limits", role: "Sliding window counters by IP/action/user preventing brute force & spam" },
      { name: "site_settings", role: "Admin configuration key-value store (site-user goal clock, feature toggles)" },
      { name: "indexnow_queue", role: "Pending URL mutations batched cleanly for search engine IndexNow push" },
      { name: "search_queries", role: "Privacy-reviewed empty schema reserved for anonymised aggregate metrics" },
    ],
  },
] as const;

export const WEB_ROUTES_SPEC = [
  { route: "/", access: "Public", section: "Catalog", summary: "Editorial hero search, inline interactive course slot (BCA / CBSE 12), live exam banner, subject preview & reviews" },
  { route: "/courses & /courses/[programme]", access: "Public", section: "Catalog", summary: "DB-driven programme directory showing semesters, subjects, and resource totals" },
  { route: "/cbse/class-10/* & /cbse/class-12/*", access: "Public", section: "Curated", summary: "Dedicated curated board pages across 10 CBSE Class 10 & Class 12 subjects" },
  { route: "/subjects & /subjects/[slug]", access: "Public", section: "Catalog", summary: "Full subject explorer and per-subject notes, papers, videos & verified syllabus units" },
  { route: "/library, /notes, /papers, /videos, /resources", access: "Public", section: "Catalog", summary: "Filterable library catalog by kind, programme, university, semester, and academic year" },
  { route: "/library/[slug]", access: "Public", section: "Detail", summary: "Single resource reader/viewer with provenance, licence, link status & nested discussion" },
  { route: "/exams (+ /exams/calendar)", access: "Public", section: "Exams", summary: "IST exam timetable schedule + downloadable .ics calendar feed" },
  { route: "/articles (+ /articles/[slug])", access: "Public Read", section: "Community", summary: "Community tutorials with Comments, Repost, Share, Save pills & collapsible Reddit thread" },
  { route: "/reviews & /contribute", access: "Read Open · Write Auth", section: "Community", summary: "Reviews verified-first stream & link submission form (reviews require signed-in account)" },
  { route: "/bookmarks", access: "Public (Local)", section: "Student", summary: "No-login saved items & saved articles backed cleanly by browser persistence" },
  { route: "/u/[username]", access: "Public", section: "Profiles", summary: "Creator profile showing avatar, VerifiedBadge, bio, published articles, and Reposts tab" },
  { route: "/write & /dashboard", access: "User Session", section: "Creator", summary: "Tiptap/Markdown studio, series organizer, notification inbox, drafts & moderation status" },
  { route: "/login & /signup", access: "Public Auth", section: "Auth", summary: "Curtain desktop / 3D card-deck mobile auth flow + Google OAuth sign-in" },
  { route: "/developer (+ /devloper) & /docs", access: "Public Portal", section: "Developers", summary: "Standalone orange developer workbench & this MDN reference (separate from main chrome)" },
  { route: "/api-docs", access: "Public", section: "Developer", summary: "REST API v1 schema reference linked cleanly with /openapi.json" },
  { route: "/admin/**", access: "Operator Session", section: "Hidden Admin", summary: "Omitted from public nav + robots Disallow/noindex; protected server-side by getAdminSession()" },
] as const;

export const INTERNAL_API_ROUTES = [
  { method: "GET", path: "/api/search", purpose: "Unified instant search (verified creators and verified articles rank first)" },
  { method: "GET", path: "/api/auth/me", purpose: "Resolve current authenticated user session & verified badge flag" },
  { method: "GET", path: "/api/auth/google (+ /callback)", purpose: "OAuth authorization start and HMAC state verification callback" },
  { method: "POST", path: "/api/articles/autosave", purpose: "Authenticated creator draft autosave with ownership check" },
  { method: "POST / GET", path: "/api/media/upload & /api/media/[id]", purpose: "Validated media upload and safe asset serving" },
  { method: "POST", path: "/api/profile/username", purpose: "Reserved-word checked @username claims with validation" },
  { method: "GET", path: "/api/videos/[youtubeId]/download", purpose: "Metadata / external video download helper with ID validation" },
  { method: "GET", path: "/articles/[slug]/index.md", purpose: "Clean YAML front-matter + Markdown response for LLMs & bots" },
  { method: "GET", path: "/exams/calendar", purpose: "iCalendar (.ics) export of official IST exam sessions" },
] as const;

export const SECURITY_LAYERS = [
  {
    layer: "1. Admin Auth & Cookies",
    mechanism: "SHA-256 constant-time digest password check + HMAC-SHA256 signed bs_admin cookie (8h TTL)",
    file: "src/lib/security.ts",
  },
  {
    layer: "2. CSRF & Origin Guard",
    mechanism: "assertSameOrigin() checks Origin/Referer against Host on mutations + Sec-Fetch-Site validation",
    file: "src/lib/security.ts",
  },
  {
    layer: "3. HTTP Security Headers",
    mechanism: "X-Content-Type-Options: nosniff, X-Frame-Options: DENY, Referrer-Policy, Permissions-Policy, COOP same-origin, CSP Report-Only",
    file: "next.config.ts",
  },
  {
    layer: "4. Crawler Policy (SEO != Security)",
    mechanism: "PRIVATE_PATHS disallowed in robots.txt + AI_TRAINING_CRAWLERS opt-in via env AI_TRAINING_CRAWLERS=allow",
    file: "src/app/robots.ts",
  },
  {
    layer: "5. Public Serialization Whitelist",
    mechanism: "REST /api/v1 & /mcp select explicit catalog/public columns only — zero emails, phones, hashes, or session IDs",
    file: "src/app/mcp/route.ts",
  },
] as const;
