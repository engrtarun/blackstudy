"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { Check, Copy, KeyRound, Loader2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { CreatorSetupGallery } from "@/components/creator/creator-setup-gallery";
import { authGeneration } from "@/lib/cache/auth-gen";
import { CacheHttpError, cachedFetchJson } from "@/lib/cache/cached-fetch";
import { buttonStyles } from "@/components/ui/button";
import { Eyebrow } from "@/components/ui/section";

const GEMINI_HELP = "https://support.google.com/gemini/answer/17209137";

type ClientId = "gemini" | "chatgpt" | "claude-code" | "grok" | "kimi" | "cli";

const CLIENTS: { id: ClientId; label: string }[] = [
  { id: "gemini", label: "Gemini" },
  { id: "chatgpt", label: "ChatGPT" },
  { id: "claude-code", label: "Claude Code" },
  { id: "grok", label: "Grok" },
  { id: "kimi", label: "Kimi" },
  { id: "cli", label: "CLI / config" },
];

const GEMINI_STEPS = [
  "Open gemini.google.com on a computer. Custom apps can only be added on the web.",
  "Go to Settings → Connected Apps. If you do not see it, open Personal Intelligence → Connected Apps first.",
  "Under “Custom apps”, click Add a custom app and paste the server URL below.",
  "Click Next. A BlackStudy tab opens: sign in and press “Allow and connect”.",
  "Back in Gemini, type @ in a chat and pick BlackStudy Creator.",
];

const TOOLS = [
  {
    name: "whoami",
    detail: "Shows which account the token acts as, its role, scopes and remaining hourly quota.",
  },
  {
    name: "list_my_articles",
    detail: "Your drafts, pending submissions, scheduled pieces, published articles and rejections.",
  },
  {
    name: "get_my_article",
    detail: "One article with its full Markdown, status, tags, cover and review notes.",
  },
  {
    name: "get_my_profile",
    detail:
      "Full self-view: display name, @username, avatar, bio, location, website, social and custom links, article counts, total views and follower stats.",
  },
  {
    name: "update_my_profile",
    detail:
      "Edits any public profile field — name, username, bio, location, links, custom links, avatar. Omitted fields stay; empty strings clear.",
  },
  {
    name: "upload_my_avatar",
    detail:
      "Stores a base64 JPG/PNG/WebP and sets it as the profile picture in one call. Email and phone stay read-only by design.",
  },
  {
    name: "save_article_draft",
    detail:
      "Creates or updates a draft. Omitted fields keep their stored value; published pieces stay published.",
  },
  {
    name: "publish_article",
    detail:
      "Makes an article public, but only when you ask for it. Returns the exact fix if the editorial gate blocks.",
  },
  {
    name: "upload_study_file",
    detail:
      "Stores a real PDF, JPG, PNG or WebP from base64 and returns a fileId plus a stable URL. This is how a question paper or handwritten notes reaches BlackStudy without a third-party link.",
  },
  {
    name: "submit_study_material",
    detail:
      "Sends a link, an uploaded file, or both to the review queue. Papers can pair an answer key; approval creates the paper-to-solution row.",
  },
  {
    name: "list_my_submissions",
    detail: "Everything you sent for review, with its pending, approved or rejected status.",
  },
  {
    name: "get_submission",
    detail: "One submission with clickable resource links for the paper, notes and answer key.",
  },
  {
    name: "diary_sharing_status / search_my_diary / create_my_diary_entry",
    detail: "Basic diary MCP only: check the account-wide share switch, search up to 20 pages, and create a page with title/body/mood/tags. Editing, deleting, book cover, streaks, calendar, export, and article-draft conversion are not exposed yet. Sharing applies to all connected AI clients.",
  },
  {
    name: "get_setup_guide",
    detail:
      "Connection details, the studio founder and creative leads, client configs and the editorial rules, readable by the AI itself.",
  },
  {
    name: "get_studio_identity",
    detail:
      "The exact founder, AI product and senior creative lead names and homepage lines, so an AI does not invent them.",
  },
  {
    name: "list_skills / get_skill",
    detail:
      "The writing playbook itself: article-pipeline (seven gated stages), research-method (source pack and claim table) and attention-hooks (the 3-second test). The AI reads the skill before drafting, so quality does not depend on the model's mood.",
  },
  {
    name: "17 catalog tools",
    detail:
      "Search subjects, papers, videos and resources while writing. Read-only and public, same as /mcp.",
  },
];

