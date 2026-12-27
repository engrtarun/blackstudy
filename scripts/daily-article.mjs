#!/usr/bin/env bun
// Daily article pipeline for BlackStudy.
//
//   bun scripts/daily-article.mjs --author tanyagupta            # 8:00 AM IST slot
//   bun scripts/daily-article.mjs --author EngrTarunDilwal       # 8:00 PM IST slot
//   ... --dry-brief     build/print the brief, no model calls beyond brief drafting
//   ... --force         ignore the "slot already has an article" guard
//   ... --attempts 2    topics to try if a run fails or is not publishable
//
// Picks the next seeded topic for the author, fetches free sources (Wikipedia +
// OpenAlex abstracts) and pre-resolves two free images, drafts the grounded
// brief (Gemini primary, Groq fallback), runs scripts/tanya-article.mjs with the
// same provider chain, verifies the pack gates, and inserts the pack on remote
// D1 for the author's IST slot. The already-deployed Cloudflare cron flips due
// scheduled rows to published (IndexNow, follower notifications, revalidation).
//
// Slot planning (run every 30 min from GitHub Actions or locally):
// - Missed slot within --catchup-hours (latest first) is caught up and goes
//   live ~3 minutes after insert through the same scheduled path.
// - The next slot is pre-generated once it is within --pregen-minutes.
// - Nothing to do exits 0 without touching any model.
//
// Seed state lives in remote D1 `site_settings` (`daily_article_state`) so a
// fresh GitHub Actions checkout does not restart the topic rotation at seed 0.

import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { candidateSlots, findTargetSlot } from "../src/lib/daily-schedule.ts";
import { searchCoverCandidates } from "../src/lib/cover-picker.ts";
import { AUTHOR_SEEDS } from "./daily-topics.mjs";

const ROOT = resolve(import.meta.dir, "..");
const UA = "BlackStudyBot/1.0 (editorial research; contact: editorial@blackstudy.in)";
const PROD_BASE = "https://blackstudy.pages.dev";
const DAILY_DIR = join(ROOT, ".cache", "daily");
const ARTICLES_DIR = join(DAILY_DIR, "articles");
const BRIEFS_DIR = join(DAILY_DIR, "briefs");
const LOGS_DIR = join(DAILY_DIR, "logs");
const STATE_FILE = join(DAILY_DIR, "state.json");

function loadDevVars() {
  const file = join(ROOT, ".dev.vars");
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue;
    let value = match[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(match[1] in process.env)) process.env[match[1]] = value;
  }
}

const AUTHORS = {
  tanyagupta: {
    username: "tanyagupta",
    slotHourIST: 8,
    eyebrow: "TANYA STUDIES",
    voice: {
      name: "Tanya Gupta",
      bio: "an M.Tech student in Delhi. Reads the 40-page chapter so you can read the 4-minute version.",
      tone: "warm, specific, dry humour, never condescending",
      rules: [
        "short paragraphs, 2-3 lines",
        "active voice and present tense",
        "concrete numbers and named sources",
        "one dry, self-deprecating line per ~300 words",
        "no fabricated first-person events or credentials",
        "no AI-slop phrases: delve, unlock, elevate, game-changer, in today's fast-paced world, it's important to note, navigate the landscape",
      ],
    },
    audience:
      "Indian college students (B.Tech, BSc, BCA, B.Com), 18-24, exam in 3-10 days, reading on a phone, low patience for theory",
    profile: "study methods, revision, exam preparation and learning science for Indian college students",
    fallbackImages: [
      "open book study",
      "library bookshelf",
      "notebook pencil",
      "classroom students",
      "study desk notes",
    ],
  },
  EngrTarunDilwal: {
    username: "EngrTarunDilwal",
    slotHourIST: 20,
    eyebrow: "ENGR TARUN",
    voice: {
      name: "EngrTarunDilwal",
      bio: "a software engineer who builds AI and web tools and writes practical engineering guides for students.",
      tone: "direct, technical, dry humour, no hype",
      rules: [
        "short paragraphs, 2-3 lines",
        "active voice and present tense",
        "concrete numbers, commands and named sources",
        "one dry, self-deprecating line per ~300 words",
        "no fabricated first-person events or credentials",
        "no AI-slop phrases: delve, unlock, elevate, game-changer, in today's fast-paced world, it's important to note, navigate the landscape",
      ],
    },
    audience:
      "Indian engineering students and early-career developers (18-24) building projects, preparing for placements and learning web development and AI tools on a laptop and a zero budget",
    profile: "practical software engineering, web development, AI coding tools, debugging, projects and placements",
    fallbackImages: [
      "laptop programming code",
      "computer code screen",
      "software developer desk",
      "book computer science",
      "computer keyboard",
    ],
  },
};

const args = process.argv.slice(2);
function arg(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
}
const username = arg("--author", null);
if (!username || !AUTHORS[username]) {
  console.error(`Pass --author <${Object.keys(AUTHORS).join("|")}>`);
  process.exit(1);
}
const author = AUTHORS[username];
const seeds = AUTHOR_SEEDS[username];
const dryBrief = args.includes("--dry-brief");
const force = args.includes("--force");
const attempts = Math.max(1, Number(arg("--attempts", "2")) || 2);
const catchupHours = Math.max(0, Number(arg("--catchup-hours", "36")) || 36);
const pregenMinutes = Math.max(0, Number(arg("--pregen-minutes", "90")) || 90);
const requestedProvider = String(arg("--provider", process.env.ARTICLE_PROVIDER || "auto")).toLowerCase();

