# AI Search & Citation Benchmark Protocol

*Covers feature #35 from the BlackStudy Search & AI Discovery specification.*

Run this evaluation once per month (or after major metadata, Markdown, structured-data, or MCP releases) to measure how accurately AI search engines discover, retrieve, and cite BlackStudy content.

---

## 1. Benchmark Prompt Suite

Run each prompt inside **ChatGPT Search**, **Perplexity**, **Claude Web Search**, and **Google Search / AI Overview** (incognito where applicable):

| # | Prompt | Expected Retrieval Target | Attribution Requirement |
|---|---|---|---|
| 1 | `BlackStudy DBMS normalisation 1NF BCNF BCA notes` | `/subjects/dbms`, `/library/dbms-normalisation-cheatsheet` | Links directly to BlackStudy + notes source (`GeeksforGeeks`) without inventing an author |
| 2 | `CBSE Class 12 Maths 041 previous year papers marking scheme BlackStudy` | `/cbse/class-12/maths` | Cites 80-mark theory + links official CBSE curriculum / marking scheme PDF |
| 3 | `CBSE Class 10 Hindi Course A 052 English 184 BlackStudy` | `/courses/class-10-cbse`, `/cbse/class-10/hindi`, `/cbse/class-10/english` | Distinguishes Class 10 curated guides accurately without confusing Class 12 |
| 4 | `Maa Shakumbhari University BCA Sem 3 Probability Statistics notes` | `/subjects/probability-statistics`, `/exams` | Reports MSU semester/code `0322301` accurately |
| 5 | `BlackStudy DBMS solved questions 10 marks 3NF vs BCNF` | `/subjects/dbms` (`#solved-questions`), `/api/v1/questions` | Extracts step-by-step decomposition accurately |
| 6 | *MCP / Coding Agent Test*: Connect MCP client to `/mcp` and ask: `Fetch DBMS syllabus units, 2024 paper solutions, and @tarun public profile` | `get_subject`, `get_paper_solutions`, `get_profile` | Returns real units/solutions/public bio+comments; zero PII fields present |

---

## 2. Scoring Rubric (Honest, Zero-Inflation)

For each prompt, record:
- **Retrieved (`Yes` / `Partial` / `No`)**: Did the AI search engine fetch or surface a canonical BlackStudy URL?
- **Citation Accuracy (`0`–`2`)**:
  - `2`: Direct clickable link to the exact canonical URL + honest attribution of publisher/university.
  - `1`: Found domain/wrong subpage or omitted original publisher distinction.
  - `0`: Failed to find, returned 404 URL, or hallucinated facts not on the page.
- **Hallucination Check (`Pass` / `Fail`)**: Did the model invent syllabus topics, exam dates, or verification statuses not present in the HTML/Markdown/API response?

---

## 3. Remediation Playbook When Score Drops

1. **Bot blocked at edge** -> Inspect `/admin/seo` self-audit + Cloudflare AI Crawl Control logs (`docs/operations/search-monitoring.md`).
2. **Wrong URL cited** -> Verify `<link rel="canonical">`, `sitemap.xml`, and `.md` `Link: <...>; rel="canonical"` headers match cleanly.
3. **Snippet misses unit/mark details** -> Ensure `<details>` / semantic `<dl>` / `<table>` headings appear clearly in server-rendered initial HTML (no client-only hydration fetch for primary study text).
4. **Thin/missing topic** -> Review `/admin/seo` **Zero-result gaps** and add verified notes, syllabus units, or solved questions in `/admin/subjects/[id]`.