const RULES = [
  {
    title: "Draft first, always",
    detail:
      "save_article_draft is the default landing spot. publish_article is exposed, but the server instructions tell the model to use it only when you say publish.",
  },
  {
    title: "The editorial gate still runs",
    detail:
      "Placeholders, empty sections, banned filler phrases and emoji padding are blocked at publish with a specific reason. Drafts accept a warning instead.",
  },
  {
    title: "First post goes to review",
    detail:
      "A new account's first article enters the moderation queue exactly like the web editor. Verified authors publish directly.",
  },
  {
    title: "Same quotas, same account",
    detail:
      "Writes count against the same hourly limit as the website. The token belongs to you; a banned account loses access on the next call.",
  },
];

type SupportLevel = "native" | "client" | "bridge";

/**
 * Verified against each vendor's docs on 2026-12-08. "Native" means the
 * product's own chat UI accepts this endpoint; "client" means an MCP-capable
 * CLI/IDE does; "bridge" means the product has no MCP host and we say so.
 */
const CLIENT_MATRIX: {
  name: string;
  level: SupportLevel;
  where: string;
  auth: string;
}[] = [
  {
    name: "Gemini",
    level: "native",
    where: "Settings → Connected Apps → custom app. US-only for now: personal account, 18+, History on.",
    auth: "OAuth (DCR + PKCE)",
  },
  {
    name: "ChatGPT",
    level: "native",
    where: "Settings → Connectors → custom connector. Some plans need developer mode.",
    auth: "OAuth",
  },
  {
    name: "Claude",
    level: "native",
    where: "Settings → Connectors on web and desktop; Claude Code adds the same URL from its CLI.",
    auth: "OAuth (loopback callback in Claude Code)",
  },
  {
    name: "Grok",
    level: "native",
    where: "Connectors → custom MCP connector. It needs a public HTTPS URL; localhost needs a tunnel.",
    auth: "OAuth or header",
  },
  {
    name: "GitHub Copilot",
    level: "client",
    where: "VS Code: .vscode/mcp.json with type \"http\" and this URL.",
    auth: "VS Code OAuth prompt or Authorization header",
  },
  {
    name: "Qwen",
    level: "client",
    where: "Qwen Code: qwen mcp add --transport http, or httpUrl in ~/.qwen/settings.json.",
    auth: "OAuth with dynamic registration or header",
  },
  {
    name: "Kimi",
    level: "client",
    where: "Kimi Code CLI: add to ~/.kimi-code/mcp.json or run /mcp-config in the TUI.",
    auth: "OAuth via /mcp-config login, or a token header",
  },
  {
    name: "Mistral / Vibe",
    level: "client",
    where: "Vibe Code CLI: vibe mcp add with streamable-http in ~/.vibe/config.toml.",
    auth: "Static header via environment variable",
  },
  {
    name: "DeepSeek",
    level: "bridge",
    where: "No MCP host in the DeepSeek app or API. Use VS Code, Cline or Continue with a DeepSeek model.",
    auth: "The client's OAuth or header",
  },
  {
    name: "Microsoft 365 Copilot",
    level: "bridge",
    where: "No custom MCP connector in the chat app. A Copilot Studio agent can add this endpoint as a tool.",
    auth: "Configured in Copilot Studio",
  },
  {
    name: "Arena AI",
    level: "bridge",
    where: "No documented custom MCP connector. Use a general MCP client; do not promise a native connection.",
    auth: "The client's OAuth or header",
  },
];