loadDevVars();
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GROQ_KEY = process.env.GROQ_API_KEY;
// Provider chain: Gemini primary (higher free-tier TPM, can finish a full
// article), Groq backup on the next attempt. `--provider groq` or `gemini`
// pins one provider for debugging.
const PROVIDER_CHAIN = (() => {
  if (requestedProvider === "gemini") return GEMINI_KEY ? ["gemini"] : [];
  if (requestedProvider === "groq") return GROQ_KEY ? ["groq"] : [];
  const chain = [];
  if (GEMINI_KEY) chain.push("gemini");
  if (GROQ_KEY) chain.push("groq");
  return chain;
})();
if (!PROVIDER_CHAIN.length) {
  console.error(
    `No usable AI key for provider="${requestedProvider}". Set GEMINI_API_KEY (preferred) or GROQ_API_KEY in .dev.vars / environment.`,
  );
  process.exit(1);
}
const D1_STATE_KEY = "daily_article_state";
const MINUTE_MS = 60 * 1000;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let logFile = null;
function log(message) {
  const line = `[${new Date().toISOString()}] ${message}`;
  console.log(line);
  if (logFile) {
    try {
      appendFileSync(logFile, `${line}\n`, "utf8");
    } catch {
      /* logging must never sink the run */
    }
  }
}
function initLog(slotTag) {
  mkdirSync(LOGS_DIR, { recursive: true });
  logFile = join(LOGS_DIR, `${new Date().toISOString().slice(0, 10)}-${username}.log`);
  appendFileSync(logFile, `\n===== run ${new Date().toISOString()} ${username} ${slotTag} =====\n`, "utf8");
  return logFile;
}

// Slot planning (catch-up + pre-generation) lives in src/lib/daily-schedule.ts
// so the rules are unit-tested without D1; this script only supplies the rows.

