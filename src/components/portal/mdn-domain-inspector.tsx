"use client";

import { useState } from "react";

type DomainId = "catalog" | "creators" | "exams" | "discussions" | "security";

interface DomainSpec {
  id: DomainId;
  label: string;
  tables: string[];
  routes: string[];
  authRule: string;
  summary: string;
  sample: string;
}

const DOMAINS: DomainSpec[] = [
  {
    id: "catalog",
    label: "Catalog & Library",
    tables: ["subjects", "resources", "contributions", "syllabus_units"],
    routes: [
      "/library",
      "/subjects/[slug]",
      "GET /api/v1/resources",
      "POST /mcp (search_catalog, get_subject)",
    ],
    authRule: "Open read everywhere · /contribute link submissions moderated",
    summary:
      "Separates resources by kind (note | paper | video | resource), checks links separately from academic syllabus match, and stores zero-login local bookmarks in localStorage.",
    sample: `{
  "slug": "dbms-normalisation-notes",
  "kind": "note",
  "provenance": { "verificationStatus": "source_verified", "linkStatus": "working" },
  "localShelfKey": "blackstudy.bookmarks.v1"
}`,
  },
  {
    id: "creators",
    label: "Articles & Creators",
    tables: ["users", "user_sessions", "articles", "article_reposts", "user_follows", "media_uploads"],
    routes: [
      "/articles/[slug]",
      "/articles/[slug]/index.md",
      "/u/[username]",
      "/write",
      "POST /api/articles/autosave",
    ],
    authRule: "Read open · Writing requires bs_user cookie · verifiedBadge skips first-post review hold",
    summary:
      "Authors write Markdown in /write (autosaved cleanly). Raw YAML+Markdown serves at /index.md while verified authors rank top in search and get 40 articles/hr write quota.",
    sample: `{
  "cookie": "bs_user (30d · PBKDF2 100k)",
  "verifiedPerks": ["priority_search", "direct_publish", "40_articles_hr"],
  "repostsTable": "article_reposts"
}`,
  },
  {
    id: "exams",
    label: "Exams & Syllabi",
    tables: ["exam_sessions", "exam_papers", "syllabus_units"],
    routes: ["/exams", "/exams/calendar (.ics)", "GET /api/v1/exams", "get_exam_schedule", "get_syllabus"],
    authRule: "Public IST schedule · Strictly sourced from official sheets (never invented)",
    summary:
      "Tracks official exam session dates and shifts in IST and serves iCalendar exports (/exams/calendar) alongside verified unit-by-unit syllabus rows.",
    sample: `{
  "programme": "BCA",
  "timezone": "IST (Asia/Kolkata)",
  "missingRule": "Returns empty array rather than estimated exam dates"
}`,
  },
  {
    id: "discussions",
    label: "Threads & Reports",
    tables: ["reviews", "comments", "content_reports", "notifications"],
    routes: ["/reviews", "/library/[slug]#discussion", "/articles/[slug]#discussion", "/admin/reviews"],
    authRule: "Read open · Reply & Report ONLY (zero likes/dislikes) · MAX_REPLY_DEPTH = 6",
    summary:
      "Collapsible Reddit-style recursive comments tree with circular DPs, @username, VerifiedBadge, and OP badges. Signed-in accounts can reply or file content_reports.",
    sample: `{
  "parentId": "cmt_parent_01",
  "maxDepth": 6,
  "actions": ["reply", "report"],
  "omittedFeatures": ["upvote", "downvote", "like", "dislike"]
}`,
  },
  {
    id: "security",
    label: "Security & Crawlers",
    tables: ["rate_limits", "site_settings", "indexnow_queue", "search_queries"],
    routes: ["/robots.txt", "/sitemap.xml", "/llms.txt", "/admin/** (hidden nav)"],
    authRule: "robots.txt is SEO only · /admin strictly enforces bs_admin HMAC + assertSameOrigin()",
    summary:
      "Search and user-fetch bots index public pages while model training crawlers stay disallow-by-default. Admin routes stay unlisted in nav and cryptographically verified server-side.",
    sample: `{
  "adminCookie": "bs_admin (8h · HMAC-SHA256)",
  "csrfCheck": "assertSameOrigin()",
  "apiRateLimit": { "mcp": "60/min", "restV1": "120/min" }
}`,
  },
];

/**
 * Interactive system explorer showing how D1 tables, web/API routes, and
 * server-side constraints wire together across each BlackStudy subsystem.
 */
export function MdnDomainInspector() {
  const [selectedId, setSelectedId] = useState<DomainId>("catalog");
  const current = DOMAINS.find((d) => d.id === selectedId) ?? DOMAINS[0];

  return (
    <div className="rounded-2xl border border-white/12 bg-[#0e0e10] p-4 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="portal-mono text-xs uppercase tracking-wider text-[#ff9352]">
            Interactive System Map
          </p>
          <p className="mt-0.5 text-sm text-[#a1a1a8]">
            Inspect how D1 tables, routes, and auth rules connect in each subsystem.
          </p>
        </div>
      </div>

      {/* Domain selector pills */}
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Architecture subsystems">
        {DOMAINS.map((d) => {
          const active = d.id === current.id;
          return (
            <button
              key={d.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedId(d.id)}
              className={`portal-tap portal-mono min-h-[38px] rounded-xl border px-3 py-1.5 text-xs ${
                active
                  ? "border-[#f36712]/70 bg-[#f36712]/16 text-[#ff9352]"
                  : "border-white/10 bg-[#0a0a0b] text-[#a1a1a8] hover:text-white"
              }`}
            >
              {d.label}
            </button>
          );
        })}
      </div>

      {/* Keyed swap container */}
      <div key={current.id} className="portal-panel-swap grid gap-4 lg:grid-cols-12">
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#0a0a0b] p-4 lg:col-span-7">
          <p className="text-sm leading-relaxed text-[#ededef]">{current.summary}</p>

          <div className="space-y-2 border-t border-white/[0.08] pt-3 text-xs">
            <div>
              <span className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                D1 Tables:
              </span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {current.tables.map((t) => (
                  <code
                    key={t}
                    className="portal-mono rounded border border-white/10 bg-[#141418] px-2 py-0.5 text-[11px] text-white"
                  >
                    {t}
                  </code>
                ))}
              </div>
            </div>

            <div>
              <span className="portal-mono text-[10px] uppercase tracking-wider text-[#73737c]">
                Endpoints &amp; Pages:
              </span>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {current.routes.map((r) => (
                  <code
                    key={r}
                    className="portal-mono rounded border border-[#f36712]/30 bg-[#f36712]/10 px-2 py-0.5 text-[11px] text-[#ff9352]"
                  >
                    {r}
                  </code>
                ))}
              </div>
            </div>

            <p className="portal-mono text-[11px] text-[#a1a1a8]">
              Rule: <span className="text-white">{current.authRule}</span>
            </p>
          </div>
        </div>

        <pre className="portal-mono overflow-x-auto rounded-xl border border-white/10 bg-[#0a0a0b] p-4 text-xs leading-relaxed text-[#d7d7de] lg:col-span-5">
          <code>{current.sample}</code>
        </pre>
      </div>
    </div>
  );
}
