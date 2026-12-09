# AI in Ebooks

## 4W1H
- **What**: AI for writing (draft/edit), narrating (TTS), translating, cover art, summarizing, and in-book assistants.
- **Why**: Lowers cost of content creation 10x and adds reading superpowers (recap, explain, translate, ask-the-book).
- **Where**: On the platform (assistant, translation, TTS) and in the author toolchain (drafting, covers).
- **When**: Assistant + TTS/translation first (they improve reading); full AI writing studio later.
- **Who**: Authors, readers, publishers; AI labs as suppliers.
- **How**: Hosted LLM APIs + MCP for tool access; human-in-the-loop for publishing decisions.

## AI writing tools
- Sudowrite - fiction-focused ("Best AI Writing Partner for Fiction", model "Muse"). [sudowrite.com](https://sudowrite.com/)
- NovelAI - story generation + anime image gen (Diffusion V5). [novelai.net](https://novelai.net/)
- Jasper - marketing agents pivot. [jasper.ai](https://www.jasper.ai/)
- Squibler - AI book/novel/script generators + templates. [squibler.io](https://www.squibler.io/)
- Claude Projects - persistent manuscript context. [Claude Help Center](https://support.claude.com/en/articles/9517075-what-are-projects)
- Atticus - write + format, $147 one-time, PWA, exports EPUB/PDF/DOCX. [atticus.io](https://atticus.io/)
- ProWritingAid - storytelling toolkit (Story Canvas, plot analysis, editing). [prowritingaid.com](https://prowritingaid.com/)
- Grammarly - mainstream AI writing baseline. [grammarly.com](https://www.grammarly.com/)

## Narration, translation, covers
- ElevenLabs - TTS, claims 17,500+ voices in 90+ languages (vendor claim). [elevenlabs.io](https://elevenlabs.io/)
- Amazon Polly - AWS TTS. [aws.amazon.com/polly](https://aws.amazon.com/polly/)
- Speechify - consumer reading app, 400+ voices, 60+ languages, claims 60M+ users. [speechify.com](https://speechify.com/)
- ElevenReader - read-aloud for PDFs/ebooks/Kindle content. [elevenreader.io](https://elevenreader.io/)
- DeepL - text/speech/media translation API. [deepl.com](https://www.deepl.com/en)
- Google Translate - free, 100+ languages. [translate.google.com](https://translate.google.com/)
- Ideogram - image gen/edit API for covers. [ideogram.ai](https://ideogram.ai/)
- Midjourney - cover art (site bot-blocked during research). [midjourney.com](https://www.midjourney.com/)

## Amazon KDP AI policy (most important rules to copy)
- AI-generated content must be **disclosed**; AI-assisted (you created it, AI edited) does not. AI covers/interior images count. Disclosure is private, per publication. [KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390)
- Sept 2023: self-publishing capped at **3 titles/day** after AI flood (Guardian). [Guardian Sep 20 2023](https://www.theguardian.com/books/2023/sep/20/amazon-restricts-authors-from-self-publishing-more-than-three-books-a-day-after-ai-concerns)
- Enforcement: "machine learning, automation, and dedicated teams of human reviewers" - reject/remove with appeal. [KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390)
- **Virtual Voice** narration: 80 voices, $3.99-$14.99 price, 40% royalty, labeled. Only 5% of books on Amazon have audiobooks (Amazon claim). [KDP virtual voice](https://kdp.amazon.com/en_US/help/topic/G3QRL9HQNF273Q2H)
- **Kindle Translate** beta: 6 languages (EN, ES, DE, FR, IT, PT). [About Amazon](https://www.aboutamazon.com/news/books-and-authors/amazon-kindle-translate-books-authors), [KDP help](https://kdp.amazon.com/en_US/help/topic/GRSNH76FDTJHRX49)

## AI reading features (what users now expect)
- **Kindle Recaps / "Story So Far" / "Ask this Book"** - spoiler-free recap up to your position, Q&A about the book. [About Amazon](https://www.aboutamazon.com/news/books-and-authors/kindle-recaps-feature-ebook-series-refreshers)
- **Readwise Reader "Ghostreader"** - library-wide AI search with citations back to source. [Readwise docs](https://docs.readwise.io/reader/docs/faqs/ghostreader)
- **NotebookLM rebranded to "Gemini Notebook"** - notebook.google redirects to notebook.google. [notebook.google](https://notebook.google/)
- **Kindle X-Ray** - characters/terms/locations lookup (long-standing). [KDP X-Ray](https://kdp.amazon.com/en_US/help/topic/G202187230)
- **LORE** - open-source AI book companion: ebooks -> knowledge graph, cited answers, refuses spoilers past current chapter, GraphRAG + MCP. [GitHub LORE](https://github.com/Jatin-Roopchandani/LORE)
- **pdf-mcp** - agentic RAG over PDFs with page-level evidence. [GitHub pdf-mcp](https://github.com/jztan/pdf-mcp)
- Quality bar emerging: **grounded answers with citations** + **no spoilers past the reader's position**.

## Legal / IP (keep this list)
- NYT v Microsoft & OpenAI (SDNY 1:23-cv-11195), filed Dec 2023. [NYT Co. press](https://www.nytco.com/press/lawsuit-documents-dec-2023/), [CourtListener](https://www.courtlistener.com/docket/68117049/the-new-york-times-company-v-microsoft-corporation/)
- Authors Guild class action v OpenAI, Sep 2023 (George R.R. Martin, Jodi Picoult et al.). [CNN](https://edition.cnn.com/2023/09/20/tech/authors-guild-openai-lawsuit)
- **Bartz v Anthropic - $1.5B settlement** over pirated training books (NPR, Sep 2025). [NPR](https://www.npr.org/2025/09/05/g-s1-87367/anthropic-authors-settlement-pirated-chatbot-training-material), [settlement PDF](https://storage.courtlistener.com/recap/gov.uscourts.cand.434709/gov.uscourts.cand.434709.231.0_2.pdf)
- Kadrey v Meta - Meta won, June 2025. [Guardian](https://www.theguardian.com/technology/2025/jun/26/meta-wins-ai-copyright-lawsuit-as-us-judge-rules-against-authors)
- Authors Guild v Google Books - fair use upheld; Supreme Court denied cert April 2016. [SCOTUS order list](https://www.supremecourt.gov/orders/courtorders/041816zor_2co3.pdf), [CourtListener](https://www.courtlistener.com/docket/4522355/the-authors-guild-v-google-inc/)
- Books3 pirated dataset (part of The Pile, 800GB). [arXiv 2101.00027](https://arxiv.org/abs/2101.00027), [Wired](https://www.wired.com/story/battle-over-books3/)
- US Copyright Office: AI-only output not copyrightable; human authorship required + AI disclosure. [Federal Register Mar 2023](https://www.federalregister.gov/documents/2023/03/16/2023-05321/copyright-registration-guidance-works-containing-material-generated-by-artificial-intelligence), [Thaler v Perlmutter analysis](https://www.law.com/newyorklawjournal/2023/09/14/thaler-v-perlmutter-ai-output-is-not-copyrightable/), [copyright.gov/ai](https://www.copyright.gov/ai/)

## AI ebook market (measured, not vendor TAM)
- 2026 study of **14,419** self-published Amazon genre-fiction books (2023-2026): none disclosed AI content despite KDP rules; >25%-AI-text books are a large catalog share but smaller sales share; AI sales share grew and displaced non-AI books from top ranks; selling-book count grew **19.2x** while quarterly revenue grew only **8.9x** -> revenue per book fell in most genres; KU availability correlates with AI displacement; AI books lean more on language overlapping existing books as revenue rises. [arXiv 2607.20349](https://arxiv.org/abs/2607.20349)
- Audiobooks: biggest AI upside - only ~5% of Amazon books have audio. [KDP](https://kdp.amazon.com/en_US/help/topic/G3QRL9HQNF273Q2H)
- Academic: 2025 review of 28 AI voice platforms, only 4 tailored for audiobooks, flags authenticity/copyright/voice-cloning. [DOI 10.1007/s12109-025-10049-1](https://doi.org/10.1007/s12109-025-10049-1)

## Risks
- Copyright over training data still unsettled; AI portions may be unregistrable. [copyright.gov/ai](https://www.copyright.gov/ai/)
- Quality flooding + revenue dilution (19.2x catalog vs 8.9x revenue). [arXiv 2607.20349](https://arxiv.org/abs/2607.20349)
- Impersonation: AI books falsely listed under author Jane Friedman's name were removed by Amazon. [Guardian](https://www.theguardian.com/books/2023/sep/20/amazon-restricts-authors-from-self-publishing-more-than-three-books-a-day-after-ai-concerns)
- Reader privacy: MCP requires explicit consent before exposing user data. [MCP spec](https://modelcontextprotocol.io/specification)
- Moderation burden: hate, CSAM, porn, misleading content must be policed (KDP model). [KDP Content Guidelines](https://kdp.amazon.com/en_US/help/topic/G200672390)
- Prompt injection from book text into AI assistant (see `09-mcp-in-ebook.md`).

## Recommendation for BlackStudy
- Start with **reader-facing AI**: chapter recap (spoiler-safe), explain passage, translate, ask-the-book with citations to locators.
- Author-facing AI later, with mandatory AI disclosure labels (KDP-style) and human review.
- India + study angle: AI doubt-solving over textbook content is the differentiator vs Kindle.

## Sources
- Primary: KDP help pages, About Amazon, Readwise docs, MCP docs, court filings, Federal Register, arXiv papers
- Secondary: Guardian, NPR, CNN, Wired