// ------------------------------------------------------------------ state
function loadState() {
  try {
    const rows = d1Query(
      `SELECT value FROM site_settings WHERE key = ${sqlStr(D1_STATE_KEY)} LIMIT 1`,
    );
    if (rows.length && rows[0].value) {
      const remote = JSON.parse(rows[0].value);
      if (remote && typeof remote === "object") return remote;
    }
  } catch (error) {
    log(
      `state: D1 read unavailable (${String(error?.message ?? error).slice(0, 160)}); using local .cache/daily/state.json`,
    );
  }
  try {
    return JSON.parse(readFileSync(STATE_FILE, "utf8"));
  } catch {
    return {};
  }
}
function saveState(state) {
  mkdirSync(dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf8");
  try {
    const json = JSON.stringify(state);
    d1Query(
      `INSERT INTO site_settings (key, value, updated_at) VALUES (${sqlStr(D1_STATE_KEY)}, ${sqlStr(
        json,
      )}, ${sqlStr(new Date().toISOString())}) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    );
  } catch (error) {
    log(`WARN: could not persist pipeline state to D1: ${String(error?.message ?? error).slice(0, 200)}`);
  }
}
function pickSeed(state) {
  const entry = (state[username] ??= { cursor: 0, used: [], lastSlot: null });
  entry.used = Array.isArray(entry.used) ? entry.used : [];
  const used = new Set(entry.used);
  let cursor = Number(entry.cursor) || 0;
  for (let step = 0; step < seeds.length; step += 1) {
    const index = (cursor + step) % seeds.length;
    const seed = seeds[index];
    if (!used.has(seed.id)) {
      entry.cursor = (index + 1) % seeds.length;
      entry.used.push(seed.id);
      if (entry.used.length > Math.min(seeds.length, 60)) entry.used.shift();
      return seed;
    }
  }
  // Every seed has been used: start a fresh cycle from the cursor.
  const index = cursor % seeds.length;
  entry.cursor = (index + 1) % seeds.length;
  entry.used = [seeds[index].id];
  return seeds[index];
}

// ------------------------------------------------------------------ sources
function reconstructAbstract(inverted) {
  if (!inverted) return "";
  const words = [];
  for (const [word, positions] of Object.entries(inverted)) {
    for (const position of positions) words[position] = word;
  }
  return words.filter(Boolean).join(" ");
}

async function wikiLookup(title) {
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.replace(/ /g, "_"),
    )}?redirect=true`;
    const response = await fetch(url, {
      headers: { "user-agent": UA, accept: "application/json" },
      signal: AbortSignal.timeout(25_000),
    });
    if (!response.ok) return null;
    const json = await response.json();
    if (json.type === "disambiguation" || !json.extract || json.extract.length < 120) return null;
    return {
      title: json.title,
      url: json.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`,
      extract: json.extract,
    };
  } catch {
    return null;
  }
}

const WIKI_STOP = new Set([
  "with", "from", "that", "this", "your", "students", "education", "using", "when", "what", "does",
  "into", "about", "more", "than", "then", "them", "they", "have", "will", "also", "only", "just",
  "over", "after", "before", "between", "actually", "really", "should", "would", "could", "their",
]);

async function findWikiSources(query, wanted) {
  const core = [
    ...new Set(
      query
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 3 && !WIKI_STOP.has(word)),
    ),
  ];
  const words = query.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const queries = [];
  const addQuery = (value) => {
    const clean = value.trim();
    if (clean && !queries.includes(clean)) queries.push(clean);
  };
  addQuery(words.slice(0, 2).join(" "));
  addQuery(words.slice(0, 3).join(" "));
  for (let i = 0; i < Math.min(words.length - 1, 6); i += 1) {
    addQuery(`${words[i]} ${words[i + 1]}`);
  }
  const titles = [];
  const addTitle = (title) => {
    if (title && !titles.some((item) => item.title === title)) titles.push({ title, rank: titles.length });
  };
  for (const q of queries.slice(0, 6)) {
    try {
      const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
        q,
      )}&srlimit=5&format=json&origin=*`;
      const response = await fetch(url, {
        headers: { "user-agent": UA, accept: "application/json" },
        signal: AbortSignal.timeout(25_000),
      });
      if (!response.ok) continue;
      const json = await response.json();
      for (const item of json.query?.search ?? []) addTitle(item.title);
    } catch {
      /* try the next query */
    }
    await sleep(250);
  }
  const candidates = [];
  for (const candidate of titles) {
    if (/disambiguation|list of|glossary|outline of|index of/i.test(candidate.title)) continue;
    const page = await wikiLookup(candidate.title);
    if (!page) continue;
    const lowerTitle = page.title.toLowerCase();
    const lowerExtract = page.extract.toLowerCase();
    const titleHits = core.filter((word) => lowerTitle.includes(word)).length;
    const extractHits = core.filter((word) => lowerExtract.includes(word)).length;
    const score = titleHits * 3 + extractHits;
    if (score <= 0) continue;
    candidates.push({ ...page, score, rank: candidate.rank });
    await sleep(150);
  }
  candidates.sort((a, b) => b.score - a.score || a.rank - b.rank);
  const found = [];
  for (const page of candidates) {
    if (found.length >= wanted) break;
    found.push({
      id: `wiki-${found.length + 1}`,
      url: page.url,
      kind: "tertiary",
      type: "page",
      note: `Encyclopedia overview (Wikipedia: ${page.title}). Treat it as a map to key studies, not as proof.`,
      snippet: page.extract.slice(0, 650),
    });
    await sleep(200);
  }
  return found;
}

const DOC_QUERIES = {
  "debounce-vs-throttle": "debounce throttle",
  "async-await-vs-promises": "Using promises",
  "why-typecheckers": "TypeScript",
  "git-branching-solo": "Git version control",
  "http-status-codes": "HTTP status codes",
  "cache-control-basics": "HTTP caching Cache-Control",
  "cors-errors": "CORS cross-origin",
  "react-state-location": "React state",
  "useeffect-mistakes": "React useEffect",
  "css-flex-vs-grid": "CSS flexbox grid layout",
  "responsive-breakpoints": "responsive design mobile-first",
  "accessibility-labels": "accessibility forms labels",
  "lighthouse-performance": "web performance",
  "password-hashing": "salt password hashing",
  "data-structures-choose": "JavaScript data structures map set",
  "regex-basics": "regular expressions",
};

function sourceStem(word) {
  return String(word)
    .toLowerCase()
    .replace(/(ing|ion|ed|es|s)$/i, "")
    .replace(/e$/i, "");
}
function stemSet(text) {
  return new Set(
    String(text ?? "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .map(sourceStem)
      .filter(Boolean),
  );
}

async function findPaperSources(query, wanted) {
  // Skew toward exact title/abstract matches; general OpenAlex search pulls in
  // broad landmark papers that share only one generic word with the seed.
  const queries = [query];
  const topicWords = query.split(/\s+/).filter(Boolean);
  if (topicWords.length > 3) queries.push(topicWords.slice(0, 3).join(" "));
  const stop = new Set(["with", "from", "that", "this", "when", "what", "your", "using", "about", "into", "than", "then", "also", "only", "just", "more", "over", "after", "before", "they", "them", "their", "have", "will", "should", "would", "could"]);
  const terms = [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !stop.has(w)).map(sourceStem))];
  const papers = [];
  const seenDoi = new Set();
  for (const q of queries) {
    if (papers.length >= wanted) break;
    const endpoints = [
      `https://api.openalex.org/works?filter=title_and_abstract.search:${encodeURIComponent(q)},has_abstract:true&per-page=10&mailto=editorial@blackstudy.in`,
      `https://api.openalex.org/works?search=${encodeURIComponent(q)}&filter=has_abstract:true&per-page=10&mailto=editorial@blackstudy.in`,
    ];
    for (let endpoint = 0; endpoint < endpoints.length; endpoint += 1) {
      if (papers.length >= wanted) break;
      try {
        const response = await fetch(endpoints[endpoint], {
          headers: { "user-agent": UA, accept: "application/json" },
          signal: AbortSignal.timeout(25_000),
        });
        if (!response.ok) continue;
        const json = await response.json();
        const candidates = [];
        for (const work of json.results ?? []) {
          const doi = String(work.doi ?? "").replace(/^https?:\/\/doi\.org\//i, "");
          if (!doi || seenDoi.has(doi.toLowerCase())) continue;
          const abstract = reconstructAbstract(work.abstract_inverted_index);
          const words = abstract.split(/\s+/).filter(Boolean).length;
          if (words < 60 || !work.title) continue;
          const workStems = stemSet(`${work.title} ${abstract}`);
          const hits = terms.filter((term) => workStems.has(term)).length;
          // Broad full-text search needs corroboration; the filtered endpoint is tight already.
          if (endpoint === 1 && hits < Math.min(2, terms.length)) continue;
          candidates.push({ work, doi, abstract, hits });
        }
        candidates.sort((a, b) => b.hits - a.hits);
        for (const { work, doi, abstract } of candidates) {
          if (papers.length >= wanted) break;
          if (seenDoi.has(doi.toLowerCase())) continue;
          seenDoi.add(doi.toLowerCase());
          papers.push({
            id: `paper-${papers.length + 1}`,
            url: `https://doi.org/${doi}`,
            doi,
            kind: "study",
            type: "paper",
            note: `Peer-reviewed study abstract: ${work.title} (${work.publication_year ?? "n.d."}). Use only what the abstract states.`,
            snippet: `${work.title}. ${work.publication_year ?? ""}. Abstract: ${abstract}`.slice(0, 650),
            year: work.publication_year,
            title: work.title,
          });
        }
      } catch {
        /* try the next endpoint or query */
      }
      await sleep(350);
    }
  }
  return papers;
}

async function findDocSources(query, wanted) {
  const terms = [...new Set(query.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2).map(sourceStem))];
  const docs = [];
  const seen = new Set();
  try {
    const url = `https://developer.mozilla.org/api/v1/search?q=${encodeURIComponent(
      query,
    )}&locale=en-US&size=8`;
    const response = await fetch(url, {
      headers: { "user-agent": UA, accept: "application/json" },
      signal: AbortSignal.timeout(25_000),
    });
    if (!response.ok) return docs;
    const json = await response.json();
    const candidates = [];
    for (const doc of json.documents ?? []) {
      const mdnUrl = String(doc.mdn_url ?? "");
      if (!mdnUrl.startsWith("/en-US/docs/") || mdnUrl.startsWith("/en-US/docs/MDN/")) continue;
      if (seen.has(mdnUrl)) continue;
      const titleStems = stemSet(doc.title);
      const allStems = stemSet(`${doc.title} ${doc.summary ?? ""}`);
      const titleHits = terms.filter((term) => titleStems.has(term)).length;
      const hits = terms.filter((term) => allStems.has(term)).length;
      // Keep pages whose title names the subject or whose text matches at least
      // two query terms; drop fuzzy hits that matched one generic word.
      if (titleHits === 0 && hits < 2) continue;
      candidates.push({ doc, mdnUrl, score: titleHits * 3 + hits });
    }
    candidates.sort((a, b) => b.score - a.score);
    for (const { doc, mdnUrl } of candidates) {
      if (docs.length >= wanted) break;
      if (seen.has(mdnUrl)) continue;
      seen.add(mdnUrl);
      docs.push({
        id: `docs-${docs.length + 1}`,
        url: `https://developer.mozilla.org${mdnUrl}`,
        kind: "documentation",
        type: "page",
        note: `Official MDN Web Docs page: ${doc.title}. Use its technical definitions, examples and warnings only.`,
        snippet: `${doc.title}: ${doc.summary ?? ""}`.slice(0, 650),
        title: doc.title,
      });
    }
  } catch {
    /* try without docs */
  }
  return docs;
}

async function collectSources(seed) {
  const wiki = await findWikiSources(seed.q, 3);
  const papers = await findPaperSources(seed.q, 3);
  const docQuery = DOC_QUERIES[seed.id];
  const docs = username === "EngrTarunDilwal" && docQuery ? await findDocSources(docQuery, 3) : [];
  // Prefer a mix; the pipeline needs >= 3 usable sources and 8 distinct citations.
  let combined;
  if (docs.length) {
    combined = [...docs.slice(0, 2), ...wiki.slice(0, 2), ...papers.slice(0, 2)];
  } else {
    combined = [...wiki.slice(0, 2), ...papers.slice(0, 3)];
  }
  if (combined.length < 5) {
    for (const extra of [...docs.slice(2), ...wiki.slice(2), ...papers.slice(2)]) {
      if (combined.length >= 5) break;
      if (!combined.includes(extra)) combined.push(extra);
    }
  }
  combined = combined.slice(0, 5);
  const sources = combined.map(({ snippet, year, title, ...source }, index) => ({
    ...source,
    id: `${source.type === "paper" ? "paper" : source.kind === "documentation" ? "docs" : "wiki"}-${
      combined.slice(0, index + 1).filter((s) => s.type === source.type && s.kind === source.kind).length
    }`,
  }));
  const digest = combined
    .map(
      (source, index) =>
        `[${index + 1}] ${
          source.kind === "documentation" ? "Docs" : source.type === "paper" ? "Study" : "Wikipedia"
        }: ${source.title ?? source.note ?? source.url}\nURL: ${source.url}\nSnippet: ${source.snippet}`,
    )
    .join("\n\n");
  return { sources, digest };
}

// ------------------------------------------------------------------ groq brief
const BRIEF_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    topic: { type: "string" },
    angle: { type: "string" },
    promise: { type: "string" },
    disclosure: { type: "string" },
    mustInclude: { type: "array", items: { type: "string" } },
    avoid: { type: "array", items: { type: "string" } },
    imageBriefs: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          marker: { type: "string" },
          query: { type: "string" },
          queryAlt: { type: "string" },
          role: { type: "string", enum: ["prove", "explain", "show"] },
          alt: { type: "string" },
          caption: { type: "string" },
        },
        required: ["marker", "query", "queryAlt", "role", "alt", "caption"],
      },
    },
  },
  required: ["topic", "angle", "promise", "disclosure", "mustInclude", "avoid", "imageBriefs"],
};

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";

