# MCP in Ebook

## 4W1H
- **What**: Model Context Protocol - open standard connecting LLM apps (hosts) to external data and tools (servers). [MCP spec](https://modelcontextprotocol.io/specification/2025-06-18)
- **Why**: Gives an ebook platform one integration surface for AI assistants, author tools, and third-party agents instead of N custom plugins.
- **Where**: BlackStudy already exposes a read-only Streamable HTTP MCP endpoint at `/mcp` (repo README). Ebook can extend it.
- **When**: Start read-only (search books, read chapter context, get progress), add write tools later with consent.
- **Who**: Host (AI app), client (connector inside host), server (BlackStudy MCP endpoint).
- **How**: JSON-RPC 2.0 over streamable HTTP; expose resources (book metadata, chapters), tools (search, annotate), prompts (study templates).

## Protocol facts - primary source
- MCP is an open protocol for integrating LLM applications with external data sources and tools. [MCP spec 2025-06-18](https://modelcontextprotocol.io/specification/2025-06-18)
- Messages are **JSON-RPC 2.0**; connections are stateful with capability negotiation. [MCP spec](https://modelcontextprotocol.io/specification/2025-06-18)
- Three roles: **Hosts** (LLM apps), **Clients** (connectors), **Servers** (context/capability providers). [MCP spec](https://modelcontextprotocol.io/specification/2025-06-18)
- Server features: **Resources** (context data), **Prompts** (templated workflows), **Tools** (functions the model can execute). [MCP spec](https://modelcontextprotocol.io/specification/2025-06-18)
- Client features: **Sampling** (server-initiated LLM calls), **Roots** (filesystem/URI boundaries), **Elicitation** (asking the user for input). [MCP spec](https://modelcontextprotocol.io/specification/2025-06-18)
- Security requirements in spec: explicit user consent for data access and tool calls; hosts must not transmit resource data without consent; tool descriptions must be treated as untrusted unless from a trusted server. [MCP spec](https://modelcontextprotocol.io/specification/2025-06-18)
- TypeScript schema (authoritative): [schema.ts](https://github.com/modelcontextprotocol/specification/blob/main/schema/2025-06-18/schema.ts)
- Official docs index: [modelcontextprotocol.io/llms.txt](https://modelcontextprotocol.io/llms.txt)

## Newer revision: 2026-07-28 (research agent, verified by direct fetch)
- The protocol is now **stateless**: every request is self-contained and carries its own protocol version and capabilities; earlier revisions used an `initialize` handshake and sessions. [MCP architecture](https://modelcontextprotocol.io/specification/2026-07-28/architecture)
- Servers are isolated by design: a server "should not be able to read the whole conversation, nor 'see into' other servers" - the host keeps conversation history. [MCP architecture](https://modelcontextprotocol.io/specification/2026-07-28/architecture)
- Primitive control model: **prompts are user-controlled, resources are application-controlled, tools are model-controlled**. [MCP server features](https://modelcontextprotocol.io/specification/2026-07-28/server)
- **Sampling and roots are deprecated** as of 2026-07-28; **elicitation** remains a client feature. [MCP server features](https://modelcontextprotocol.io/specification/2026-07-28/server)
- Optional extensions: **Tasks** (async long-running work), **Skills over MCP**, **MCP Apps** (inline interactive UI). [MCP spec index](https://modelcontextprotocol.io/specification)
- Transports: **stdio** (newline-delimited JSON-RPC over subprocess) and **Streamable HTTP** (one endpoint, JSON or request-scoped SSE). [MCP transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports)
- Official SDK tiers: TypeScript/Python/C#/Go/Rust/Ruby (Tier 1), Java (Tier 2), Swift/PHP/Kotlin (Tier 3). [MCP SDKs](https://modelcontextprotocol.io/docs/2026-07-28/sdk.md)
- Remote servers should use **OAuth 2.1**; docs warn of confused-deputy attacks, token passthrough, SSRF in OAuth discovery, state-handle hijacking. [MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md)
- State handles (e.g., reading-progress IDs) must be bound server-side to the authenticated user - never treated as authentication. [MCP security best practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md)

## OWASP MCP Top 10 (2025) - risk checklist
| ID | Risk |
|---|---|
| MCP01 | Token mismanagement & secret exposure |
| MCP02 | Privilege escalation via scope creep |
| MCP03 | Tool poisoning |
| MCP04 | Software supply chain attacks & dependency tampering |
| MCP05 | Command injection & execution |
| MCP06 | Prompt injection via contextual payloads |
| MCP07 | Insufficient authentication & authorization |
| MCP08 | Lack of audit and telemetry |
| MCP09 | Shadow MCP servers |
| MCP10 | Context injection & over-sharing |

Source: [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10)

## Existing ebook/reading MCP servers (GitHub, stars as researched Dec 2026)
- **ebook-mcp** - mainstream ebook formats incl. EPUB/PDF for LLM use, ~399 stars. [onebirdrocks/ebook-mcp](https://github.com/onebirdrocks/ebook-mcp)
- **calibre-mcp** - search/read a Calibre library, ~61 stars. [trieloff/calibre-mcp](https://github.com/trieloff/calibre-mcp)
- **calibre_full_mcp_server** - read/write/import with granular permissions, ~25 stars. [FaceDeer/calibre_full_mcp_server](https://github.com/FaceDeer/calibre_full_mcp_server)
- **tw-ebook-mcp** - HyRead Taiwan public library search, ~100 stars. [lunkerchen/tw-ebook-mcp](https://github.com/lunkerchen/tw-ebook-mcp)
- **mcp-summarizer** - book-oriented summarization, ~166 stars. [0xshellming/mcp-summarizer](https://github.com/0xshellming/mcp-summarizer)
- **LORE** - AI reader: GraphRAG over ebooks, cited spoiler-safe answers, ~310 stars. [Jatin-Roopchandani/LORE](https://github.com/Jatin-Roopchandani/LORE)
- **mcp-obsidian** - Obsidian vault as context, ~4.6k stars. [MarkusPfundstein/mcp-obsidian](https://github.com/MarkusPfundstein/mcp-obsidian)
- **pdf-mcp** - agentic RAG over PDFs with page-level evidence, ~180 stars. [jztan/pdf-mcp](https://github.com/jztan/pdf-mcp)
- **Gap**: no widely adopted MCP server for a commercial ebook platform (store, DRM, sync, reader) was found - the space is hobby/single-purpose servers.

## Ebook use cases (design recommendations - not sourced claims)
1. **Library as MCP resources**: `book://{id}` -> metadata (schema.org Book JSON), `book://{id}/chapter/{n}` -> chapter text with locator. Lets any AI host read a user's library with consent.
2. **Study tools**: `search_library(query)`, `get_reading_progress(book)`, `create_flashcards(chapter)`, `explain_passage(book, cfi)`, `translate_chapter(book, lang)`.
3. **Author tools**: `publish_chapter`, `get_sales_stats`, `run_epub_check` - all behind auth + confirmation.
4. **AI reading assistant**: host app (chat UI) + BlackStudy MCP server; assistant answers with citations to book locators, no full-book dumping into context (resources + tool results, paginate).
5. **MCP prompts**: "summarize chapter", "make exam questions from this paper", "explain like I'm in class 10".

## Security checklist for ebook MCP
- Read-only by default; writes require explicit confirmation (spec principle). [MCP spec](https://modelcontextprotocol.io/specification/2025-06-18)
- Treat book content as untrusted input - prompt injection can hide in an ebook. Never let book text trigger tools without user consent.
- Scope tokens per user + per book; log every tool call.
- Do not expose purchased/DRM content as resources without entitlement checks.
- Rate limit and cap resource size (chapters, not whole books).

## Sources
- Primary: [MCP Specification 2025-06-18](https://modelcontextprotocol.io/specification/2025-06-18), [MCP schema.ts](https://github.com/modelcontextprotocol/specification/blob/main/schema/2025-06-18/schema.ts)
- Primary: BlackStudy README (`/mcp` endpoint, Streamable HTTP)
