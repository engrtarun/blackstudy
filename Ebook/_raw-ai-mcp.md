# AI in Ebooks & MCP: Raw Research Findings

*Prepared Dec 2026 for an ebook reading/publishing product exploring AI features and MCP integration. Every finding below carries a source URL that was actually fetched or verified during this research. Web search was unavailable in this environment, so a few bot-blocked sites (Midjourney, Blinkist, Grand View Research) are marked accordingly.*

---

## 1. AI writing & publishing tools

### Writing, drafting and editing

- **Sudowrite is positioned specifically for fiction.** Its site calls it the "Best AI Writing Partner for Fiction," with a fiction-specific model ("Muse"), a chat assistant, and story feedback. Source: [sudowrite.com](https://sudowrite.com/) · Confidence: high
- **NovelAI combines story generation with anime-style image generation.** The current site leads with NovelAI Diffusion V5 for images alongside its storytelling models. Source: [novelai.net](https://novelai.net/) · Confidence: high
- **Jasper has pivoted from copywriting to marketing agents.** It now describes itself as a platform to "put AI agents to work for marketing," orchestrating end-to-end marketing workflows. Source: [jasper.ai](https://www.jasper.ai/) · Confidence: high
- **Squibler targets book-length generation.** It offers AI book, novel, script and memoir generators plus templates, from blank page to finished manuscript. Source: [squibler.io](https://www.squibler.io/) · Confidence: high
- **Claude Projects are a first-class Claude feature.** Anthropic's help center documents them as project workspaces; this matters for an ebook product because it is the natural place to attach a manuscript as persistent context. Source: [Claude Help Center – What are projects?](https://support.claude.com/en/articles/9517075-what-are-projects) · Confidence: high
- **ChatGPT is the general-purpose default for book drafting and editing.** OpenAI's product page is the official reference; there is no separately branded "book writing" product verified here. Source: [chatgpt.com](https://chatgpt.com/) · Confidence: medium
- **Atticus is write-and-format software, not an AI generator.** It is a $147 one-time purchase, runs as a PWA on Windows/Mac/Linux/Chromebook, and exports EPUB, PDF and DOCX for print and ebook. Source: [atticus.io](https://atticus.io/) · Confidence: high
- **ProWritingAid markets a full storytelling toolkit.** It covers planning (Story Canvas, plot analysis), writing sessions and line editing, not just grammar. Source: [prowritingaid.com](https://prowritingaid.com/) · Confidence: high
- **Grammarly is the mainstream AI writing-assistance baseline.** Its site advertises AI guidance and text generation across apps and websites. Source: [grammarly.com](https://www.grammarly.com/) · Confidence: high

### Audiobook narration, translation and covers

- **ElevenLabs is the leading independent TTS platform.** Its site claims 17,500+ voices in 90+ languages with APIs and SDKs. Source: [elevenlabs.io](https://elevenlabs.io/) · Confidence: high (vendor claim)
- **Amazon Polly is AWS's TTS service.** It turns text into lifelike speech for applications, and is the cloud-native option for narration pipelines. Source: [aws.amazon.com/polly](https://aws.amazon.com/polly/) · Confidence: high
- **Speechify is a consumer reading/listening app.** It reads PDFs, books and web pages in 400+ voices across 60+ languages and claims 60M+ users. Source: [speechify.com](https://speechify.com/) · Confidence: high (vendor claim)
- **DeepL is a translation platform with an API.** Its current site covers text, speech and media translation plus API integration. Source: [deepl.com](https://www.deepl.com/en) · Confidence: high
- **Google Translate remains the free mass-market translator.** It covers English and 100+ languages. Source: [translate.google.com](https://translate.google.com/) · Confidence: high
- **Ideogram is a generative image platform with an API.** It covers image generation, editing and video models, and is a realistic cover-art option alongside Midjourney. Source: [ideogram.ai](https://ideogram.ai/) · Confidence: high
- **Midjourney is the other dominant cover-art tool.** Its site was bot-blocked during this research, so the official URL is cited but feature details could not be re-verified. Source: [midjourney.com](https://www.midjourney.com/) · Confidence: medium

---

## 2. Amazon Kindle AI policies

- **KDP requires disclosure of AI-generated content, but not AI-assisted content.** "AI-generated" means text, images or translations created by an AI tool, "even if you applied substantial edits afterwards"; "AI-assisted" means you created the content and used AI to edit, refine or brainstorm. Source: [Amazon KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390) · Confidence: high
- **The disclosure is per-publication and private.** Authors must inform KDP when publishing a new book or republishing an edited one; AI-generated cover and interior images count. Source: [Amazon KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390) · Confidence: high
- **In September 2023 Amazon capped self-publishing at three titles per day.** The Guardian reported it followed an influx of suspected AI-generated material; Amazon said it was "actively monitoring the rapid evolution of generative AI" and that "very few" publishers would be affected. Source: [The Guardian, Sep 20 2023](https://www.theguardian.com/books/2023/sep/20/amazon-restricts-authors-from-self-publishing-more-than-three-books-a-day-after-ai-concerns) · Confidence: high (2023 fact; current limit not re-verified)
- **The limit was widely seen as porous.** An Oxford Brookes publishing lecturer told The Guardian it would "probably not" be a gamechanger and that flooders "will find a work-around." Source: [The Guardian, Sep 20 2023](https://www.theguardian.com/books/2023/sep/20/amazon-restricts-authors-from-self-publishing-more-than-three-books-a-day-after-ai-concerns) · Confidence: high
- **KDP's AI disclosure requirement arrived a week before the three-book cap.** The Guardian links the two moves. Source: [The Guardian, Sep 20 2023](https://www.theguardian.com/books/2023/sep/20/amazon-restricts-authors-from-self-publishing-more-than-three-books-a-day-after-ai-concerns) · Confidence: high
- **Amazon's enforcement is a mix of automation and human review.** KDP says it uses "machine learning, automation, and dedicated teams of human reviewers," can reject or remove titles, and lets authors appeal. Source: [Amazon KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390) · Confidence: high
- **Amazon allows AI narration through KDP's "Virtual Voice" beta.** Authors pick an eligible ebook, choose from 80 voices across 7 English/Spanish/French/Italian variants, set a price of $3.99–$14.99, and earn 40% royalty; titles are labeled as virtual voice. Source: [KDP – Audiobooks with virtual voice](https://kdp.amazon.com/en_US/help/topic/G3QRL9HQNF273Q2H) · Confidence: high
- **Amazon says audiobooks are a major untapped format.** KDP states only 5% of all books on Amazon are released as audiobooks, which is the stated rationale for virtual voice. Source: [KDP – Audiobooks with virtual voice](https://kdp.amazon.com/en_US/help/topic/G3QRL9HQNF273Q2H) · Confidence: high (Amazon claim)
- **Kindle Translate is a KDP beta AI translation service.** Amazon expanded it to six languages (English, Spanish, German, French, Italian, Portuguese) so KDP authors can reach readers across markets. Source: [About Amazon – Kindle Translate](https://www.aboutamazon.com/news/books-and-authors/amazon-kindle-translate-books-authors) · Confidence: high
- **Kindle Translate has its own KDP help section, including quality, eligibility and royalty pages.** The help center lists "Beta: Kindle Translate," "Kindle Translate Languages," "Kindle Translate Quality" and "Pricing, royalties, and reports for translations." Source: [KDP Help – Beta: Kindle Translate](https://kdp.amazon.com/en_US/help/topic/GRSNH76FDTJHRX49) · Confidence: high
- **Kindle Colorsoft is now part of a color-first Kindle family.** Amazon's October 2026 lineup announcement describes the all-new Kindle, Kindle Paperwhite and Kindle Colorsoft as thinner and lighter with "seamless edge-to-edge color." Source: [About Amazon – new Kindle lineup](https://www.aboutamazon.com/news/devices/new-kindle-lineup-2026) · Confidence: high
- **Amazon's de facto stance is disclosure plus curation, not a ban.** It accepts AI books that follow its guidelines but reserves the right to remove titles that create a "poor customer experience." Source: [Amazon KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390) · Confidence: high
- **Despite that, independent measurement shows AI books reaching commercial scale.** A 2026 study of 14,419 self-published Amazon genre-fiction books found substantial-AI-text books taking a growing share of sales and top ranks (details in §7). Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high

---

## 3. AI reading features

- **NotebookLM has been rebranded "Gemini Notebook."** notebooklm.google now redirects to notebook.google, described as an AI research tool that analyzes your sources and turns complexity into clarity. This rebrand is a fresh, easily-missed finding. Source: [notebook.google](https://notebook.google/) · Confidence: high
- **Readwise Reader's "Ghostreader" is library-wide, not document-by-document.** Per Readwise docs, "Global Ghostreader" searches across your entire library and answers with citations that link back to the source. Source: [Readwise Docs – Ghostreader](https://docs.readwise.io/reader/docs/faqs/ghostreader) · Confidence: high
- **Kindle Recaps plus "Ask this Book" is Amazon's built-in AI reading layer.** "Recaps" refreshes you on books you've read, "Story So Far" gives spoiler-free recaps up to your stopping point, and "Ask this Book" answers questions about the book you're reading. Source: [About Amazon – Kindle Recaps](https://www.aboutamazon.com/news/books-and-authors/kindle-recaps-feature-ebook-series-refreshers) · Confidence: high
- **Claude is marketed as a general work assistant rather than a reading app.** It handles long context and documents but has no dedicated book-reading surface verified here. Source: [claude.com – product overview](https://claude.com/product/overview) · Confidence: high
- **Perplexity is an answer engine, not a bookstore reader.** It provides real-time, cited answers, and is useful for book-adjacent research rather than in-book reading. Source: [perplexity.ai](https://www.perplexity.ai/) · Confidence: high
- **Fable is a social reading app.** Its official site is live; specific "AI" features could not be verified because the app is JavaScript-only. Source: [fable.co](https://fable.co/) · Confidence: medium
- **Blinkist is a book-summary service.** Its AI-specific features could not be verified because the site is bot-blocked (HTTP 403); treat "Blinkist AI summaries" as unconfirmed branding. Source: [blinkist.com](https://www.blinkist.com/) · Confidence: low
- **ElevenReader is a read-aloud app for PDFs, ebooks and Kindle content.** It also offers free narrated audiobooks and is the consumer face of ElevenLabs. Source: [elevenreader.io](https://elevenreader.io/) · Confidence: high
- **Recraft is a designer-facing image/design AI, not a reading tool.** It is relevant to covers and marketing assets rather than in-book AI. Source: [recraft.ai](https://www.recraft.ai/) · Confidence: high
- **"Chat with PDF" is now a mature open-source MCP pattern.** jztan/pdf-mcp does agentic RAG over one PDF or a folder with page-level evidence for each answer, hybrid search and selective pagination. Source: [github.com/jztan/pdf-mcp](https://github.com/jztan/pdf-mcp) · Confidence: high
- **LORE is the closest thing to an AI book companion.** It turns ebooks into a knowledge graph, answers with every sentence cited, and refuses to spoil past your current chapter; it is built with GraphRAG + MCP. Source: [github.com/Jatin-Roopchandani/LORE](https://github.com/Jatin-Roopchandani/LORE) · Confidence: high

### What users expect from an AI reading assistant

- **Chapter summaries and spoiler-free recaps.** Kindle's "Story So Far" recaps up to your stopping point, and LORE enforces a no-spoilers-past-this-chapter rule. Source: [About Amazon – Kindle Recaps](https://www.aboutamazon.com/news/books-and-authors/kindle-recaps-feature-ebook-series-refreshers) · Confidence: high
- **Explain a difficult passage in context.** "Ask this Book" answers questions about the book being read. Source: [About Amazon – Kindle Recaps](https://www.aboutamazon.com/news/books-and-authors/kindle-recaps-feature-ebook-series-refreshers) · Confidence: high
- **Inline translation.** Kindle Translate handles whole-book translation, and Google Translate/DeepL handle passage-level translation. Source: [About Amazon – Kindle Translate](https://www.aboutamazon.com/news/books-and-authors/amazon-kindle-translate-books-authors) · Confidence: high
- **Character lists and entity tracking.** Kindle's X-Ray has long provided in-book character/entity lookup; KDP documents X-Ray for authors. Source: [KDP – X-Ray for Authors](https://kdp.amazon.com/en_US/help/topic/G202187230) · Confidence: medium (URL from KDP help navigation, not opened)
- **Grounded answers with citations.** Ghostreader and LORE both cite the passages they used, which is the emerging quality bar. Source: [Readwise Docs – Ghostreader](https://docs.readwise.io/reader/docs/faqs/ghostreader) · Confidence: high

---

## 4. Legal and IP

### NYT and Authors Guild suits

- **The New York Times sued Microsoft and OpenAI in December 2023.** NYT Co. hosts the lawsuit documents, and the case is SDNY No. 1:23-cv-11195. Source: [NYT Co. – Lawsuit Documents, Dec 2023](https://www.nytco.com/press/lawsuit-documents-dec-2023/) · Confidence: high
- **The NYT v. Microsoft docket is public on CourtListener.** Source: [CourtListener docket 68117049](https://www.courtlistener.com/docket/68117049/the-new-york-times-company-v-microsoft-corporation/) · Confidence: high
- **The Authors Guild filed a class action against OpenAI in September 2023.** George R.R. Martin, Jodi Picoult and other prominent authors joined. Source: [CNN, Sep 20 2023](https://edition.cnn.com/2023/09/20/tech/authors-guild-openai-lawsuit) · Confidence: high

### Author suits against AI labs

- **Bartz v. Anthropic settled for $1.5 billion.** NPR's headline is explicit: "Anthropic to pay authors $1.5 billion in settlement over chatbot training material." Source: [NPR, Sep 5 2025](https://www.npr.org/2025/09/05/g-s1-87367/anthropic-authors-settlement-pirated-chatbot-training-material) · Confidence: high
- **The settlement order itself is public.** A final approval order dated July 2026 is available in the docket record. Source: [CourtListener settlement PDF](https://storage.courtlistener.com/recap/gov.uscourts.cand.434709/gov.uscourts.cand.434709.231.0_2.pdf) · Confidence: high
- **Anthropic was accused of training on pirated books.** The Verge reported the authors' suit over pirated-book training in August 2024. Source: [The Verge, Aug 20 2024](https://www.theverge.com/2024/8/20/24224450/anthropic-copyright-lawsuit-pirated-books-ai) · Confidence: high
- **Kadrey v. Meta went Meta's way in June 2025.** The Guardian headline: "Meta wins AI copyright lawsuit as US judge rules against authors." Source: [The Guardian, Jun 26 2025](https://www.theguardian.com/technology/2025/jun/26/meta-wins-ai-copyright-lawsuit-as-us-judge-rules-against-authors) · Confidence: high

### Google Books and fair use

- **The Second Circuit's Authors Guild v. Google fair-use ruling stood.** The Supreme Court denied certiorari in April 2016, leaving Google's book-scanning win intact. Source: [Supreme Court Order List, Apr 18 2016](https://www.supremecourt.gov/orders/courtorders/041816zor_2co3.pdf) · Confidence: high
- **The district-court docket is archived publicly.** Source: [CourtListener – Authors Guild v. Google, 1:05-cv-08136](https://www.courtlistener.com/docket/4522355/the-authors-guild-v-google-inc/) · Confidence: high

### Pirated books in training data

- **Books3 was a large pirated-book dataset used in AI training.** It was part of EleutherAI's The Pile, an 800GB text dataset. Source: [arXiv 2101.00027 – The Pile](https://arxiv.org/abs/2101.00027) · Confidence: high
- **Books3 drew a public fight and takedown requests.** Wired documented the battle over the dataset; an anti-piracy group later requested its removal. Source: [Wired – The Battle Over Books3](https://www.wired.com/story/battle-over-books3/) · Confidence: high
- **The Anthropic case shows pirate datasets have financial consequences.** The $1.5B settlement over pirated training books is the largest author payout verified here. Source: [NPR, Sep 5 2025](https://www.npr.org/2025/09/05/g-s1-87367/anthropic-authors-settlement-pirated-chatbot-training-material) · Confidence: high

### Copyright in AI-generated books

- **AI-only output is not copyrightable in the US.** The Copyright Office's March 2023 registration guidance requires human authorship and disclosure of AI-generated material in applications. Source: [Federal Register, Mar 16 2023](https://www.federalregister.gov/documents/2023/03/16/2023-05321/copyright-registration-guidance-works-containing-material-generated-by-artificial-intelligence) · Confidence: high
- **Thaler v. Perlmutter confirmed AI output alone gets no copyright.** The New York Law Journal analysis is titled "'Thaler v. Perlmutter': AI Output is Not Copyrightable." Source: [Law.com, Sep 14 2023](https://www.law.com/newyorklawjournal/2023/09/14/thaler-v-perlmutter-ai-output-is-not-copyrightable/) · Confidence: high
- **The Copyright Office maintains the authoritative AI hub.** It hosts the guidance and its AI reports, including the copyrightability report. Source: [copyright.gov/ai](https://www.copyright.gov/ai/) · Confidence: high
- **Practical implication for a publishing platform:** an AI-drafted book may be uncopyrightable in its AI portions, so human contribution needs to be tracked and disclosed at registration. Source: [Federal Register, Mar 16 2023](https://www.federalregister.gov/documents/2023/03/16/2023-05321/copyright-registration-guidance-works-containing-material-generated-by-artificial-intelligence) · Confidence: high

---

## 5. Model Context Protocol (MCP)

### Specification and architecture

- **MCP is an open protocol for connecting LLM apps to external data and tools.** The current specification fetched here is revision 2026-07-28, built on JSON-RPC 2.0. Source: [modelcontextprotocol.io/specification](https://modelcontextprotocol.io/specification) · Confidence: high
- **It uses a host → client → server architecture.** The host creates multiple clients, each client talks to exactly one server, and servers expose focused capabilities. Source: [MCP Architecture spec](https://modelcontextprotocol.io/specification/2026-07-28/architecture) · Confidence: high
- **The current protocol is stateless.** Every request is self-contained and carries its own protocol version and capabilities; earlier versions used an `initialize` handshake and sessions. Source: [MCP Architecture spec](https://modelcontextprotocol.io/specification/2026-07-28/architecture) · Confidence: high
- **Servers are deliberately isolated.** A design principle is that servers "should not be able to read the whole conversation, nor 'see into' other servers" — the host keeps conversation history. Source: [MCP Architecture spec](https://modelcontextprotocol.io/specification/2026-07-28/architecture) · Confidence: high

### Primitives

- **MCP has three server primitives with distinct control.** Prompts are user-controlled templates, resources are application-controlled context, tools are model-controlled functions. Source: [MCP Server Features spec](https://modelcontextprotocol.io/specification/2026-07-28/server) · Confidence: high
- **Clients can expose elicitation.** Servers may request additional user input; sampling and roots are deprecated as of 2026-07-28. Source: [MCP Server Features spec](https://modelcontextprotocol.io/specification/2026-07-28/server) · Confidence: high
- **MCP now defines optional extensions.** Tasks (async long-running work), Skills over MCP (structured instructions), and MCP Apps (inline interactive UI such as charts, forms and video players) are negotiated per request. Source: [modelcontextprotocol.io/specification](https://modelcontextprotocol.io/specification) · Confidence: high

### Transports

- **Two standard transports exist.** stdio is newline-delimited JSON-RPC over a client-launched subprocess; Streamable HTTP posts each message to one endpoint with JSON or request-scoped SSE replies. Source: [MCP Transports spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) · Confidence: high
- **Custom transports are allowed.** They must preserve JSON-RPC framing, message patterns and per-request metadata; reliable byte streams should reuse stdio framing. Source: [MCP Transports spec](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports) · Confidence: high

### SDKs and ecosystem

- **Official SDKs exist for many languages.** TypeScript, Python, C#, Go, Rust and Ruby are Tier 1; Java is Tier 2; Swift, PHP and Kotlin are Tier 3. Source: [MCP SDKs](https://modelcontextprotocol.io/docs/2026-07-28/sdk.md) · Confidence: high
- **The TypeScript and Python SDKs are the mainstream choices.** Their GitHub repos are the canonical client/server libraries. Source: [typescript-sdk](https://github.com/modelcontextprotocol/typescript-sdk) · Confidence: high
- **Reference servers cover common integrations.** The official servers repo includes filesystem, fetch, git, memory and sequentialthinking, plus community links. Source: [modelcontextprotocol/servers](https://github.com/modelcontextprotocol/servers) · Confidence: high
- **GitHub runs its own MCP server.** github/github-mcp-server is GitHub's official MCP Server and has ~35k stars. Source: [github.com/github/github-mcp-server](https://github.com/github/github-mcp-server) · Confidence: high

### How MCP applies to an ebook platform (analysis)

- **Expose the library as MCP resources.** Resources are application-controlled context (file contents, etc.), so books, chapters and annotations fit naturally as URI-addressed resources; the host decides what to attach. Source: [MCP Server Features spec](https://modelcontextprotocol.io/specification/2026-07-28/server) · Confidence: high (grounded design pattern)
- **Expose search, annotation and progress as tools.** Tools are model-controlled functions, so `search_library`, `get_chapter`, `annotate_highlight`, `get_reading_progress` and `save_reading_progress` map cleanly; progress tools must be scoped and consent-gated. Source: [MCP Server Features spec](https://modelcontextprotocol.io/specification/2026-07-28/server) · Confidence: high
- **Run a separate MCP server for authors to publish.** Draft upload, metadata, cover and status actions are tools; the host must show the exact action and require consent before any publish/upload call, per MCP's tool-safety principles. Source: [MCP Architecture spec](https://modelcontextprotocol.io/specification/2026-07-28/architecture) · Confidence: high
- **The AI reading assistant should be a host, not a server.** Keeping the conversation in the host and sending only the current book context to the ebook server follows MCP's isolation principle and limits reader-data exposure. Source: [MCP Architecture spec](https://modelcontextprotocol.io/specification/2026-07-28/architecture) · Confidence: high
- **Remote servers should use OAuth 2.1.** MCP documents authorization for protecting sensitive resources and operations. Source: [MCP Security docs index](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md) · Confidence: high
- **MCP Apps could render in-book widgets.** Inline interactive UI (charts, forms, players) would let a reading assistant show character maps or chapter timelines inside the reader. Source: [modelcontextprotocol.io/specification](https://modelcontextprotocol.io/specification) · Confidence: medium

### Security concerns

- **The OWASP MCP Top 10 (2025) is the canonical risk checklist:**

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

Source: [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10) · Confidence: high

- **Tool descriptions are untrusted input.** The MCP spec says tool annotations and descriptions must be treated as untrusted unless the server is trusted, and hosts must get explicit user consent before invoking tools. Source: [MCP Architecture spec](https://modelcontextprotocol.io/specification/2026-07-28/architecture) · Confidence: high
- **Prompt injection is structural for a book platform.** Book text, author notes and annotations are attacker-controllable payloads that flow into the model; OWASP MCP06 covers exactly this. Source: [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10) · Confidence: high
- **MCP's security guidance also covers confused-deputy OAuth attacks, token passthrough, SSRF in OAuth discovery, state-handle hijacking and local-server compromise.** These matter if the ebook server is remote or runs locally in a desktop reader. Source: [MCP Security Best Practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md) · Confidence: high
- **State handles must not be treated as authentication.** With MCP stateless, servers mint explicit handles (e.g., reading-progress IDs) and must bind them server-side to the authenticated user. Source: [MCP Security Best Practices](https://modelcontextprotocol.io/docs/2026-07-28/tutorials/security/security_best_practices.md) · Confidence: high

---

## 6. MCP + content/reading examples

- **ebook-mcp is the most prominent ebook MCP server (~399 stars).** It supports mainstream ebook formats including EPUB and PDF to simplify ebook use with an LLM. Source: [github.com/onebirdrocks/ebook-mcp](https://github.com/onebirdrocks/ebook-mcp) · Confidence: high
- **calibre-mcp connects MCP to a Calibre library.** The trieloff server searches and reads books from Calibre (~61 stars); a newer caelum29 fork (~35 stars) adds read/write tools and multilingual semantic search. Source: [github.com/trieloff/calibre-mcp](https://github.com/trieloff/calibre-mcp) · Confidence: high
- **calibre_full_mcp_server offers granular permissions.** It supports read/write/import operations against a Calibre library (~25 stars). Source: [github.com/FaceDeer/calibre_full_mcp_server](https://github.com/FaceDeer/calibre_full_mcp_server) · Confidence: high
- **tw-ebook-mcp targets Taiwan's HyRead public-library collections (~100 stars).** It searches ebooks and availability locally. Source: [github.com/lunkerchen/tw-ebook-mcp](https://github.com/lunkerchen/tw-ebook-mcp) · Confidence: high
- **mcp-summarizer is a book-oriented summarization server (~166 stars).** It is tagged bookreader/ebook and summarizes long documents. Source: [github.com/0xshellming/mcp-summarizer](https://github.com/0xshellming/mcp-summarizer) · Confidence: high
- **LORE is a full AI reader built on MCP.** It does GraphRAG over owned ebooks with cited, spoiler-safe answers (~310 stars). Source: [github.com/Jatin-Roopchandani/LORE](https://github.com/Jatin-Roopchandani/LORE) · Confidence: high
- **Obsidian MCP servers are the mature "notes vault as context" pattern.** mcp-obsidian (~4.6k stars) uses the Obsidian REST API; obsidian-mcp-tools (~828), obsidian-mcp-server (~726) and obsidian-mcp-plugin (~471) offer semantic search, write and HTTP transports. Source: [github.com/MarkusPfundstein/mcp-obsidian](https://github.com/MarkusPfundstein/mcp-obsidian) · Confidence: high
- **PDF MCP servers are abundant.** jztan/pdf-mcp (~180 stars), I-CAN-hack/pdf-mcp (~83) and hanweg/mcp-pdf-tools (~76) cover RAG, image rendering and file operations. Source: [github.com/jztan/pdf-mcp](https://github.com/jztan/pdf-mcp) · Confidence: high
- **Kindle-specific MCP projects are small and experimental.** paperboy sends research papers to an e-reader via Zotero (~7 stars), and kindle-revive pushes books to Kindle (~5 stars). Source: [github.com/michaelellis003/paperboy](https://github.com/michaelellis003/paperboy) · Confidence: high
- **Gap:** no widely adopted MCP server for a commercial ebook platform (store, DRM, sync, reader) was found; the space is mostly hobby/single-purpose servers.

---

## 7. AI ebook market

- **A 2026 study measured AI penetration in real Amazon genre fiction.** It analyzed 14,419 self-published books (2023–2026) with daily sales records through June 2026. Source: [arXiv 2607.20349 – Generative AI floods and dilutes the market for books](https://arxiv.org/abs/2607.20349) · Confidence: high
- **None of the 14,419 sampled books disclosed AI content.** That is notable given KDP's disclosure requirement. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high (study finding)
- **AI books are a large catalog share but a smaller sales share.** Books with more than 25% detected AI text make up a large share of the catalog but a smaller share of sales. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high
- **AI books nonetheless reach commercial scale and take top ranks.** Their sales share grew over time, displacing non-AI books from scarce top-rank positions. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high
- **The market added sellers faster than revenue.** The number of books with observed sales in a quarter grew 19.2-fold, while quarterly revenue grew only 8.9-fold; revenue per selling book fell in most genres. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high
- **Kindle Unlimited availability correlates with AI displacement.** Non-AI books lose the most ground in high-AI-diffusion genres, especially where Kindle Unlimited availability is high. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high
- **Top AI books lean more on distinctive language from existing books.** Overlap rises with revenue for AI books, a gradient not detected for non-AI books. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high
- **The paper explicitly connects its findings to fair use.** It says the results bear on the market-effect question central to the fair-use defense. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high
- **Audiobooks are the biggest AI opportunity in publishing.** Amazon says only 5% of books on Amazon have audiobook editions. Source: [KDP – Audiobooks with virtual voice](https://kdp.amazon.com/en_US/help/topic/G3QRL9HQNF273Q2H) · Confidence: high (Amazon claim)
- **Academic work on AI audiobooks is emerging.** A 2025 Publishing Research Quarterly paper reviewed 28 AI voice-synthesis platforms, found only four tailored for audiobook production, and flagged authenticity, copyright and voice-cloning concerns. Source: [DOI 10.1007/s12109-025-10049-1](https://doi.org/10.1007/s12109-025-10049-1) · Confidence: high
- **BookAI.chat is an operating AI book product.** Its site is live, making it a direct comparable for AI-assisted book creation. Source: [bookai.chat](https://bookai.chat/) · Confidence: medium (product scope from title only)
- **Subtxt now redirects to Dramatica.** subtxt.app resolves to dramatica.com, so the original AI story-development brand appears folded into Dramatica. Source: [dramatica.com](https://dramatica.com/) · Confidence: medium
- **Caution: aibook.ai is a parked domain for sale, not a product.** The name sounds like a category leader but resolves to a domain-sale page. Source: [aibook.ai](https://aibook.ai/) · Confidence: high
- **Market-size claims could not be verified.** No credible primary figure for an "AI ebook market" was accessible in this environment (market-research sites were bot-blocked); treat vendor TAM numbers as unverified.

---

## 8. Risks

- **Copyright and ownership risk.** Training-data cases are still unsettled, and AI-generated portions may not be registerable, so platforms need human-authorship tracking and clear contributor terms. Source: [copyright.gov/ai](https://www.copyright.gov/ai/) · Confidence: high
- **Quality flooding and revenue dilution.** AI books grew selling-book count 19.2x while revenue grew 8.9x, lowering revenue per book in most genres. Source: [arXiv 2607.20349](https://arxiv.org/abs/2607.20349) · Confidence: high
- **Impersonation and trust erosion.** Amazon removed suspected AI books falsely listed under author Jane Friedman's name; attribution controls matter. Source: [The Guardian, Sep 20 2023](https://www.theguardian.com/books/2023/sep/20/amazon-restricts-authors-from-self-publishing-more-than-three-books-a-day-after-ai-concerns) · Confidence: high
- **Review and ranking integrity.** With AI books taking top-rank slots, platform trust depends on verified authorship, review integrity and ranking transparency; KDP's policy framework is the reference. Source: [Amazon KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390) · Confidence: medium
- **Reader data privacy.** The MCP spec requires hosts to obtain explicit user consent before exposing user data to servers and not to transmit resource data elsewhere without consent. Source: [MCP Architecture spec](https://modelcontextprotocol.io/specification/2026-07-28/architecture) · Confidence: high
- **Context over-sharing between tasks or users.** OWASP MCP10 flags shared or persistent context windows leaking one user's data to another. Source: [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10) · Confidence: high
- **Training on user books and manuscripts.** Authors should know what their platform licenses allow; the Authors Guild publishes guidance on AI licensing terms. Source: [Authors Guild – AI Licensing: What Authors Should Know](https://authorsguild.org/advocacy/artificial-intelligence/ai-licensing-what-authors-should-know/) · Confidence: high
- **Platform privacy terms govern reader data.** Amazon's KDP pages link to its privacy notice for how account and usage data is handled. Source: [Amazon Privacy Notice](https://www.amazon.com/gp/help/customer/display.html?ie=UTF8&nodeId=468496) · Confidence: high
- **Moderation burden.** KDP bans hate speech, child exploitation, pornography and misleading content, and polices "poor customer experience" with ML plus humans; an ebook platform needs equivalent review capacity. Source: [Amazon KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390) · Confidence: high
- **Agent/tool security.** Tool poisoning, prompt injection, supply-chain tampering, command injection, shadow servers and missing audit trails are all live MCP risks for an AI reading assistant. Source: [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10) · Confidence: high
- **Prompt injection from book content.** A malicious book or annotation can try to instruct the assistant; mitigations are least-privilege tools, consent prompts, output review and treating all book text as data, not instructions. Source: [OWASP MCP Top 10](https://owasp.org/projects/mcp-top-10) · Confidence: high

---

### Research method and access notes

- Web search was unavailable (HTTP 402), and DuckDuckGo/Bing/Mojeek returned bot challenges or unusable results; findings were built from direct fetches, GitHub's API, Wikipedia's API for source discovery, arXiv/OpenAlex APIs, and sitemaps.
- Bot-blocked and therefore marked lower confidence: Midjourney, Blinkist, Gizmodo, Grand View Research, Justia.
- Freshness note: MCP docs are current revision 2026-07-28; NotebookLM has rebranded to Gemini Notebook; Kindle Translate now covers six languages.