/** Gemini's responseSchema rejects JSON-Schema keywords Groq needs, so strip them. */
function withoutAdditionalProperties(node) {
  if (Array.isArray(node)) return node.map(withoutAdditionalProperties);
  if (!node || typeof node !== "object") return node;
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === "additionalProperties") continue;
    out[key] = withoutAdditionalProperties(value);
  }
  return out;
}

function briefPrompt(seed, digest) {
  const system = `You are the planning editor for BlackStudy. You write concise briefs for a daily article written by ${author.voice.name}. ${author.voice.bio} Voice: ${author.voice.tone}. You use only the supplied sources. Return strict JSON only.`;
  const user = `Topic seed: ${seed.topic}
Source search query: ${seed.q}
Audience: ${author.audience}
Writer focus: ${author.profile}
Today: ${new Date().toISOString().slice(0, 10)}

Freshly fetched sources (titles and snippets; do not invent facts beyond these):
${digest}

Write the article brief:
- topic: crisp article topic (<= 120 chars) grounded in the seed and what these sources can actually support.
- angle: one specific editorial angle, not generic advice.
- promise: what the reader can do or understand by the end; concrete and achievable from these sources.
- disclosure: one honest sentence about the limits of the evidence. If the article proposes a routine, schedule or checklist built from research, say no study tested this exact routine; otherwise state the main evidence limit.
- mustInclude: 5 concrete things the article must cover.
- avoid: 5 specific mistakes or unsupported claims to avoid; always include fabricated personal anecdotes, guaranteed marks/scores/ranks, and claims without a source.
- imageBriefs: exactly 2 entries. marker is a unique kebab-case id; query and queryAlt are 2-4 word Wikimedia Commons image search phrases that should find a relevant diagram/photo; role is "prove", "explain" or "show"; alt is descriptive and <= 125 chars; caption is one sentence without credit text.
Do not promise medical, legal, financial or guaranteed-result advice.`;
  return { system, user };
}