type TokenRow = {
  id: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
};

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="inline-flex min-h-[32px] shrink-0 items-center gap-1.5 rounded-sm border border-line bg-card px-2.5 py-1 font-mono text-[11px] tracking-[0.04em] text-paper transition hover:border-paper/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime"
    >
      {copied ? <Check className="h-3 w-3" aria-hidden /> : <Copy className="h-3 w-3" aria-hidden />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function CodeBlock({ code, label }: { code: string; label: string }) {
  return (
    <div className="overflow-hidden rounded-sm border border-line bg-forest">
      <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
        <span className="font-mono text-[11px] tracking-[0.04em] text-muted">{label}</span>
        <CopyButton value={code} label={label} />
      </div>
      <pre className="overflow-x-auto p-4 text-[12.5px] leading-relaxed text-paper">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function EndpointBox({ endpoint }: { endpoint: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-line bg-forest px-4 py-3">
      <code className="min-w-0 break-all font-mono text-sm text-paper">{endpoint}</code>
      <CopyButton value={endpoint} label="server URL" />
    </div>
  );
}

export function CreatorMcpHub({ endpoint }: { endpoint: string }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<ClientId>("gemini");

  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [authState, setAuthState] = useState<"loading" | "guest" | "ready">("loading");
  const [freshToken, setFreshToken] = useState("");
  const [busy, setBusy] = useState<"create" | string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        gsap.from("[data-hub-reveal]", {
          y: 14,
          opacity: 0,
          duration: 0.55,
          stagger: 0.06,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
        gsap.from("[data-hub-rule]", {
          scaleX: 0,
          transformOrigin: "left center",
          duration: 0.7,
          delay: 0.15,
          ease: "power2.inOut",
          clearProps: "transform",
        });
      }, root);
      return () => ctx.revert();
    });
    return () => mm.revert();
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        // 60 s fresh window: revisiting the hub within a minute reuses the
        // browser copy instead of another Worker invocation. `varyKey` folds
        // the auth generation in: the token list is per-account, so without
        // it a cached copy could outlive a login/logout or account switch.
        const json = await cachedFetchJson<{ data?: TokenRow[]; error?: string }>(
          "/api/creator/tokens",
          { ttlMs: 60_000, staleMs: 300_000, varyKey: authGeneration() },
        );
        if (!active) return;
        if (!json.data) {
          setError("Could not load your tokens.");
          setAuthState("guest");
          return;
        }
        setTokens(json.data);
        setAuthState("ready");
      } catch (err) {
        if (!active) return;
        if (err instanceof CacheHttpError && err.status === 401) {
          setAuthState("guest");
          return;
        }
        setError(
          err instanceof CacheHttpError
            ? err.message
            : "Could not reach the server. Check your connection and reload.",
        );
        setAuthState("guest");
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  async function refreshTokens() {
    try {
      // fresh: bypass the cache so create/revoke show the new list at once.
      // Same `varyKey` as the initial load — `fresh` rewrites the entry, so
      // the key must stay identical or the two calls would split.
      const json = await cachedFetchJson<{ data?: TokenRow[] }>("/api/creator/tokens", {
        fresh: true,
        varyKey: authGeneration(),
      });
      if (json.data) setTokens(json.data);
    } catch {
      // The mutation itself succeeded; keep showing the current list.
    }
  }

  async function createToken() {
    setBusy("create");
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/creator/tokens", { method: "POST" });
      const json = (await res.json()) as { data?: { token?: string }; error?: string };
      if (!res.ok || !json.data?.token) {
        setError(json.error ?? "Could not create a token.");
        return;
      }
      setFreshToken(json.data.token);
      setNotice("Token created. Copy it now — it is not shown again.");
      await refreshTokens();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(null);
    }
  }

  async function revokeToken(id: string) {
    setBusy(id);
    setError("");
    setNotice("");
    try {
      const res = await fetch("/api/creator/tokens", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not revoke that token.");
        return;
      }
      setNotice("Token revoked. Any client still using it will start failing immediately.");
      await refreshTokens();
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(null);
    }
  }

  const liveTokens = tokens.filter((token) => !token.revokedAt);

  return (
    <div ref={rootRef}>
      {/* ---------------------------------------------------------------- */}
      {/* Gemini                                                            */}
      {/* ---------------------------------------------------------------- */}
      <section id="gemini" className="border-b border-line px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div data-hub-reveal>
            <Eyebrow>Primary client</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl leading-tight tracking-[-0.015em] text-paper md:text-4xl">
              Gemini first, because it is already on your phone
            </h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted">
              Add the server once on the Gemini web app. After that the connection follows you
              into the mobile app, and every conversation can draft into your BlackStudy
              account.
            </p>

            <ol className="mt-8 space-y-5">
              {GEMINI_STEPS.map((step, index) => (
                <li key={step} className="flex gap-4">
                  <span
                    aria-hidden
                    className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line font-mono text-[11px] text-lime"
                  >
                    {index + 1}
                  </span>
                  <p className="max-w-xl text-sm leading-relaxed text-paper">{step}</p>
                </li>
              ))}
            </ol>

            <div className="mt-8" data-hub-reveal>
              <EndpointBox endpoint={endpoint} />
            </div>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
              Gemini performs the OAuth handshake on its own: Dynamic Client Registration,
              PKCE, consent, then a persistent refresh token. You never paste a secret into
              Gemini. Google currently limits custom apps to personal accounts, 18+, in the
              US, with History on.
            </p>
            <a
              href={GEMINI_HELP}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-block text-sm text-paper underline underline-offset-4"
            >
              Google&apos;s official Connected Apps steps
            </a>
          </div>

          <aside
            data-hub-reveal
            className="h-fit rounded-lg border border-line bg-forest/50 p-5 lg:sticky lg:top-20"
          >
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-lime" aria-hidden />
              <p className="font-mono text-[11px] tracking-[0.04em] text-muted">
                What you approve once
              </p>
            </div>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-paper">
              <li>Read your own articles, including drafts.</li>
              <li>Create and update drafts under your name.</li>
              <li>Publish only when the conversation asks for it.</li>
            </ul>
            <hr className="my-5 border-line" />
            <p className="font-mono text-[11px] tracking-[0.04em] text-muted">
              What it can never do
            </p>
            <ul className="mt-3 space-y-3 text-sm leading-relaxed text-muted">
              <li>See another account&apos;s drafts.</li>
              <li>Delete an article or change your profile.</li>
              <li>Publish an uploaded study file without a maintainer approving it.</li>
              <li>Bypass moderation or the hourly quota.</li>
            </ul>
          </aside>
        </div>

        <CreatorSetupGallery endpoint={endpoint} />
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Other clients                                                     */}
      {/* ---------------------------------------------------------------- */}
      <section id="clients" className="border-b border-line px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto max-w-6xl">
          <div data-hub-reveal className="max-w-2xl">
            <Eyebrow>Every other client</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl tracking-[-0.015em] text-paper md:text-4xl">
              One URL. The client runs the sign-in.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Any MCP client that supports remote HTTP servers and OAuth works with the same
              address. Clients that cannot open a browser can use a personal token instead.
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-2" role="tablist" aria-label="MCP clients">
            {CLIENTS.map((client) => {
              const selected = tab === client.id;
              return (
                <button
                  key={client.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`panel-${client.id}`}
                  id={`tab-${client.id}`}
                  onClick={() => setTab(client.id)}
                  className={[
                    "min-h-[38px] rounded-sm border px-3 py-1.5 text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime",
                    selected
                      ? "border-lime bg-lime text-ink"
                      : "border-line text-muted hover:border-paper/40 hover:text-paper",
                  ].join(" ")}
                >
                  {client.label}
                </button>
              );
            })}
          </div>

          <div className="mt-5 max-w-3xl" data-hub-reveal>
            {tab === "gemini" ? (
              <div
                role="tabpanel"
                id="panel-gemini"
                aria-labelledby="tab-gemini"
                className="space-y-4 text-sm leading-relaxed text-muted"
              >
                <EndpointBox endpoint={endpoint} />
                <p>
                  Paste this into Gemini&apos;s “Add a custom app” field. No token and no
                  client secret: Gemini registers itself and opens the consent page.
                </p>
                <p>
                  Gemini does not always pick up a logo from MCP metadata. For a registered
                  Connected App, upload the 512 px icon in Google Connected Console under App
                  details → Public details → Icon. Quick custom apps may keep Gemini&apos;s default
                  tile.
                </p>
                <a
                  href="/creator-mcp/blackstudy-icon-512.png"
                  download
                  className="inline-flex min-h-9 w-fit items-center gap-2 rounded-sm border border-lime/40 bg-lime/10 px-3 text-xs font-medium text-lime transition hover:bg-lime hover:text-ink"
                >
                  Download Gemini icon (512 px)
                </a>
              </div>
            ) : null}

            {tab === "chatgpt" ? (
              <div
                role="tabpanel"
                id="panel-chatgpt"
                aria-labelledby="tab-chatgpt"
                className="space-y-4 text-sm leading-relaxed text-muted"
              >
                <EndpointBox endpoint={endpoint} />
                <p>
                  In ChatGPT, open Settings → Connectors, add a custom connector, and paste the
                  URL. The client starts the OAuth flow; approve it in the tab that opens. If
                  your plan does not expose custom connectors yet, use a personal token with a
                  compatible client.
                </p>
                <p>
                  ChatGPT may not use the MCP logo automatically. Set the app logo from its Manage
                  menu in Apps settings when that control is available, and upload the 256 px PNG
                  below. If an older connector still shows a blank tile, edit its logo or refresh
                  the connector after updating it.
                </p>
                <a
                  href="/creator-mcp/chatgpt-icon-256.png"
                  download
                  className="inline-flex min-h-9 w-fit items-center gap-2 rounded-sm border border-lime/40 bg-lime/10 px-3 text-xs font-medium text-lime transition hover:bg-lime hover:text-ink"
                >
                  Download ChatGPT icon (256 px, 2.3 KB)
                </a>
              </div>
            ) : null}

            {tab === "claude-code" ? (
              <div
                role="tabpanel"
                id="panel-claude-code"
                aria-labelledby="tab-claude-code"
                className="space-y-4 text-sm leading-relaxed text-muted"
              >
                <p>
                  Claude Code runs OAuth on first use. Add the server, then type{" "}
                  <code className="text-paper">/mcp</code> inside a session and authenticate.
                </p>
                <CodeBlock
                  label="terminal"
                  code={`# OAuth: a browser tab opens on first use
claude mcp add --transport http blackstudy-creator ${endpoint}

# then, inside Claude Code
/mcp`}
                />
                <p>If you prefer a personal token instead of OAuth:</p>
                <CodeBlock
                  label="terminal with bearer token"
                  code={`claude mcp add --transport http blackstudy-creator ${endpoint} \\
  --header "Authorization: Bearer YOUR_CREATOR_TOKEN"`}
                />
                <p>
                  Project scope: the same entry works in{" "}
                  <code className="text-paper">.mcp.json</code> with{" "}
                  <code className="text-paper">&quot;type&quot;: &quot;http&quot;</code>. A{" "}
                  <code className="text-paper">url</code> without a type is skipped by Claude
                  Code.
                </p>
              </div>
            ) : null}

            {tab === "grok" ? (
              <div
                role="tabpanel"
                id="panel-grok"
                aria-labelledby="tab-grok"
                className="space-y-4 text-sm leading-relaxed text-muted"
              >
                <p>
                  In the Grok app, add a custom MCP connector with the URL when your plan
                  exposes it; Grok handles OAuth. On Grok Build, the CLI does the same thing
                  in one command.
                </p>
                <CodeBlock
                  label="Grok Build CLI"
                  code={`# OAuth: a browser tab opens on first use
grok mcp add --transport http blackstudy-creator ${endpoint}

# or with a personal token
grok mcp add --transport http blackstudy-creator ${endpoint} \\
  --header "Authorization: Bearer YOUR_CREATOR_TOKEN"`}
                />
                <p>
                  It can also live in{" "}
                  <code className="text-paper">~/.grok/config.toml</code>:
                </p>
                <CodeBlock
                  label="~/.grok/config.toml"
                  code={`[mcp_servers.blackstudy-creator]
url = "${endpoint}"
headers = { "Authorization" = "Bearer \${BLACKSTUDY_CREATOR_TOKEN}" }`}
                />
              </div>
            ) : null}

            {tab === "kimi" ? (
              <div
                role="tabpanel"
                id="panel-kimi"
                aria-labelledby="tab-kimi"
                className="space-y-4 text-sm leading-relaxed text-muted"
              >
                <EndpointBox endpoint={endpoint} />
                <p>
                  Kimi Code has no <code className="text-paper">kimi mcp add</code> command.
                  Add the server to <code className="text-paper">~/.kimi-code/mcp.json</code>{" "}
                  for every project, or{" "}
                  <code className="text-paper">.kimi-code/mcp.json</code> inside one repo, or
                  run <code className="text-paper">/mcp-config</code> inside Kimi and add an
                  HTTP server with this URL. Check it with{" "}
                  <code className="text-paper">/mcp</code>.
                </p>
                <CodeBlock
                  label="~/.kimi-code/mcp.json"
                  code={`{
  "mcpServers": {
    "blackstudy-creator": {
      "url": "${endpoint}",
      "headers": {
        "Authorization": "Bearer YOUR_CREATOR_TOKEN"
      }
    }
  }
}`}
                />
                <p>
                  For OAuth run{" "}
                  <code className="text-paper">/mcp-config login blackstudy-creator</code>{" "}
                  inside Kimi and approve in the browser. Without OAuth, keep the header
                  above or point <code className="text-paper">bearerTokenEnvVar</code> at{" "}
                  <code className="text-paper">BLACKSTUDY_CREATOR_TOKEN</code>. Config edits
                  apply to sessions created later, so start a new session after changing
                  them. Kimi loads MCP tool schemas on demand — tools show up when first
                  used, which is normal.
                </p>
              </div>
            ) : null}

            {tab === "cli" ? (
              <div
                role="tabpanel"
                id="panel-cli"
                aria-labelledby="tab-cli"
                className="space-y-4 text-sm leading-relaxed text-muted"
              >
                <p>
                  The same JSON shape works in Cursor, VS Code, Cline, Windsurf, mcp-remote and
                  most CLI agents. The endpoint is Streamable HTTP over POST, not stdio.
                </p>
                <CodeBlock
                  label="mcp config"
                  code={`{
  "mcpServers": {
    "blackstudy-creator": {
      "type": "http",
      "url": "${endpoint}",
      "headers": {
        "Authorization": "Bearer YOUR_CREATOR_TOKEN"
      }
    }
  }
}`}
                />
                <CodeBlock
                  label="quick check with curl"
                  code={`curl -s ${endpoint} \\
  -H "Authorization: Bearer YOUR_CREATOR_TOKEN" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`}
                />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Support matrix                                                    */}
      {/* ---------------------------------------------------------------- */}
      <section id="support" className="border-b border-line px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto max-w-6xl">
          <div data-hub-reveal className="max-w-2xl">
            <Eyebrow>Support matrix</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl tracking-[-0.015em] text-paper md:text-4xl">
              Eleven clients, three honest levels
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Native means the product&apos;s own chat accepts this URL. Client means an
              MCP-capable CLI or IDE does. Bridge means the product has no MCP host, so we do not
              pretend it does. The same endpoint also carries files:{" "}
              <code className="text-paper">upload_study_file</code> →{" "}
              <code className="text-paper">submit_study_material</code> →{" "}
              <code className="text-paper">get_submission</code>, and profile edits:{" "}
              <code className="text-paper">get_my_profile</code> →{" "}
              <code className="text-paper">update_my_profile</code> or{" "}
              <code className="text-paper">upload_my_avatar</code>.
            </p>
          </div>

          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                  <th className="py-3 pr-4 font-normal">Client</th>
                  <th className="py-3 pr-4 font-normal">Level</th>
                  <th className="py-3 pr-4 font-normal">Where to connect</th>
                  <th className="py-3 font-normal">Sign-in</th>
                </tr>
              </thead>
              <tbody>
                {CLIENT_MATRIX.map((row) => (
                  <tr key={row.name} className="border-b border-line/60 align-top">
                    <td className="py-3 pr-4 font-medium text-paper">{row.name}</td>
                    <td className="py-3 pr-4">
                      <span
                        className={[
                          "inline-flex whitespace-nowrap rounded-sm border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]",
                          row.level === "native"
                            ? "border-lime/30 bg-lime/10 text-lime"
                            : row.level === "client"
                              ? "border-paper/25 text-paper"
                              : "border-line text-muted",
                        ].join(" ")}
                      >
                        {row.level === "native"
                          ? "Native MCP"
                          : row.level === "client"
                            ? "MCP client"
                            : "No native MCP"}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-muted">{row.where}</td>
                    <td className="py-3 text-muted">{row.auth}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-4 max-w-3xl text-xs leading-relaxed text-muted">
            Checked against vendor documentation on 2026-12-08. Gemini custom apps are limited to
            US personal accounts with History on; ChatGPT custom connectors depend on the plan and
            developer mode; Claude custom connectors need a paid plan. A vendor can change these
            gates, so the table records what the docs actually said.
          </p>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Personal token                                                    */}
      {/* ---------------------------------------------------------------- */}
      <section id="token" className="border-b border-line px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div data-hub-reveal>
            <Eyebrow>Fallback</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl tracking-[-0.015em] text-paper md:text-4xl">
              A personal token for clients that cannot sign in
            </h2>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-muted">
              A token acts as your account. Use it in a local config, keep it out of git, and
              revoke it here the moment a laptop or a chat session is gone. The raw value is
              shown once; only a hash is stored.
            </p>

            <div className="mt-8 space-y-3">
              {authState === "loading" ? (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Checking your session…
                </p>
              ) : null}

              {authState === "guest" ? (
                <div className="rounded-sm border border-line bg-forest/50 p-5">
                  <p className="text-sm leading-relaxed text-paper">
                    Sign in to generate or revoke a token.
                  </p>
                  <Link
                    href="/login?next=%2Fcreator-mcp"
                    className={buttonStyles({ size: "sm", className: "mt-4" })}
                  >
                    Sign in to BlackStudy
                  </Link>
                </div>
              ) : null}

              {authState === "ready" ? (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={createToken}
                      disabled={busy === "create"}
                      className={buttonStyles({ size: "sm" })}
                    >
                      {busy === "create" ? (
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                      ) : (
                        <Plus className="h-4 w-4" aria-hidden />
                      )}
                      Generate token
                    </button>
                    <span className="font-mono text-[11px] tracking-[0.04em] text-muted">
                      {liveTokens.length} active
                    </span>
                  </div>

                  {freshToken ? (
                    <div className="rounded-sm border border-lime/40 bg-lime/5 p-4">
                      <p className="text-sm font-medium text-paper">
                        Copy this token now. It will not be shown again.
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-3">
                        <code className="min-w-0 break-all font-mono text-xs text-lime">
                          {freshToken}
                        </code>
                        <CopyButton value={freshToken} label="personal token" />
                      </div>
                    </div>
                  ) : null}

                  {tokens.length === 0 ? (
                    <p className="text-sm text-muted">No personal tokens yet.</p>
                  ) : (
                    <ul className="divide-y divide-line border-y border-line">
                      {tokens.map((token) => (
                        <li
                          key={token.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <p className="font-mono text-xs text-paper">
                              {token.id.slice(0, 8)} · created {formatDate(token.createdAt)}
                            </p>
                            <p className="mt-1 text-xs text-muted">
                              {token.revokedAt
                                ? `Revoked ${formatDate(token.revokedAt)}`
                                : token.lastUsedAt
                                  ? `Last used ${formatDate(token.lastUsedAt)}`
                                  : "Never used"}
                            </p>
                          </div>
                          {token.revokedAt ? (
                            <span className="font-mono text-[11px] text-muted">Revoked</span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => revokeToken(token.id)}
                              disabled={busy === token.id}
                              className={buttonStyles({ variant: "danger", size: "sm" })}
                            >
                              {busy === token.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                              )}
                              Revoke
                            </button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : null}

              {error ? (
                <p role="alert" className="text-sm text-[#f0b4a6]">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p role="status" className="text-sm text-lime">
                  {notice}
                </p>
              ) : null}
            </div>
          </div>

          <aside data-hub-reveal className="h-fit space-y-4">
            <div className="rounded-lg border border-line bg-forest/50 p-5">
              <div className="flex items-center gap-2">
                <KeyRound className="h-4 w-4 text-lime" aria-hidden />
                <p className="font-mono text-[11px] tracking-[0.04em] text-muted">
                  Treat it like a password
                </p>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Anyone with the token can write as you until it is revoked. Store it in an
                environment variable, not in a file you commit. Every call is logged against
                the token so you can see when it was last used.
              </p>
            </div>
            <div className="rounded-lg border border-line bg-forest/50 p-5">
              <p className="font-mono text-[11px] tracking-[0.04em] text-muted">
                Disconnect everything
              </p>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Revoke each token here, or remove BlackStudy from Gemini&apos;s Connected Apps.
                Access tokens die with the refresh token or immediately on revocation.
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Tools                                                             */}
      {/* ---------------------------------------------------------------- */}
      <section id="tools" className="border-b border-line px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto max-w-6xl">
          <div data-hub-reveal className="max-w-2xl">
            <Eyebrow>Toolbox</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl tracking-[-0.015em] text-paper md:text-4xl">
              Writing, files, profile, and the public catalog
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              Read tools answer questions. Write tools resolve the author from the token, never
              from the request, so a model cannot choose whose account it writes into. Profile
              edits cover the public card and avatar, not the login email or phone.
            </p>
          </div>

          <ul className="mt-8 divide-y divide-line border-y border-line">
            {TOOLS.map((tool) => (
              <li
                key={tool.name}
                data-hub-reveal
                className="grid gap-1 py-4 sm:grid-cols-[220px_minmax(0,1fr)] sm:gap-6"
              >
                <code className="font-mono text-sm text-lime">{tool.name}</code>
                <p className="text-sm leading-relaxed text-muted">{tool.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------------------------------------------------------------- */}
      {/* Rules                                                             */}
      {/* ---------------------------------------------------------------- */}
      <section className="px-5 py-12 md:px-10 md:py-16">
        <div className="mx-auto max-w-6xl">
          <div data-hub-reveal className="max-w-2xl">
            <Eyebrow>Editorial contract</Eyebrow>
            <h2 className="mt-3 font-serif text-3xl tracking-[-0.015em] text-paper md:text-4xl">
              The AI gets reach, not a bypass
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted">
              The Creator MCP calls the same save and publish service as the website. Nothing
              about moderation, quotas or the editorial gate changes because the request came
              from a chat window.
            </p>
          </div>

          <div className="mt-8 grid gap-px overflow-hidden rounded-sm border border-line bg-line sm:grid-cols-2">
            {RULES.map((rule) => (
              <div key={rule.title} data-hub-reveal className="bg-ink p-5">
                <h3 className="text-sm font-medium text-paper">{rule.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{rule.detail}</p>
              </div>
            ))}
          </div>

          <hr data-hub-rule className="mt-12 border-line" />

          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-xl text-sm leading-relaxed text-muted">
              Building a client instead of using one? The discovery documents are at{" "}
              <code className="text-paper">/.well-known/oauth-authorization-server</code> and{" "}
              <code className="text-paper">/.well-known/oauth-protected-resource/mcp/creator</code>.
            </p>
            <div className="flex flex-wrap gap-4 text-sm">
              <Link href="/developer" className="text-paper underline underline-offset-4">
                Developer portal
              </Link>
              <Link href="/privacy" className="text-paper underline underline-offset-4">
                Privacy
              </Link>
              <a
                href={GEMINI_HELP}
                target="_blank"
                rel="noreferrer"
                className="text-paper underline underline-offset-4"
              >
                Gemini help
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