async function geminiBrief(seed, digest) {
  const { system, user } = briefPrompt(seed, digest);
  const explicitModel = arg("--brief-model", null);
  const models = [
    ...new Set([explicitModel, "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"].filter(Boolean)),
  ];
  let lastError = null;
  for (const model of models) {
    const body = {
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.45,
        maxOutputTokens: 4096,
        responseMimeType: "application/json",
        responseSchema: withoutAdditionalProperties(BRIEF_SCHEMA),
      },
    };
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const started = Date.now();
      try {
        const response = await fetch(`${GEMINI_BASE}/models/${model}:generateContent`, {
          method: "POST",
          headers: { "x-goog-api-key": GEMINI_KEY, "content-type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(120_000),
        });
        const text = await response.text();
        if (response.ok) {
          const json = JSON.parse(text);
          const candidate = json.candidates?.[0];
          const raw = (candidate?.content?.parts ?? [])
            .filter((part) => part.thought !== true)
            .map((part) => part.text)
            .filter(Boolean)
            .join("");
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch {
            throw new Error(`brief non-JSON: ${raw.slice(0, 160)}`);
          }
          log(
            `brief ok gemini ${model} ${(Date.now() - started) / 1000}s tokens=${
              json.usageMetadata?.totalTokenCount ?? "?"
            }`,
          );
          return parsed;
        }
        lastError = new Error(`brief gemini ${model} HTTP ${response.status}: ${text.slice(0, 250)}`);
        if (response.status === 429 || response.status >= 500) {
          const retryAfter = Number(response.headers.get("retry-after"));
          const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000 * (attempt + 1);
          if (attempt < 2) {
            log(`brief gemini ${response.status}; waiting ${(wait / 1000).toFixed(1)}s`);
            await sleep(Math.min(30_000, wait));
            continue;
          }
        }
        break;
      } catch (error) {
        lastError = error;
        log(`brief gemini attempt ${attempt + 1} failed: ${String(error?.message ?? error).slice(0, 200)}`);
        if (attempt < 2) await sleep(4000 * (attempt + 1));
      }
    }
  }
  throw lastError ?? new Error("gemini brief failed");
}

async function groqBrief(seed, digest) {
  const { system, user } = briefPrompt(seed, digest);
  const body = {
    model: arg("--brief-model", "openai/gpt-oss-20b"),
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: {
      type: "json_schema",
      json_schema: { name: "article_brief", strict: true, schema: BRIEF_SCHEMA },
    },
    max_completion_tokens: 1700,
    temperature: 0.45,
    reasoning_effort: "low",
  };

  let lastError;
  let switchedBriefModel = false;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const started = Date.now();
    try {
      const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${GROQ_KEY}`, "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(120_000),
      });
      const text = await response.text();
      if (response.ok) {
        const json = JSON.parse(text);
        const content = json.choices?.[0]?.message?.content ?? "";
        let parsed;
        try {
          parsed = JSON.parse(content);
        } catch {
          throw new Error(`brief non-JSON: ${content.slice(0, 160)}`);
        }
        log(
          `brief ok ${body.model} ${(Date.now() - started) / 1000}s tokens=${
            json.usage?.total_tokens ?? "?"
          }`,
        );
        return parsed;
      }
      lastError = new Error(`brief HTTP ${response.status}: ${text.slice(0, 300)}`);
      if (response.status === 401 || response.status === 403) throw lastError;
      if (response.status === 429 && /tokens per day|TPD/i.test(text) && !switchedBriefModel) {
        switchedBriefModel = true;
        body.model = "openai/gpt-oss-120b";
        log(`brief TPD on previous model; switching to ${body.model}`);
        continue;
      }
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const reset = String(response.headers.get("x-ratelimit-reset-tokens") ?? "");
        const match = reset.match(/^(\d+(?:\.\d+)?)(ms|s|m)?$/i);
        let wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 0;
        if (!wait && match) {
          const n = Number(match[1]);
          wait = match[2] === "m" ? n * 60_000 : match[2] === "ms" ? n : n * 1000;
        }
        if (!wait) wait = response.status === 429 ? 10_000 : 3000 * 2 ** attempt;
        wait = Math.min(70_000, Math.max(2000, wait + 500));
        log(`brief ${response.status}; waiting ${(wait / 1000).toFixed(1)}s`);
        await sleep(wait);
        continue;
      }
      throw lastError;
    } catch (error) {
      lastError = error;
      log(`brief attempt ${attempt + 1} failed: ${String(error?.message ?? error).slice(0, 200)}`);
      if (attempt >= 5) break;
      await sleep(4000 * (attempt + 1));
    }
  }
  throw lastError ?? new Error("brief generation failed");
}

/**
 * Draft the brief with the first provider that answers. The order follows the
 * same chain as the article pipeline: Gemini first, Groq as backup.
 */
async function generateBrief(seed, digest) {
  let lastError = null;
  for (const candidate of PROVIDER_CHAIN) {
    try {
      if (candidate === "gemini") return { raw: await geminiBrief(seed, digest), provider: "gemini" };
      return { raw: await groqBrief(seed, digest), provider: "groq" };
    } catch (error) {
      lastError = error;
      log(`brief provider ${candidate} failed: ${String(error?.message ?? error).slice(0, 240)}`);
    }
  }
  throw lastError ?? new Error("brief generation failed");
}

// ------------------------------------------------------------------ images
const COMMON_IMAGES = [
  "open book",
  "library books",
  "notebook pencil",
  "laptop computer",
  "computer code",
  "classroom",
  "mathematics",
  "study notes",
];

async function resolveBriefImages(imageBriefs, seed) {
  const specs =
    (imageBriefs ?? []).length >= 2
      ? imageBriefs.slice(0, 2)
      : [
          { marker: "fig-1", query: seed.q, queryAlt: author.fallbackImages[0], role: "explain", alt: seed.topic, caption: "" },
          { marker: "fig-2", query: seed.q, queryAlt: author.fallbackImages[1], role: "show", alt: seed.topic, caption: "" },
        ];
  const usedUrls = new Set();
  const usedMarkers = new Set();
  const resolved = [];
  for (let index = 0; index < specs.length; index += 1) {
    const spec = specs[index];
    let marker = String(spec.marker ?? `fig-${index + 1}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || `fig-${index + 1}`;
    while (usedMarkers.has(marker)) marker = `${marker}-${index + 1}`;
    usedMarkers.add(marker);

    const queries = [
      spec.query,
      spec.queryAlt,
      ...author.fallbackImages,
      ...COMMON_IMAGES,
    ].filter((q) => typeof q === "string" && q.trim().length > 2);
    let picked = null;
    let pickedQuery = null;
    for (const query of [...new Set(queries)]) {
      try {
        const candidates = await searchCoverCandidates(query);
        for (const candidate of candidates) {
          if (!usedUrls.has(candidate.url)) {
            picked = candidate;
            pickedQuery = query;
            break;
          }
        }
      } catch (error) {
        log(`  image search failed "${query}": ${String(error?.message ?? error).slice(0, 120)}`);
      }
      if (picked) break;
      await sleep(250);
    }
    if (!picked) {
      throw new Error(`could not resolve a Commons image for marker ${marker}`);
    }
    usedUrls.add(picked.url);
    log(`  image ${marker}: "${pickedQuery}" -> ${picked.title} (${picked.licence})`);
    resolved.push({
      marker,
      query: spec.query,
      queryAlt: spec.queryAlt,
      role: spec.role ?? "explain",
      alt: String(spec.alt ?? picked.title.replace(/^File:/, "")).slice(0, 125),
      caption: spec.caption ?? "",
      url: picked.url,
      credit: `${picked.licence}, via ${picked.provider}`,
      sourcePage: picked.page,
      page: picked.page,
      licence: picked.licence,
    });
  }
  return resolved;
}

// ------------------------------------------------------------------ brief build
function slugValue(value, fallback) {
  return (
    String(value ?? "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || fallback
  );
}

async function buildBrief(seed, slot) {
  log(`topic seed ${seed.id}: ${seed.topic}`);
  const { sources, digest } = await collectSources(seed);
  log(`sources: ${sources.length} (${sources.map((s) => s.id).join(", ")})`);
  if (sources.length < 3) {
    throw new Error(`only ${sources.length} usable source(s) found for ${seed.id}`);
  }
  const { raw, provider: briefProvider } = await generateBrief(seed, digest);
  log(`brief drafted by ${briefProvider}`);
  const topic = String(raw.topic ?? seed.topic).slice(0, 180);
  const mustInclude = (Array.isArray(raw.mustInclude) ? raw.mustInclude : [])
    .map(String)
    .filter(Boolean)
    .slice(0, 6);
  if (mustInclude.length < 3) {
    mustInclude.push(
      "what the evidence says and what it cannot show",
      "a concrete step-by-step routine the reader can use today",
      "common mistakes and how to avoid them",
    );
  }
  const avoid = (Array.isArray(raw.avoid) ? raw.avoid : []).map(String).map((s) => s.trim()).filter(Boolean);
  const avoidKey = (value) => value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  for (const defaultAvoid of ["Fabricated personal anecdotes", "Guaranteed marks or ranks", "Claims without a source"]) {
    const marker = avoidKey(defaultAvoid).split(" ").slice(0, 2).join(" ");
    if (!avoid.some((entry) => avoidKey(entry).includes(marker))) avoid.unshift(defaultAvoid);
  }
  const uniqueAvoid = [];
  for (const entry of avoid) {
    if (!uniqueAvoid.some((existing) => avoidKey(existing) === avoidKey(entry))) uniqueAvoid.push(entry);
  }
  const images = await resolveBriefImages(raw.imageBriefs, seed);
  const coverQuery = images[0]?.query || seed.q;
  const coverAlt = images[1]?.query || seed.q;
  const brief = {
    id: `${slot.dateIST}-${seed.id}`,
    authorUsername: username,
    topic,
    audience: author.audience,
    angle: String(raw.angle ?? "").trim() || `A practical, evidence-grounded guide to ${topic}`,
    promise:
      String(raw.promise ?? "").trim() ||
      "By the end you have one concrete routine and know exactly where the evidence stops.",
    disclosure:
      String(raw.disclosure ?? "").trim() ||
      "This guide turns the cited research into an editorial routine. No study tested this exact routine, so treat the steps as a sensible plan rather than a proven formula.",
    mustInclude,
    avoid: uniqueAvoid.slice(0, 6),
    sources: sources.map(({ snippet, ...source }) => source),
    images,
    cover: { query: coverQuery, queryAlt: coverAlt },
    voice: { ...author.voice, eyebrow: author.eyebrow },
    theme: "auto",
    accent: "auto",
  };
  mkdirSync(BRIEFS_DIR, { recursive: true });
  const briefPath = join(BRIEFS_DIR, `${brief.id}.json`);
  writeFileSync(briefPath, JSON.stringify(brief, null, 2), "utf8");
  log(`brief written ${briefPath}`);
  log(`  topic: ${brief.topic}`);
  log(`  angle: ${brief.angle}`);
  return { brief, briefPath };
}

// ------------------------------------------------------------------ pipeline
function runPipeline(briefPath, provider) {
  mkdirSync(ARTICLES_DIR, { recursive: true });
  // A previous failed run with the same brief id leaves draft/revised
  // checkpoints behind. Regenerate them from the cached claims so a retry
  // cannot reuse a non-publishable draft; the verified claims cache stays.
  const briefId = basename(briefPath, ".json");
  for (const name of ["outline", "draft", "seo", "qa", "revised", "cover", "cover-color"]) {
    rmSync(join(ARTICLES_DIR, `${briefId}.${name}.json`), { force: true });
  }
  const started = Date.now();
  log(`running article pipeline for ${briefPath} (provider=${provider})`);
  const result = spawnSync(
    process.execPath,
    [
      join(ROOT, "scripts", "tanya-article.mjs"),
      "--brief",
      briefPath,
      "--provider",
      provider,
      "--author",
      username,
      "--out",
      ARTICLES_DIR,
    ],
    { cwd: ROOT, encoding: "utf8", env: process.env, maxBuffer: 200 * 1024 * 1024 },
  );
  const output = `${result.stdout ?? ""}${result.stderr ? `\n--- stderr ---\n${result.stderr}` : ""}`;
  const logFileForRun = join(LOGS_DIR, `${new Date().toISOString().slice(0, 10)}-${username}-pipeline.log`);
  appendFileSync(
    logFileForRun,
    `\n===== ${new Date().toISOString()} ${briefPath} status=${result.status} (${(
      (Date.now() - started) / 1000
    ).toFixed(0)}s) =====\n${output}\n`,
    "utf8",
  );
  log(`pipeline exited status=${result.status} in ${((Date.now() - started) / 1000).toFixed(0)}s (log ${logFileForRun})`);
  if (result.status !== 0) {
    const tail = output.split(/\r?\n/).filter(Boolean).slice(-12).join("\n");
    throw new Error(`pipeline failed (${result.status}):\n${tail}`);
  }
  const matches = [...output.matchAll(/^Wrote (.+?\.pack\.json)\s*$/gm)];
  if (!matches.length) throw new Error("pipeline did not report a pack path");
  return matches[matches.length - 1][1].trim();
}

function validatePack(packPath) {
  const pack = JSON.parse(readFileSync(packPath, "utf8"));
  const failures = [];
  if (pack.publishable !== true) failures.push("publishable !== true");
  if (pack.gates?.pass !== true) failures.push(...(pack.gates?.failures ?? ["gates.pass !== true"]));
  if (!pack.coverImageUrl) failures.push("missing coverImageUrl");
  if (pack.authorUsername !== username) failures.push(`authorUsername=${pack.authorUsername} != ${username}`);
  if (!pack.slug || !pack.title || !pack.content) failures.push("missing slug/title/content");
  if (pack.uniqueness && pack.uniqueness.pass === false) failures.push("uniqueness gate failed");
  if (failures.length) throw new Error(`pack not publishable: ${failures.join("; ")}`);
  return pack;
}

// ------------------------------------------------------------------ D1
function wrangler(argv, attempts = 3) {
  let res = null;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    res = spawnSync(process.execPath, ["x", "wrangler", ...argv], {
      cwd: ROOT,
      encoding: "utf8",
      env: process.env,
      maxBuffer: 64 * 1024 * 1024,
    });
    if (res.status === 0) return res;
    if (attempt < attempts) {
      const waitMs = 4000 * attempt;
      log(`wrangler ${argv[0]} ${argv[1] ?? ""} failed (${res.status}: ${String(
        res.stderr || res.stdout || "",
      ).trim().slice(0, 200)}); retrying in ${waitMs / 1000}s`);
      Bun.sleepSync(waitMs);
    }
  }
  return res;
}
function parseD1Json(stdout) {
  const text = String(stdout ?? "");
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start < 0 || end < start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}
function d1Query(sql) {
  const res = wrangler(["d1", "execute", "blackstudy", "--remote", "--json", "--command", sql]);
  if (res.status !== 0) {
    throw new Error(`D1 query failed: ${(res.stderr || res.stdout || "").slice(0, 500)}`);
  }
  const parsed = parseD1Json(res.stdout);
  if (!parsed) throw new Error(`D1 query returned non-JSON: ${String(res.stdout).slice(0, 300)}`);
  return parsed[0]?.results ?? [];
}
function sqlStr(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}
function filledRowsForWindow(now, hourIST, lookbackHours, lookaheadMinutes) {
  const slots = candidateSlots(now, hourIST, lookbackHours, lookaheadMinutes);
  if (!slots.length) return [];
  const lo = new Date(Date.parse(slots[0].iso) - 30 * MINUTE_MS).toISOString();
  const hi = new Date(Date.parse(slots[slots.length - 1].iso) + 45 * MINUTE_MS).toISOString();
  return d1Query(
    `SELECT id, slug, status, scheduled_for, published_at FROM articles WHERE author_id = (SELECT id FROM users WHERE username = ${sqlStr(
      username,
    )}) AND ((scheduled_for IS NOT NULL AND scheduled_for >= ${sqlStr(lo)} AND scheduled_for <= ${sqlStr(
      hi,
    )}) OR (published_at IS NOT NULL AND published_at >= ${sqlStr(lo)} AND published_at <= ${sqlStr(
      hi,
    )})) ORDER BY COALESCE(scheduled_for, published_at) LIMIT 20`,
  );
}

function schedulePack(pack, packPath, slotIso, allowPast = false) {
  const existing = d1Query(`SELECT id, status FROM articles WHERE slug = ${sqlStr(pack.slug)} LIMIT 3`);
  if (existing.length) {
    throw new Error(`slug "${pack.slug}" already exists in production (${existing[0].status}); refusing to overwrite`);
  }
  const sqlPath = join(ROOT, ".cache", "publish", `${pack.slug}.sql`);
  const convertArgs = [
    join(ROOT, "scripts", "pack-to-sql.mjs"),
    packPath,
    "--status",
    "scheduled",
    "--at",
    slotIso,
    "--base-url",
    PROD_BASE,
    "--out",
    sqlPath,
  ];
  if (allowPast && Date.parse(slotIso) < Date.now() + 60_000) convertArgs.push("--allow-past");
  const convert = spawnSync(process.execPath, convertArgs, {
    cwd: ROOT,
    encoding: "utf8",
    env: process.env,
  });
  if (convert.status !== 0) {
    throw new Error(`pack-to-sql failed: ${(convert.stderr || convert.stdout || "").slice(0, 500)}`);
  }
  log(`sql written ${sqlPath}`);
  const apply = wrangler(["d1", "execute", "blackstudy", "--remote", "--file", sqlPath]);
  if (apply.status !== 0) {
    throw new Error(`remote D1 execute failed: ${(apply.stderr || apply.stdout || "").slice(0, 700)}`);
  }
  const rows = d1Query(
    `SELECT id, slug, status, scheduled_for, published_at, cover_image_url FROM articles WHERE slug = ${sqlStr(
      pack.slug,
    )} LIMIT 1`,
  );
  if (!rows.length) throw new Error("inserted row not found on remote D1");
  const row = rows[0];
  if (row.status !== "scheduled" || Date.parse(row.scheduled_for) !== Date.parse(slotIso)) {
    throw new Error(`unexpected row after insert: ${JSON.stringify(row)}`);
  }
  log(`scheduled ${row.slug} id=${row.id} for ${slotIso} (status=${row.status}; due cron flips it to published)`);
  return row;
}

// ------------------------------------------------------------------ main
async function main() {
  const now = new Date();
  const state = loadState();
  let rows = [];
  try {
    rows = filledRowsForWindow(now, author.slotHourIST, catchupHours, pregenMinutes);
  } catch (error) {
    initLog("slot-read-failed");
    log(`FAILED: could not read production slot state: ${String(error?.message ?? error).slice(0, 500)}`);
    return 1;
  }
  const coveredSlots = Array.isArray(state[username]?.coveredSlots)
    ? state[username].coveredSlots
    : [];
  const target = findTargetSlot({
    now,
    hourIST: author.slotHourIST,
    rows,
    coveredSlots,
    catchupHours,
    pregenMinutes,
    force,
  });
  initLog(target?.iso ?? "skip");
  if (!target) {
    log(
      `author=${username} now=${now.toISOString()} — no empty slot in [-${catchupHours}h, +${pregenMinutes}m]; nothing to do.`,
    );
    return 0;
  }
  // A pre-generated row keeps the slot time as scheduled_for. A catch-up row
  // (or a run that overran its slot) is inserted ~3 minutes ahead so the
  // deployed Cloudflare cron flips it to published on its next 5-min tick with
  // the normal IndexNow / notifications / revalidation side effects; its
  // nominal slot is recorded in D1 state `coveredSlots` so the same missed slot
  // is never caught up twice.
  log(
    `author=${username} now=${now.toISOString()} nominal-slot=${target.iso} (IST date ${target.dateIST}) mode=${
      target.mode
    }${target.forced ? " forced" : ""} provider-chain=${PROVIDER_CHAIN.join(">")}`,
  );
  log(`production target: ${PROD_BASE} article insertion only; no Worker/Pages deploy`);

  let lastError = null;
  for (let round = 1; round <= attempts; round += 1) {
    const provider = PROVIDER_CHAIN[(round - 1) % PROVIDER_CHAIN.length];
    const seed = pickSeed(state);
    try {
      log(`--- attempt ${round}/${attempts} provider=${provider} seed=${seed.id} ---`);
      const { brief, briefPath } = await buildBrief(seed, target);
      if (dryBrief) {
        log(`dry-brief complete: ${briefPath} (state not advanced)`);
        return 0;
      }
      const packPath = runPipeline(briefPath, provider);
      const pack = validatePack(packPath);
      log(
        `pack ok: ${pack.title} | ${pack.gates?.wordCount} words | ${pack.gates?.images} images | ${pack.gates?.citations} citations | cover=${pack.coverImageUrl} | colour=${pack.coverColor ?? "auto"} | publishable=${pack.publishable}`,
      );
      // Keep the slot time only when the row is still comfortably in the
      // future; a catch-up or an overrun goes live ~3 minutes from now.
      const keepSlotTime = target.mode === "scheduled" && Date.parse(target.iso) > Date.now() + 90_000;
      const publishAt = keepSlotTime ? target.iso : new Date(Date.now() + 3 * MINUTE_MS).toISOString();
      const row = schedulePack(pack, packPath, publishAt, false);
      const entry = (state[username] ??= { cursor: 0, used: [], lastSlot: null });
      entry.lastSlot = target.iso;
      entry.coveredSlots = [
        ...new Set([...(Array.isArray(entry.coveredSlots) ? entry.coveredSlots : []), target.iso]),
      ].slice(-20);
      entry.lastSuccess = {
        at: new Date().toISOString(),
        slot: target.iso,
        publishAt,
        mode: target.mode,
        provider,
        seed: seed.id,
        brief: briefPath,
        pack: packPath,
        slug: pack.slug,
        id: row.id,
        title: pack.title,
        coverImageUrl: pack.coverImageUrl,
        coverColor: pack.coverColor ?? null,
      };
      saveState(state);
      log(
        `DONE slug=${pack.slug} nominal-slot=${target.iso} publish-at=${publishAt} mode=${target.mode} provider=${provider} (Cloudflare cron flips due scheduled rows every 5 min)`,
      );
      return 0;
    } catch (error) {
      lastError = error;
      log(`attempt ${round} failed: ${String(error?.stack ?? error?.message ?? error).slice(0, 1200)}`);
      if (round < attempts) await sleep(5000);
    }
  }
  log(`FAILED after ${attempts} attempt(s): ${String(lastError?.message ?? lastError)}`);
  return 1;
}

const code = await main();
process.exit(code);
