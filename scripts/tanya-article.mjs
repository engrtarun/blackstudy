#!/usr/bin/env bun
// Tanya article pipeline: fetch -> verify -> research -> outline -> draft -> SEO -> QA -> revise -> QA.
// Usage:
//   bun --env-file=.dev.vars scripts/tanya-article.mjs --brief scripts/tanya-briefs/25-minute-chapter-pass.json
//   ... --provider groq --author EngrTarunDilwal   use Groq gpt-oss instead of Gemini
//   ... --skip-revision     skip the rewrite pass
//   ... --research-only     stop after the verified claim table
//   ... --refresh           re-fetch sources instead of using .cache/research/<id>/
//
// The key is read from GEMINI_API_KEY (gemini provider) or GROQ_API_KEY (groq
// provider). Cover vision uses GEMINI_API_KEY when present and otherwise falls
// back to the deterministic /api/og card. No key is written to any output file.
//
// Design rules baked in:
// 1. The model never fetches. We fetch, we cache, we hand it text.
// 2. Every quote must be a substring of the cached text, or the claim is dropped.
// 3. Only claims whose source is in the brief can reach the draft.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import {
  buildOgCover,
  ogCoverAccent,
  pickCover,
  searchCoverCandidates,
} from "../src/lib/cover-picker.ts";
import { accentForSeed } from "../src/lib/cover-accent.ts";
import { coverColorFromUrl } from "./cover-color.mjs";

const args = process.argv.slice(2);
function arg(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : fallback;
}

const provider = arg("--provider", process.env.ARTICLE_PROVIDER || "gemini");
if (!["gemini", "groq"].includes(provider)) {
  console.error(`Unknown provider "${provider}". Use gemini or groq.`);
  process.exit(1);
}

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const GROQ_BASE = "https://api.groq.com/openai/v1";
const GEMINI_KEY = process.env.GEMINI_API_KEY;
const GROQ_KEY = process.env.GROQ_API_KEY;
const KEY = provider === "groq" ? GROQ_KEY : GEMINI_KEY;
if (!KEY) {
  console.error(
    `${provider === "groq" ? "GROQ_API_KEY" : "GEMINI_API_KEY"} missing. Run with --env-file=.dev.vars`,
  );
  process.exit(1);
}

const briefPath = arg("--brief");
if (!briefPath) {
  console.error("Pass --brief <path-to-json>");
  process.exit(1);
}
const brief = JSON.parse(readFileSync(briefPath, "utf8"));
const authorUsername = arg("--author", brief.authorUsername ?? "tanyagupta");
const voice = brief.voice ?? {};
const voiceName = voice.name ?? "Tanya Gupta";
const voiceBio =
  voice.bio ?? "an M.Tech student in Delhi who writes the daily study guide for BlackStudy. You explain research in plain English.";
const voiceTone = voice.tone ?? "warm, specific, dry humour, never condescending";
const voiceRules = (
  voice.rules ?? [
    "short paragraphs, 2-3 lines",
    "active voice and present tense",
    "concrete numbers and named sources",
    "one dry, self-deprecating line per ~300 words",
    "no fabricated first-person events or credentials",
    "no AI-slop phrases",
  ]
).join("; ");
const outDir = resolve(arg("--out", "docs/examples"));
const cacheRoot = resolve(arg("--cache", ".cache/research"), brief.id);
const skipRevision = args.includes("--skip-revision");
const researchOnly = args.includes("--research-only");
const refresh = args.includes("--refresh");
const coverQuery = arg("--cover-query", null);
const briefImageMarkers = (brief.images ?? []).map((image) => `[[IMAGE:${image.marker}]]`).join(", ");

const MODELS =
  provider === "groq"
    ? {
        fast: arg("--fast-model", "openai/gpt-oss-20b"),
        strong: arg("--strong-model", "openai/gpt-oss-120b"),
      }
    : {
        fast: arg("--fast-model", "gemini-3.5-flash-lite"),
        strong: arg("--strong-model", "gemini-3.5-flash"),
      };
// Availability changes hour to hour. A 503 on the first model should not kill the
// run, and an explicit --strong-model override should be honoured exactly.
const MODEL_CHAINS =
  provider === "groq"
    ? {
        // Separate Groq model buckets have separate per-minute limits, so a
        // fallback only runs when the preferred model is actually exhausted.
        fast: [...new Set([MODELS.fast, "openai/gpt-oss-120b"])],
        strong: [...new Set([MODELS.strong, "openai/gpt-oss-20b"])],
      }
    : {
        fast:
          MODELS.fast === "gemini-3.5-flash-lite"
            ? ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
            : [MODELS.fast, "gemini-3.5-flash-lite"],
        strong:
          MODELS.strong === "gemini-3.5-flash"
            ? ["gemini-3.5-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"]
            : [MODELS.strong, "gemini-3.5-flash-lite"],
      };
const FALLBACK = provider === "groq" ? "openai/gpt-oss-20b" : "gemini-3.5-flash-lite";
const log = [];
const today = new Date().toISOString().slice(0, 10);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const briefHash = createHash("sha256").update(JSON.stringify(brief)).digest("hex").slice(0, 16);
// Research does not depend on voice, disclosure, or editorial design. Hashing the
// whole brief threw away good claims every time a wording tweak landed.
const researchHash = createHash("sha256")
  .update(JSON.stringify({ id: brief.id, sources: brief.sources, images: brief.images ?? [] }))
  .digest("hex")
  .slice(0, 16);

function saveCheckpoint(name, data) {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, `${brief.id}.${name}.json`), JSON.stringify({ briefHash, data }, null, 2), "utf8");
}

function loadCheckpoint(name) {
  const file = join(outDir, `${brief.id}.${name}.json`);
  if (refresh || !existsSync(file)) return null;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    if (parsed.briefHash !== briefHash) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 BlackStudyBot/1.0";

// ------------------------------------------------------------------ model calls
function estimateTokens(text) {
  // Close to BPE on mixed English/JSON (~4 chars/token), with a small margin so
  // the 8k TPM request stays legal while leaving room for the full JSON answer.
  return Math.ceil(String(text ?? "").length / 3.9) + 8;
}

function parseDurationSeconds(value) {
  if (value === null || value === undefined || value === "") return NaN;
  const cleaned = String(value).trim().toLowerCase();
  if (/^\d+(?:\.\d+)?$/.test(cleaned)) return Number(cleaned);
  let total = 0;
  let matched = false;
  for (const match of cleaned.matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h)/g)) {
    matched = true;
    const amount = Number(match[1]);
    total +=
      match[2] === "ms" ? amount / 1000 : match[2] === "s" ? amount : match[2] === "m" ? amount * 60 : amount * 3600;
  }
  return matched ? total : NaN;
}

// Groq strict structured outputs need every object closed to additional keys and
// every property listed as required. The pipeline schemas are already complete;
// this only formalises them for Groq without touching the Gemini request shape.
function toGroqSchema(node) {
  if (Array.isArray(node)) return node.map(toGroqSchema);
  if (!node || typeof node !== "object") return node;
  const out = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === "additionalProperties") continue;
    if (key === "properties") {
      const properties = {};
      for (const [name, child] of Object.entries(value)) properties[name] = toGroqSchema(child);
      out.properties = properties;
    } else if (key === "items") {
      out.items = toGroqSchema(value);
    } else {
      out[key] = value;
    }
  }
  if (out.type === "object" || out.properties) {
    out.additionalProperties = false;
    if (out.properties) out.required = Object.keys(out.properties);
  }
  return out;
}

function groqStageCap(label) {
  if (label.startsWith("claims:")) return 1800;
  if (label === "outline") return 2400;
  if (label === "draft") return 3800;
  if (label === "seo") return 2200;
  if (label.startsWith("citation-audit")) return 3400;
  if (label === "qa-final") return 3200;
  if (label === "qa") return 3800;
  if (label === "revise" || label === "revise-citations" || label === "revise-expand") return 4800;
  return 2400;
}

const groqUsageWindow = new Map();

function recordGroqUsage(model, tokens) {
  const now = Date.now();
  const recent = (groqUsageWindow.get(model) ?? []).filter((entry) => now - entry.at < 61_000);
  recent.push({ at: now, tokens: Math.max(1, Number(tokens) || 1) });
  groqUsageWindow.set(model, recent);
}

async function waitForGroqBudget(model, estimatedTokens, label) {
  const limit = 7900;
  const windowMs = 61_000;
  for (;;) {
    const now = Date.now();
    const recent = (groqUsageWindow.get(model) ?? []).filter((entry) => now - entry.at < windowMs);
    groqUsageWindow.set(model, recent);
    const used = recent.reduce((sum, entry) => sum + entry.tokens, 0);
    if (used + estimatedTokens <= limit) return;
    const oldest = recent.reduce((min, entry) => Math.min(min, entry.at), now);
    const wait = Math.min(windowMs, Math.max(750, oldest + windowMs - now + 250));
    console.log(`  groq ${label}: pacing ${Math.round(wait / 1000)}s (window ${used}/${limit}, next ~${estimatedTokens})`);
    await sleep(wait);
  }
}

async function callJson({
  label,
  model,
  system,
  user,
  schema,
  imageParts = [],
  temperature = 0.3,
  maxOutputTokens = 4000,
  thinking,
  timeoutMs = 300_000,
}) {
  if (provider === "groq") {
    return callGroqJson({ label, model, system, user, schema, imageParts, temperature, maxOutputTokens, thinking, timeoutMs });
  }
  const body = {
    systemInstruction: system ? { parts: [{ text: system }] } : undefined,
    contents: [{ role: "user", parts: [{ text: user }, ...imageParts] }],
    generationConfig: {
      temperature,
      maxOutputTokens,
      responseMimeType: "application/json",
      responseSchema: schema,
    },
  };
  if (thinking) body.generationConfig.thinkingConfig = { thinkingLevel: thinking };

  const models =
    model === MODELS.strong
      ? MODEL_CHAINS.strong
      : model === MODELS.fast
        ? MODEL_CHAINS.fast
        : [...new Set([model, FALLBACK])];
  let lastError;

  for (const currentModel of models) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const started = Date.now();
      const controller = new AbortController();
      let hardTimer;
      try {
        const hardTimeout = new Promise((_, reject) => {
          hardTimer = setTimeout(() => {
            controller.abort();
            reject(new Error(`${label}: hard timeout after ${Math.round(timeoutMs / 1000)}s`));
          }, timeoutMs);
        });
        const request = (async () => {
          const response = await fetch(`${GEMINI_BASE}/models/${currentModel}:generateContent`, {
            method: "POST",
            headers: { "x-goog-api-key": GEMINI_KEY, "content-type": "application/json" },
            body: JSON.stringify(body),
            signal: controller.signal,
          });
          const text = await response.text();
          return { response, text };
        })();
        const { response, text } = await Promise.race([request, hardTimeout]);
        const ms = Date.now() - started;

        if (response.ok) {
          const json = JSON.parse(text);
          const candidate = json.candidates?.[0];
          const raw = (candidate?.content?.parts ?? [])
            .filter((part) => part.thought !== true)
            .map((part) => part.text)
            .filter(Boolean)
            .join("");
          const usage = json.usageMetadata ?? {};
          log.push({
            label,
            model: currentModel,
            ms,
            finishReason: candidate?.finishReason,
            promptTokens: usage.promptTokenCount,
            outputTokens: usage.candidatesTokenCount,
            thoughtTokens: usage.thoughtsTokenCount,
            totalTokens: usage.totalTokenCount,
          });
          if (candidate?.finishReason === "MAX_TOKENS") {
            const error = new Error(`${label}: output truncated (MAX_TOKENS) on ${currentModel}. Raise maxOutputTokens.`);
            // A truncating model should hand over to the next one; only the last
            // model in the chain makes this fatal.
            error.fatal = currentModel === models[models.length - 1];
            error.nextModel = true;
            throw error;
          }
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch {
            throw new Error(`${label}: model returned non-JSON (${raw.slice(0, 200)})`);
          }
          console.log(`  ok ${label.padEnd(18)} ${currentModel} ${(ms / 1000).toFixed(1)}s tokens=${usage.totalTokenCount ?? "?"}`);
          return parsed;
        }

        lastError = new Error(`${label} ${currentModel} -> ${response.status}: ${text.slice(0, 300)}`);
        if (response.status !== 429 && response.status < 500) break;

        const retryAfter = Number(response.headers.get("retry-after"));
        const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 5000 * 2 ** attempt;
        console.warn(`  ${label}: ${response.status}, waiting ${Math.round(wait)}ms`);
        await sleep(wait);
      } catch (error) {
        lastError = error;
        if (error?.fatal) throw error;
        console.warn(`  ${label}: ${String(error?.message ?? error).slice(0, 160)}`);
        if (error?.nextModel) break;
        await sleep(3000 * (attempt + 1));
      } finally {
        clearTimeout(hardTimer);
      }
    }
  }
  throw lastError ?? new Error(`${label}: failed`);
}

async function callGroqJson({
  label,
  model,
  system,
  user,
  schema,
  imageParts = [],
  temperature = 0.3,
  maxOutputTokens = 4000,
  thinking,
  timeoutMs = 300_000,
}) {
  if (imageParts.length) throw new Error(`${label}: Groq text calls cannot send inline image parts`);
  const strictSchema = toGroqSchema(schema);
  const schemaText = JSON.stringify(strictSchema);
  const estPrompt = estimateTokens(system ?? "") + estimateTokens(user ?? "") + estimateTokens(schemaText);
  const maxForTpm = 7900 - estPrompt;
  if (maxForTpm < 350) {
    throw new Error(
      `${label}: prompt + schema is ~${estPrompt} tokens; Groq's 8000 TPM free tier leaves no room for output. Shrink the prompt.`,
    );
  }
  let requestedMax = Math.max(350, Math.min(maxOutputTokens, groqStageCap(label), maxForTpm));
  // Low reasoning keeps the JSON answer inside the 8k TPM window; raising effort
  // spent the completion budget on hidden reasoning and truncated the QA schema.
  const effort = "low";
  const schemaName = (label.replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "result").slice(0, 48);
  const models =
    model === MODELS.strong
      ? MODEL_CHAINS.strong
      : model === MODELS.fast
        ? MODEL_CHAINS.fast
        : [...new Set([model, FALLBACK])];
  let lastError;

  for (let modelIndex = 0; modelIndex < models.length; modelIndex += 1) {
    const currentModel = models[modelIndex];
    const isLastModel = modelIndex === models.length - 1;
    const maxAttempts = 5;
    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const started = Date.now();
      const controller = new AbortController();
      let hardTimer;
      try {
        await waitForGroqBudget(currentModel, estPrompt + requestedMax, label);
        const hardTimeout = new Promise((_, reject) => {
          hardTimer = setTimeout(() => {
            controller.abort();
            reject(new Error(`${label}: hard timeout after ${Math.round(timeoutMs / 1000)}s`));
          }, timeoutMs);
        });
        const request = (async () => {
          const response = await fetch(`${GROQ_BASE}/chat/completions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${GROQ_KEY}`, "content-type": "application/json" },
            body: JSON.stringify({
              model: currentModel,
              messages: [...(system ? [{ role: "system", content: system }] : []), { role: "user", content: user }],
              response_format: {
                type: "json_schema",
                json_schema: { name: schemaName, strict: true, schema: strictSchema },
              },
              max_completion_tokens: requestedMax,
              temperature,
              reasoning_effort: effort,
            }),
            signal: controller.signal,
          });
          const text = await response.text();
          return { response, text };
        })();
        const { response, text } = await Promise.race([request, hardTimeout]);
        const ms = Date.now() - started;

        if (response.ok) {
          const json = JSON.parse(text);
          const choice = json.choices?.[0];
          const raw = choice?.message?.content ?? "";
          const usage = json.usage ?? {};
          const totalTokens =
            usage.total_tokens ??
            (Number(usage.prompt_tokens ?? 0) + Number(usage.completion_tokens ?? 0)) ??
            estPrompt + requestedMax;
          recordGroqUsage(currentModel, totalTokens || estPrompt);
          log.push({
            label,
            model: currentModel,
            ms,
            finishReason: choice?.finish_reason,
            promptTokens: usage.prompt_tokens,
            outputTokens: usage.completion_tokens,
            reasoningTokens: usage.completion_tokens_details?.reasoning_tokens,
            totalTokens: usage.total_tokens,
          });
          if (choice?.finish_reason === "length") {
            const error = new Error(`${label}: output truncated (length) on ${currentModel}.`);
            const room = 7900 - estPrompt;
            if (requestedMax < room && attempt < 2) {
              requestedMax = Math.min(room, requestedMax + 500);
              console.warn(`  ${label}: hit max_completion_tokens; retrying with ${requestedMax}`);
              continue;
            }
            if (isLastModel) {
              error.fatal = true;
              throw error;
            }
            error.nextModel = true;
            throw error;
          }
          let parsed;
          try {
            parsed = JSON.parse(raw);
          } catch {
            const error = new Error(`${label}: model returned non-JSON (${raw.slice(0, 200)})`);
            if (isLastModel) error.fatal = true;
            else error.nextModel = true;
            throw error;
          }
          console.log(
            `  ok ${label.padEnd(18)} ${currentModel} ${(ms / 1000).toFixed(1)}s tokens=${usage.total_tokens ?? "?"}${
              usage.completion_tokens_details?.reasoning_tokens
                ? ` (reasoning ${usage.completion_tokens_details.reasoning_tokens})`
                : ""
            }`,
          );
          return parsed;
        }

        lastError = new Error(`${label} ${currentModel} -> ${response.status}: ${text.slice(0, 400)}`);
        if (response.status === 401 || response.status === 403) {
          lastError.fatal = true;
          throw lastError;
        }
        if (response.status === 404 && !isLastModel) {
          lastError.nextModel = true;
          throw lastError;
        }
        if (response.status !== 429 && response.status < 500) {
          // Constrained decoding on Groq can still emit a malformed item (for
          // example an imagePlan entry missing fields) and Groq returns 400
          // json_validate_failed. That is a sample failure, not a bad request:
          // retry a couple of times, then fall back to the other model.
          const schemaMiss = /json_validate_failed|does not match the expected schema/i.test(text);
          if (schemaMiss && attempt < 3) {
            // Groq still bills these rejected generations against TPM even
            // though there is no usage block on the error, so count the
            // requested ceiling and let the pacer wait before retrying.
            recordGroqUsage(currentModel, estPrompt + requestedMax);
            const wait = 1500 * (attempt + 1);
            console.warn(`  ${label}: schema validation miss on ${currentModel}, retrying in ${wait}ms`);
            await sleep(wait);
            continue;
          }
          if (schemaMiss && !isLastModel) {
            lastError.nextModel = true;
            throw lastError;
          }
          lastError.fatal = true;
          throw lastError;
        }

        if (response.status === 429) {
          const retryAfter = parseDurationSeconds(response.headers.get("retry-after"));
          const resetTokens = parseDurationSeconds(response.headers.get("x-ratelimit-reset-tokens"));
          const resetRequests = parseDurationSeconds(response.headers.get("x-ratelimit-reset-requests"));
          const bodyWait = Number(text.match(/try again in\s+([\d.]+)\s*s/i)?.[1]);
          const headerReset = Math.max(
            Number.isFinite(retryAfter) ? retryAfter : 0,
            Number.isFinite(resetTokens) ? resetTokens : 0,
            Number.isFinite(resetRequests) ? resetRequests : 0,
          );
          // The error body ("try again in 27.1s") is about this request's
          // actual window; x-ratelimit-reset-tokens can advertise a much
          // longer bucket refill and must not override it.
          const explicitWait = Math.max(
            Number.isFinite(bodyWait) ? bodyWait : 0,
            Number.isFinite(retryAfter) ? retryAfter : 0,
          );
          const seconds = Math.max(explicitWait || headerReset, 2 + attempt * 2);
          const wait = Math.ceil((seconds + 0.75) * 1000);
          // A long reset means this model's minute/day bucket is dry. Switch
          // to the other Groq model instead of stalling the whole run.
          if (seconds > 90) {
            if (!isLastModel) {
              lastError.nextModel = true;
              throw lastError;
            }
            lastError.fatal = true;
            throw lastError;
          }
          if (attempt === maxAttempts - 1) {
            lastError.nextModel = !isLastModel;
            throw lastError;
          }
          console.warn(`  ${label}: 429 on ${currentModel}, waiting ${(wait / 1000).toFixed(1)}s (attempt ${attempt + 1}/${maxAttempts})`);
          await sleep(wait);
          continue;
        }

        // 5xx: back off and retry; surface it only after the chain is exhausted.
        if (attempt === maxAttempts - 1) {
          lastError.nextModel = !isLastModel;
          throw lastError;
        }
        const wait = 2000 * 2 ** attempt;
        console.warn(`  ${label}: ${response.status} on ${currentModel}, waiting ${wait}ms`);
        await sleep(wait);
      } catch (error) {
        lastError = error;
        if (error?.fatal) throw error;
        console.warn(`  ${label}: ${String(error?.message ?? error).slice(0, 200)}`);
        if (error?.nextModel) break;
        if (attempt >= maxAttempts - 1) break;
        await sleep(2000 * (attempt + 1));
      } finally {
        clearTimeout(hardTimer);
      }
    }
  }
  throw lastError ?? new Error(`${label}: failed`);
}

// ------------------------------------------------------------------ fetch
const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–",
  hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", times: "×", copy: "©",
};

function decodeEntities(value) {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code[0] === "#") {
      const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(point) ? String.fromCodePoint(point) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });
}

function htmlToText(html) {
  let body = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<(nav|header|footer|aside)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
  body = decodeEntities(body.replace(/<[^>]+>/g, " "));
  return body.replace(/\s+/g, " ").trim();
}

function wikipediaSlice(text) {
  const start = text.indexOf("From Wikipedia, the free encyclopedia");
  return start > 0 ? text.slice(start) : text;
}

async function fetchPage(url) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml", "accept-language": "en-IN,en;q=0.9" },
        redirect: "follow",
        signal: AbortSignal.timeout(30_000),
      });
      const contentType = response.headers.get("content-type") ?? "";
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      if (!contentType.includes("html")) throw new Error(`unsupported content-type ${contentType}`);
      const html = await response.text();
      const text = htmlToText(html);
      return url.includes("wikipedia.org") ? wikipediaSlice(text) : text;
    } catch (error) {
      lastError = error;
      const status = Number(String(error?.message ?? "").replace(/\D/g, ""));
      const retryable = !status || status === 429 || status >= 500;
      if (!retryable || attempt === 3) break;
      const wait = 2000 * 2 ** attempt;
      console.warn(`  retry ${url} in ${wait}ms (${String(error?.message ?? error).slice(0, 60)})`);
      await sleep(wait);
    }
  }
  throw lastError;
}

async function fetchOpenAlex(doi) {
  const response = await fetch(`https://api.openalex.org/works/https://doi.org/${doi}`, {
    headers: { accept: "application/json", "user-agent": UA },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`OpenAlex HTTP ${response.status}`);
  const work = await response.json();
  const index = work.abstract_inverted_index;
  if (!index) throw new Error("OpenAlex has no abstract for this DOI");
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    for (const position of positions) words[position] = word;
  }
  return {
    title: work.title,
    text: `${work.title}. ${work.publication_year ?? ""}. Abstract: ${words.join(" ")}`,
    meta: {
      year: work.publication_year,
      venue: work.primary_location?.source?.display_name ?? "",
      authors: (work.authorships ?? []).slice(0, 4).map((a) => a.author.display_name).join(", "),
      citedBy: work.cited_by_count,
      openAccess: work.open_access?.is_oa ?? false,
    },
  };
}

async function loadSource(source, index) {
  const cacheFile = join(cacheRoot, `${String(index).padStart(2, "0")}-${source.id ?? index}.txt`);
  if (!refresh && existsSync(cacheFile)) {
    const text = readFileSync(cacheFile, "utf8");
    if (text.trim().length > 200) {
      console.log(`  cache ${source.url} (${text.length} chars)`);
      return { text, cacheFile, fetched: false };
    }
  }

  let result;
  try {
    if (source.type === "paper") {
      if (!source.doi) throw new Error("paper source needs a doi");
      const work = await fetchOpenAlex(source.doi);
      result = { text: work.text, meta: work.meta };
    } else {
      result = { text: await fetchPage(source.url) };
    }
  } catch (error) {
    console.warn(`  fail  ${source.url}: ${String(error?.message ?? error).slice(0, 120)}`);
    return { text: "", cacheFile, fetched: true, error: String(error?.message ?? error) };
  }

  if (result.text.length < 200) {
    console.warn(`  thin  ${source.url}: only ${result.text.length} chars`);
  }
  mkdirSync(cacheRoot, { recursive: true });
  writeFileSync(cacheFile, result.text, "utf8");
  console.log(`  fetch ${source.url} (${result.text.length} chars)`);
  return { text: result.text, meta: result.meta, cacheFile, fetched: true };
}

// ------------------------------------------------------------------ verify
function normalise(value) {
  return value
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[^a-z0-9']+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function quoteIsInText(quote, text) {
  const needle = normalise(quote);
  if (needle.length < 24) return false;
  const haystack = normalise(text);
  if (haystack.includes(needle)) return true;
  // Models sometimes join two sentences with an ellipsis; verify each side.
  const parts = needle
    .split(/\s*(?:\.\.\.|…)\s*/)
    .map((p) => p.trim())
    .filter((p) => p.length >= 24);
  return parts.length > 1 && parts.every((part) => haystack.includes(part));
}

function truncate(text, max) {
  return text.length <= max ? text : `${text.slice(0, max)}`;
}

// ------------------------------------------------------------------ images
// Commons search and the Gemini vision gate live in src/lib/cover-picker.ts so
// the Worker route and this script cannot drift apart.

async function resolveImage(image) {
  if (image.url) return { ...image, resolved: true };
  const tries = [image.query, image.queryAlt].filter(Boolean);
  for (const query of tries) {
    const found = await searchCoverCandidates(query);
    if (found.length) {
      const pick = found[0];
      console.log(`  image ${image.marker}: ${pick.title} (${pick.licence}, ${pick.provider})`);
      return {
        ...image,
        url: pick.url,
        credit: `${pick.licence}, via ${pick.provider}`,
        alt: image.alt ?? pick.title.replace(/^File:/, "").replace(/\.[a-z]+$/i, ""),
        resolved: true,
      };
    }
    await sleep(350);
  }
  console.warn(`  image ${image.marker}: no acceptable free image result`);
  return { ...image, resolved: false };
}

/**
 * A cover is mandatory. The picker searches Commons, shows each candidate to
 * Gemini vision, and falls back to the deterministic /api/og card. It lives in
 * src/lib/cover-picker.ts so this script and /api/internal/cover share one
 * implementation and one threshold.
 */
async function resolveCover() {
  const spec = brief.cover ?? (coverQuery
    ? { query: coverQuery, queryAlt: "" }
    : {
        query: brief.topic,
        queryAlt: brief.images?.[0]?.query ?? "",
      });
  const cached = coverQuery ? null : loadCheckpoint("cover");
  if (cached) {
    console.log(`  cover: cache ${cached.source}`);
    return cached;
  }

  const queries = [
    ...new Set(
      [
        spec.query,
        spec.queryAlt,
        ...(brief.images ?? []).map((image) => image.query),
        ...(brief.images ?? []).map((image) => image.queryAlt),
      ]
        .map((value) => String(value ?? "").trim())
        .filter(Boolean),
    ),
  ];
  const result = await pickCover({
    queries,
    context: {
      topic: brief.topic,
      promise: brief.promise,
      audience: brief.audience,
      eyebrow: brief.voice?.eyebrow ?? (authorUsername === "EngrTarunDilwal" ? "ENGR TARUN" : "TANYA STUDIES"),
    },
    apiKey: GEMINI_KEY ?? "",
    model: provider === "groq" ? "gemini-3.5-flash-lite" : MODELS.fast,
    onScored: (candidate, verdict) => {
      const tokens = verdict.totalTokens ? ` tokens=${verdict.totalTokens}` : "";
      console.log(
        `  cover candidate ${candidate.title}: ${verdict.score}/10 ${
          verdict.relevant ? "keep" : "drop"
        }${tokens}`,
      );
    },
    onSearchError: (query, error) => {
      console.warn(`  cover search failed "${query}": ${String(error?.message ?? error).slice(0, 120)}`);
    },
  });
  if (result.source === "og") console.log("  cover: no candidate cleared 6/10, using /api/og");
  saveCheckpoint("cover", result);
  return result;
}

// ------------------------------------------------------------------ citations
/** `[12]` and `[3, 9]` are provenance, not reading copy. */
function citationNumbers(markdown) {
  const numbers = new Set();
  for (const match of markdown.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)) {
    for (const part of match[1].split(",")) {
      const n = Number(part.trim());
      if (Number.isInteger(n) && n > 0) numbers.add(n);
    }
  }
  return numbers;
}

function stripCitationMarkers(markdown) {
  return markdown
    .replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +\n/g, "\n")
    .trim();
}

function sourceLabel(url, kind) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname === "doi.org") {
      return `DOI ${parsed.pathname.replace(/^\//, "")}`.slice(0, 100);
    }
    const host = parsed.hostname.replace(/^www\./, "");
    const last = decodeURIComponent(parsed.pathname.split("/").filter(Boolean).pop() ?? "")
      .replace(/\.(html?|php|pdf)$/i, "")
      .replace(/[-_]+/g, " ")
      .trim();
    // A URL like /blog/2016/6/23-1 yields "23 1", which is noise in a source list.
    // When the final segment is only digits, cite the host alone.
    const useful = last && !/^[\d\s.]+$/.test(last);
    return `${host}${useful ? ` — ${last}` : ""}`.slice(0, 100);
  } catch {
    return String(kind ?? "source").slice(0, 100);
  }
}

/**
 * A plain reference list, grouped by URL in first-citation order. No numeric
 * brackets in the prose, but every factual sentence still has a public trail.
 */
function buildSourcesSection(markdown, claimList) {
  const groups = new Map();
  for (const n of [...citationNumbers(markdown)].sort((a, b) => a - b)) {
    const claim = claimList[n - 1];
    if (!claim?.url) continue;
    const existing = groups.get(claim.url);
    if (existing) existing.claims.push(claim.claim);
    else groups.set(claim.url, { url: claim.url, kind: claim.sourceKind, claims: [claim.claim] });
  }
  if (groups.size === 0) return "";
  const lines = [...groups.values()].map(
    (group) => `- [${sourceLabel(group.url, group.kind)}](${group.url})`,
  );
  return `## Sources\n\n${lines.join("\n")}`;
}

// ------------------------------------------------------------------ uniqueness
function wordShingles(markdown, size = 5) {
  const words = markdown
    .toLowerCase()
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/[^a-z0-9']+/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const set = new Set();
  for (let i = 0; i + size <= words.length; i += 1) {
    set.add(words.slice(i, i + size).join(" "));
  }
  return set;
}

function jaccard(a, b) {
  if (a.size === 0 || b.size === 0) return 0;
  let overlap = 0;
  for (const item of a) if (b.has(item)) overlap += 1;
  return overlap / (a.size + b.size - overlap);
}

/**
 * Compare the new body against earlier bodies in the same output directory.
 * Five-word shingles catch copied sentence runs without punishing a shared
 * quotation or a common transition. Editorial rule: Jaccard <= 0.18.
 */
function uniquenessCheck(markdown, excludeSlug = "") {
  const current = wordShingles(stripCitationMarkers(markdown));
  let worst = 0;
  let closest = null;
  for (const file of readdirSync(outDir)) {
    if (!file.endsWith(".body.md")) continue;
    if (file.includes(brief.id) || (excludeSlug && file.includes(excludeSlug))) continue;
    const previous = wordShingles(stripCitationMarkers(readFileSync(join(outDir, file), "utf8")));
    const similarity = jaccard(current, previous);
    if (similarity > worst) {
      worst = similarity;
      closest = file;
    }
  }
  return {
    maxJaccard: Number(worst.toFixed(3)),
    closest,
    threshold: 0.18,
    pass: worst <= 0.18,
  };
}

// ------------------------------------------------------------------ stage 1
// `--cover-only` exists so an editor can test a cover query without paying for
// the research and writing stages. It uses the same vision gate as a full run.
if (args.includes("--cover-only")) {
  const coverOnly = await resolveCover();
  console.log(JSON.stringify(coverOnly, null, 2));
  process.exit(0);
}

console.log(`\n[1/8] fetch + verify: ${brief.topic}`);
mkdirSync(cacheRoot, { recursive: true });

const sources = [];
for (const [index, source] of brief.sources.entries()) {
  const loaded = await loadSource(source, index);
  sources.push({ ...source, ...loaded });
  await sleep(1200);
}

const usable = sources.filter((s) => s.text.length > 400);
console.log(`  usable sources: ${usable.length}/${sources.length}`);
if (usable.length < 3) {
  throw new Error("Fewer than 3 usable sources. Fix the source list before spending model calls.");
}

// ------------------------------------------------------------------ stage 2
console.log("\n[2/8] claim extraction (one call per source)");
const claimSchema = {
  type: "object",
  properties: {
    claims: {
      type: "array",
      items: {
        type: "object",
        properties: {
          claim: { type: "string" },
          quote: { type: "string" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
        },
        required: ["claim", "quote", "confidence"],
      },
    },
    numbers: {
      type: "array",
      items: {
        type: "object",
        properties: { value: { type: "string" }, context: { type: "string" } },
        required: ["value", "context"],
      },
    },
    cannotSupport: { type: "array", items: { type: "string" } },
  },
  required: ["claims", "numbers", "cannotSupport"],
};

const claimsFile = join(outDir, `${brief.id}.claims.json`);
const allClaims = [];
const allNumbers = [];
const limits = [];

if (!refresh && existsSync(claimsFile)) {
  const cached = JSON.parse(readFileSync(claimsFile, "utf8"));
  if (cached.researchHash === researchHash) {
    allClaims.push(...cached.claims);
    allNumbers.push(...cached.numbers);
    limits.push(...cached.limits);
    console.log(`  cache: ${allClaims.length} claims, ${allNumbers.length} numbers`);
  }
}
if (allClaims.length === 0) {
  for (const source of usable) {
  const extracted = await callJson({
    label: `claims:${source.id ?? source.url.slice(-20)}`,
    model: MODELS.fast,
    maxOutputTokens: 1600,
    temperature: 0.2,
    system:
      "You extract evidence from one document. You only use the text given to you. You never use outside knowledge, never complete a half-remembered statistic, and never paraphrase a quote. If the text does not answer something, you say so in cannotSupport.",
    user: `Source: ${source.url}
Source kind: ${source.kind}
Editor's note: ${source.note}
Audience: ${brief.audience}
Topic: ${brief.topic}

Document text (truncated):
"""
${truncate(source.text, 22_000)}
"""

Extract 3-8 claims this document can actually support. For each:
- claim: one plain sentence a student would understand. It must be a restatement of the quote, never stronger: "can" or "may" in the quote cannot become "will" or "must", and a result from one experiment cannot become a general law.
- quote: a verbatim span from the text above, 15-45 words, no ellipsis, no edits, no quotation marks.
- confidence: high if the document states it directly, medium if it is an interpretation, low if it is tentative.

Skip history trivia unless it explains why the method works. A date is not a finding.
Also list up to 4 numbers that appear in the text with the context that makes them meaningful.
In cannotSupport, list 1-3 things readers might expect this source to prove but it does not.
Return JSON only.`,
    schema: claimSchema,
  });

  let kept = 0;
  const sourceQuotes = [];
  for (const claim of extracted.claims ?? []) {
    if (!quoteIsInText(claim.quote ?? "", source.text)) continue;
    allClaims.push({ ...claim, url: source.url, sourceKind: source.kind, sourceId: source.id ?? source.url });
    sourceQuotes.push(normalise(claim.quote));
    kept += 1;
  }
  // A number only counts if it appears inside a quote we already verified.
  for (const number of extracted.numbers ?? []) {
    const needle = normalise(number.value);
    if (needle.length < 2) continue;
    if (sourceQuotes.some((quote) => quote.includes(needle))) {
      allNumbers.push({ ...number, url: source.url });
    }
  }
  limits.push(...(extracted.cannotSupport ?? []).map((text) => ({ url: source.url, text })));
  console.log(`  ${source.url} -> ${kept}/${(extracted.claims ?? []).length} quotes verified`);
  }

  mkdirSync(outDir, { recursive: true });
  writeFileSync(claimsFile, JSON.stringify({ researchHash, claims: allClaims, numbers: allNumbers, limits }, null, 2), "utf8");
}

// dedupe by normalised claim text
const seen = new Set();
const claims = allClaims.filter((claim) => {
  const key = normalise(claim.claim).slice(0, 80);
  if (seen.has(key)) return false;
  seen.add(key);
  return true;
});

const numberSeen = new Set();
const numbers = allNumbers.filter((number) => {
  const key = normalise(number.value);
  if (numberSeen.has(key)) return false;
  numberSeen.add(key);
  return true;
});

const limitSeen = new Set();
const uniqueLimits = limits.filter((limit) => {
  const key = normalise(limit.text).slice(0, 70);
  if (limitSeen.has(key)) return false;
  limitSeen.add(key);
  return true;
});

console.log(`\n  verified claims: ${claims.length}, numbers: ${numbers.length}`);
if (claims.length < 5) {
  throw new Error("Too few verified claims. Fix the sources, not the prompt.");
}

// Compact claim table for planning/QA/revise prompts: full quotes stay in the
// evidence pack and citation audit, so repeating them five times only burns the
// 8k TPM budget needed for long JSON answers.
const claimLines = claims
  .map((c, i) => `[${i + 1}] (${c.confidence}, ${c.sourceKind}) ${c.claim}`)
  .join("\n");
// The citation auditor judges each sentence against the verbatim quote, not the
// shorter claim summary. Writers that only see the summary overreach, then the
// audit flags them and the fix pass guesses. Show the quote alongside the summary.
const groundedClaimLineList = claims.map((c, i) => {
  const quote = String(c.quote ?? "").replace(/\s+/g, " ").trim().slice(0, 260);
  return `[${i + 1}] (${c.confidence}, ${c.sourceKind}) ${c.claim}${quote ? `\n    verbatim quote: "${quote}"` : ""}`;
});
const groundedClaimLines = groundedClaimLineList.join("\n");

/**
 * Revision prompts only need the claims the article already cites (plus every
 * flagged citation and a small reserve so a rewrite can substitute a claim).
 * Sending all 40-60 grounded claims made the revise prompt ~7.7k tokens, which
 * left no room for the 2k-token JSON answer on Groq's 8k TPM free tier.
 */
function groundedClaimsFor(markdown, extraNumbers = []) {
  const cited = new Set(citationNumbers(String(markdown ?? "")));
  for (const n of extraNumbers) if (Number.isInteger(n)) cited.add(n);
  const picked = [];
  for (let i = 0; i < groundedClaimLineList.length; i += 1) {
    if (cited.has(i + 1)) picked.push(groundedClaimLineList[i]);
  }
  if (picked.length < 14) {
    for (let i = 0; i < Math.min(14, groundedClaimLineList.length); i += 1) {
      if (!picked.includes(groundedClaimLineList[i])) picked.push(groundedClaimLineList[i]);
    }
  }
  return picked.join("\n");
}

function flaggedCitationNumbers(lines) {
  return (lines ?? [])
    .map((line) => Number(String(line).match(/^\[(\d+)\]/)?.[1]))
    .filter((n) => Number.isInteger(n) && n > 0);
}

mkdirSync(outDir, { recursive: true });
const evidencePath = join(outDir, `${brief.id}.evidence.md`);
writeFileSync(
  evidencePath,
  `# Evidence pack — ${brief.topic}\n\nGenerated ${today}. Quotes below were string-matched against the fetched text.\n\n` +
    `## Claim table\n\n| # | Claim | Confidence | Sources |\n|---|---|---|---|\n` +
    claims.map((c, i) => `| ${i + 1} | ${c.claim.replace(/\|/g, "\\|")} | ${c.confidence} | ${c.url} |`).join("\n") +
    `\n\n## Quotes\n\n` +
    claims.map((c, i) => `${i + 1}. "${c.quote}"\n   — ${c.url}`).join("\n\n") +
    `\n\n## Numbers\n\n` +
    (numbers.map((n) => `- ${n.value} — ${n.context} (${n.url})`).join("\n") || "- none") +
    `\n\n## What these sources cannot support\n\n` +
    (uniqueLimits.map((l) => `- ${l.text} (${l.url})`).join("\n") || "- none") +
    `\n\n## Fetch status\n\n` +
    sources.map((s) => `- ${s.text.length > 400 ? "ok" : "FAIL"} ${s.url} ${s.error ? `(${s.error})` : `(${s.text.length} chars)`}`).join("\n") +
    "\n",
  "utf8",
);
console.log(`  wrote ${evidencePath}`);

if (researchOnly) {
  writeFileSync(
    join(outDir, `${brief.id}.research.json`),
    JSON.stringify({ brief, sources: sources.map(({ text, ...rest }) => ({ ...rest, chars: text.length })), claims, numbers, limits: uniqueLimits, log }, null, 2),
    "utf8",
  );
  console.log("\nResearch only. Stopping.");
  process.exit(0);
}

// ------------------------------------------------------------------ stage 3
console.log("\n[3/8] outline");
let outline = loadCheckpoint("outline");
if (outline) {
  console.log("  cache outline");
} else {
  outline = await callJson({
  label: "outline",
  model: MODELS.fast,
  thinking: "low",
  maxOutputTokens: 9000,
  system:
    `You are ${voiceName}'s editor at BlackStudy. You plan short, useful articles for Indian students. You use only the supplied claims. You do not invent facts, quotes, statistics, or personal stories.`,
  user: `Plan an article.

Topic: ${brief.topic}
Audience: ${brief.audience}
Angle: ${brief.angle}
Promise: ${brief.promise}
Disclosure: ${brief.disclosure ?? "none"}
Fixed editorial design (do not change the minutes or pass names): ${JSON.stringify(brief.editorialDesign ?? null)}
Must include: ${brief.mustInclude.join("; ")}
Avoid: ${brief.avoid.join("; ")}

Claims:
${claimLines}

Requirements:
- Plan for a 1,000-1,100 measured-word article. Use exactly 5 H2 sections; each section needs 3 short paragraphs (roughly 150-180 words), not a claim list.
- 5 H2 sections, each with one job. Question-style or concrete labels, no wordplay.
- Opening: the first 60 words give the concrete instruction or the tension. The disclosure goes after the first section, never in the opening.
- One table or checklist, and one "if you only have 10 minutes" fallback.
- 3 FAQs a student would actually type into Google.
- Use each available image marker exactly once, in the section it illustrates; never two markers in the same section. Markers available: ${briefImageMarkers || "(none)"}.
- Every section lists the claim numbers it relies on, and no claim is assigned where it does not belong.
- No fabricated first-person events. ${voiceName} can explain research and observe patterns; they cannot claim to have run a study or met a student.
- Be honest about what the evidence does and does not show.
- If the disclosure says the protocol is an editorial design rather than a tested one, the outline must give it a place to say that in plain words, after the first section.

Return JSON only.`,
  schema: {
    type: "object",
    properties: {
      workingTitle: { type: "string" },
      dek: { type: "string" },
      sections: {
        type: "array",
        items: {
          type: "object",
          properties: {
            h2: { type: "string" },
            purpose: { type: "string" },
            points: { type: "array", items: { type: "string" } },
            claimIndexes: { type: "array", items: { type: "integer" } },
          },
          required: ["h2", "purpose", "points", "claimIndexes"],
        },
      },
      table: {
        type: "object",
        properties: {
          title: { type: "string" },
          columns: { type: "array", items: { type: "string" } },
          rows: { type: "array", items: { type: "array", items: { type: "string" } } },
        },
        required: ["title", "columns", "rows"],
      },
      faq: {
        type: "array",
        items: {
          type: "object",
          properties: { question: { type: "string" }, shortAnswer: { type: "string" } },
          required: ["question", "shortAnswer"],
        },
      },
      imagePlan: {
        type: "array",
        items: {
          type: "object",
          properties: {
            marker: { type: "string" },
            role: { type: "string", enum: ["prove", "explain", "show", "feel"] },
            subject: { type: "string" },
            why: { type: "string" },
          },
          required: ["marker", "role", "subject", "why"],
        },
      },
    },
    required: ["workingTitle", "dek", "sections", "table", "faq", "imagePlan"],
  },
  });
  saveCheckpoint("outline", outline);
}

// ------------------------------------------------------------------ stage 4
console.log("\n[4/8] images");
const resolvedImages = [];
for (const image of brief.images ?? []) {
  resolvedImages.push(await resolveImage(image));
  await sleep(400);
}
const cover = await resolveCover();
// The reader skin follows the cover's dominant colour. A decode failure is not
// fatal: the page falls back to the slug skin and the pack records null.
let coverColor = loadCheckpoint("cover-color");
if (cover.url?.startsWith("/api/og")) {
  // Generated cards carry their own per-article accent (`color=` param, or a
  // title hash for legacy URLs). Never decode them and never hardcode lime:
  // the stored cover_color must match what /api/og actually paints.
  coverColor =
    ogCoverAccent(cover) ??
    accentForSeed(`${brief.topic}|${brief.voice?.eyebrow ?? authorUsername}`);
  saveCheckpoint("cover-color", coverColor);
  console.log(`  cover colour: ${coverColor} (generated card accent)`);
} else if (!coverColor && cover.url) {
  try {
    coverColor = await coverColorFromUrl(cover.url);
    if (coverColor) {
      saveCheckpoint("cover-color", coverColor);
      console.log(`  cover colour: ${coverColor}`);
    }
  } catch (error) {
    console.warn(`  cover colour skipped: ${error.message}`);
  }
}
const imageMarkers = resolvedImages.filter((i) => i.resolved).map((i) => `[[IMAGE:${i.marker}]]`).join(", ");

// ------------------------------------------------------------------ stage 5
console.log("\n[5/8] draft");
let draft = loadCheckpoint("draft");
if (draft) {
  console.log("  cache draft");
} else {
  const draftSections = Math.max(1, outline.sections?.length ?? 5);
  const perSectionWords = Math.max(120, Math.round((950 - 220) / draftSections / 10) * 10);
  draft = await callJson({
  label: "draft",
  model: MODELS.strong,
  thinking: "high",
  temperature: 0.65,
  // Gemini counts thought tokens inside maxOutputTokens; 14k truncated the
  // draft on high thinking and pushed a whole run into the Groq fallback.
  // All Gemini 3.x models allow 65,536 output tokens, so leave real headroom.
  maxOutputTokens: 32000,
  system: `You are ${voiceName}, ${voiceBio} Voice: ${voiceTone}. You explain research in plain English.

HARD GATES (checked mechanically; a miss rejects the draft):
- Measured prose body must be 1,000-1,100 words. The counter strips markdown table rows and image syntax, but counts headings, intro, checklist and FAQ. Plan: intro 70-90 words; each of the ${draftSections} H2 sections at least ${perSectionWords} words (about ${Math.max(2, Math.ceil(perSectionWords / 60))} paragraphs of 50-65 words, using concrete steps and examples from the claims); 3 FAQ answers of 45-60 words each. If you finish under 1,000 words, add another supported paragraph to each thin H2 before returning.
- Use at least 9 distinct citation numbers, only from the claim table. Never write citation markers inside markdown tables (lines starting with "|").
- Every cited sentence must stay inside the verbatim quote of the claim it cites. Do not add a cause, mechanism, number, or conclusion the quote does not state. Uncited synthesis is still limited to the supplied claims.

Voice and accuracy rules:
- Use only the supplied claims. Do not add a fact, number, institution, date, or quote that is not there.
- Never invent a personal event, a friend, a professor, a study, or a credential. A general self-deprecating habit is fine; a specific anecdote is fabrication.
- Short paragraphs: 2-3 lines. Active voice. Present tense.
- One dry, self-deprecating joke per ~300 words. Never punch down at the reader.
- No AI-slop phrases: delve, unlock, elevate, game-changer, in today's fast-paced world, it's important to note, navigate the landscape, embark, journey, testament, moreover, furthermore.
- Explain the mechanism, not just the instruction. "Retrieval feels harder, so it sticks" beats "study smart".
- Name the limits of the evidence when the evidence is early or indirect.
- A claim from a practitioner page is attributed, not promoted: "retrievalpractice.org reports…", never "research proves…". Reserve "research shows" for the study sources.
- Never explain a mechanism the claims do not state. No "neural trace", "neural pathways", "primes the brain", "wires neurons", "builds connections", or "the brain drops data". If no claim says it, cut the sentence. A plausible mechanism you cannot cite is a fabricated fact with better manners.
- If a disclosure is supplied, write it as one italic sentence after the first section. It must never be the opening line or inside the first 60 words.
- The supplied editorial design is fixed. Use its pass names, minutes and sheet format exactly. Do not invent new timings.
- Opening rule: the first 60 words deliver the promise with a concrete instruction or tension. Never open with a definition, a disclaimer, "In this article", "Before we begin", or the history of the topic.
- Length is already specified in HARD GATES: do not stop early. If any H2 section has fewer than three short paragraphs, expand it from the supplied claims before returning.
- Markdown only. No H1, no Sources section. Use H2 for sections, H3 sparingly, one table, one checklist.
- Cite sources inline like [1]. The numbers are fixed; never invent a citation number.
- Do not put citation markers inside markdown tables (lines starting with "|"). Table rows describe the editorial routine, not sourced facts; cite sourced facts in prose instead.
- Never create literal meta headings such as "Disclosure", "Self-Deprecating Note" or "Note on Evidence". Weave the disclosure sentence and the dry line into normal body paragraphs.
- Insert each image marker on its own line, exactly once, inside the section it illustrates, and never put two markers in the same section: ${imageMarkers || "(none)"}. Do not invent other images.
- End with a 3-item "Do this today" checklist, then "## Frequently asked questions" with exactly 3 questions. Each answer is 45-60 words and keeps the citation numbers of the claim it rests on.`,
  user: `HARD GATES: measured prose body 1,000-1,100 words (table rows and image syntax are stripped; FAQ and headings count); each of the ${draftSections} H2 sections at least ${perSectionWords} words; at least 9 distinct citation numbers; every cited sentence must stay inside that claim's verbatim quote.

Write the article from this outline.

Brief:
${JSON.stringify({ topic: brief.topic, audience: brief.audience, angle: brief.angle, promise: brief.promise, disclosure: brief.disclosure ?? null, editorialDesign: brief.editorialDesign ?? null, voice: brief.voice }, null, 2)}

Outline:
${JSON.stringify(outline, null, 2)}

Claims (use the bracketed numbers for citations; the verbatim quote is the limit of what each claim supports):
${groundedClaimLines}

Return JSON with title (max 65 characters, descriptive, no clickbait), dek (1-2 sentences), and markdown (the full body).`,
  schema: {
    type: "object",
    properties: {
      title: { type: "string" },
      dek: { type: "string" },
      markdown: { type: "string" },
    },
    required: ["title", "dek", "markdown"],
  },
  timeoutMs: 180_000,
  });
  saveCheckpoint("draft", draft);
}

// ------------------------------------------------------------------ stage 6
console.log("\n[6/8] seo + aeo + social");
let seo = loadCheckpoint("seo");
if (seo) {
  console.log("  cache seo");
} else {
  seo = await callJson({
  label: "seo",
  model: MODELS.fast,
  maxOutputTokens: 4500,
  system:
    "You are the SEO and answer-engine editor for BlackStudy. You optimise without flattening the voice. You never add facts that are not in the draft. You write for a human who scans, then for an AI agent that extracts.",
  user: `Draft:
${draft.markdown}

Existing title: ${draft.title}
Existing dek: ${draft.dek}
Topic: ${brief.topic}

Image markers and their real credit (use these exact credits, never "BlackStudy Library" or a raw URL in the caption):
${resolvedImages
  .filter((i) => i.resolved)
  .map((i) => `- ${i.marker}: ${i.credit ?? "Wikimedia Commons"}`)
  .join("\n") || "- none"}

Return:
- seoTitle <= 60 chars, descriptive, no clickbait, includes the primary keyword naturally.
- metaDescription <= 155 chars, answers the query instead of teasing it.
- slug, lowercase, hyphenated, no stop words, max 6 words.
- primaryKeyword and 3-6 secondaryKeywords.
- imageBriefs: one per marker listed above, with alt (descriptive, <= 125 chars), caption (one sentence that ends with the exact credit given above), role.
- internalLinks: 2-3 anchor texts and plausible BlackStudy paths from /subjects, /library, /articles. Do not invent article slugs; use a section path.
- social: x <= 260 chars, linkedin <= 500, instagram <= 400, threads <= 260. Each post needs one specific detail from the article: a number, a step name, or a named source. Never open with "Discover how" or "Unlock". No hashtag spam, no fake urgency.
- quality: claimsUsed (integer), firstSixtyWords (quote).

Return JSON only.`,
  schema: {
    type: "object",
    properties: {
      seoTitle: { type: "string" },
      metaDescription: { type: "string" },
      slug: { type: "string" },
      primaryKeyword: { type: "string" },
      secondaryKeywords: { type: "array", items: { type: "string" } },
      imageBriefs: {
        type: "array",
        items: {
          type: "object",
          properties: {
            marker: { type: "string" },
            alt: { type: "string" },
            caption: { type: "string" },
            role: { type: "string" },
          },
          required: ["marker", "alt", "caption", "role"],
        },
      },
      internalLinks: {
        type: "array",
        items: {
          type: "object",
          properties: { anchor: { type: "string" }, target: { type: "string" } },
          required: ["anchor", "target"],
        },
      },
      social: {
        type: "object",
        properties: {
          x: { type: "string" },
          linkedin: { type: "string" },
          instagram: { type: "string" },
          threads: { type: "string" },
        },
        required: ["x", "linkedin", "instagram", "threads"],
      },
      quality: {
        type: "object",
        properties: {
          claimsUsed: { type: "integer" },
          firstSixtyWords: { type: "string" },
        },
        required: ["claimsUsed", "firstSixtyWords"],
      },
    },
    required: [
      "seoTitle",
      "metaDescription",
      "slug",
      "primaryKeyword",
      "secondaryKeywords",
      "imageBriefs",
      "internalLinks",
      "social",
      "quality",
    ],
  },
  });
  saveCheckpoint("seo", seo);
}

// ------------------------------------------------------------------ stage 7
console.log("\n[7/8] citation audit + editorial QA");

function collectCitations(markdown, claimList) {
  const rows = [];
  for (const rawBlock of markdown.split(/\n{2,}/)) {
    // Table rows describe the editorial routine, not sourced facts. Their
    // markers also make the whole table look like one long "sentence" to the
    // auditor, so table lines are not audited as cited sentences.
    const block = rawBlock
      .split("\n")
      .filter((line) => !/^\s*\|/.test(line))
      .join("\n")
      .trim();
    if (!block) continue;
    for (const sentence of block.split(/(?<=[.!?])\s+(?=[A-Z0-9])/)) {
      const nums = [...sentence.matchAll(/\[(\d+(?:,\s*\d+)*)\]/g)].flatMap((m) =>
        m[1].split(",").map((n) => Number(n.trim())),
      );
      if (!nums.length) continue;
      rows.push({
        sentence: sentence.replace(/\[[\d,\s]+\]/g, "").trim(),
        nums: [...new Set(nums)],
      });
    }
  }
  return rows.map((row, index) => ({
    index: index + 1,
    sentence: row.sentence,
    citations: row.nums.map((n) => {
      const source = claimList[n - 1];
      return {
        n,
        claim: source?.claim ?? "OUT OF RANGE",
        quote: source?.quote ?? "",
      };
    }),
  }));
}

const citedSentences = collectCitations(draft.markdown, claims);

async function runCitationAudit(markdown, claimList, label) {
  const rows = collectCitations(markdown, claimList);
  if (!rows.length) return { pairs: [], flagged: [], flaggedSentences: [] };
  console.log(`  auditing ${rows.length} cited sentences (${label})`);
  const result = await callJson({
    label,
    model: MODELS.fast,
    maxOutputTokens: 3000,
    temperature: 0,
    system:
      "You check whether a cited source actually supports the sentence that cites it. Each citation gives a short claim summary and a verbatim quote from the source. Judge support against the quote first, then the summary. Topical overlap is not support. A claim about a definition cannot support a sentence about a time budget. A claim about one experiment cannot support a general rule. Be strict but do not demand that the quote contain every word of the sentence.",
    user: `For each sentence, decide whether each cited source supports the sentence's factual content.

${rows
  .map(
    (row) =>
      `Sentence ${row.index}: "${row.sentence}"\n` +
      row.citations
        .map(
          (c) =>
            `  cites [${c.n}]\n    claim: "${c.claim}"\n    quote: "${c.quote ?? "(missing quote)"}"`,
        )
        .join("\n"),
  )
  .join("\n\n")}

Return one pair per sentence/citation combination. supported = true only if the quote states or directly entails what the sentence says. If the quote supports the sentence but the short claim summary is narrower, it is still supported. Otherwise false, with a one-line reason. Also list the sentence numbers where at least one citation fails.`,
    schema: {
      type: "object",
      properties: {
        pairs: {
          type: "array",
          items: {
            type: "object",
            properties: {
              sentence: { type: "integer" },
              citation: { type: "integer" },
              supported: { type: "boolean" },
              reason: { type: "string" },
            },
            required: ["sentence", "citation", "supported", "reason"],
          },
        },
        flagged: { type: "array", items: { type: "integer" } },
      },
      required: ["pairs", "flagged"],
    },
  });
  const bad = (result.pairs ?? []).filter((p) => !p.supported);
  console.log(`  unsupported citation pairs: ${bad.length}`);
  const flaggedDetails = bad.map((p) => {
    const row = rows[p.sentence - 1];
    const cited = claimList[p.citation - 1];
    return {
      sentence: row?.sentence ?? "",
      citation: p.citation,
      reason: p.reason,
      claim: cited?.claim ?? "",
      quote: cited?.quote ?? "(no verbatim quote)",
    };
  });
  const flaggedSentences = flaggedDetails.map(
    (item) =>
      `[${item.citation}] on "${item.sentence.slice(0, 160)}" - ${item.reason} | verbatim quote: "${String(item.quote).slice(0, 180)}"`,
  );
  for (const line of flaggedSentences) console.log(`    ! ${line}`);
  return {
    ...result,
    flaggedSentences,
    flaggedDetails,
  };
}

const citationAudit = await runCitationAudit(draft.markdown, claims, "citation-audit");

const qaSchema = {
  type: "object",
  properties: {
    scores: {
      type: "object",
      properties: {
        accuracy: { type: "integer" },
        usefulness: { type: "integer" },
        voice: { type: "integer" },
        structure: { type: "integer" },
        seo: { type: "integer" },
        originality: { type: "integer" },
      },
      required: ["accuracy", "usefulness", "voice", "structure", "seo", "originality"],
    },
    verdict: { type: "string", enum: ["pass", "revise"] },
    issues: {
      type: "array",
      items: {
        type: "object",
        properties: {
          severity: { type: "string", enum: ["high", "medium", "low"] },
          quote: { type: "string" },
          problem: { type: "string" },
          fix: { type: "string" },
        },
        required: ["severity", "quote", "problem", "fix"],
      },
    },
    unsupportedClaims: { type: "array", items: { type: "string" } },
    aiSlop: { type: "array", items: { type: "string" } },
    rewritePlan: { type: "array", items: { type: "string" } },
  },
  required: ["scores", "verdict", "issues", "unsupportedClaims", "aiSlop", "rewritePlan"],
};

const qa = await callJson({
  label: "qa",
  model: MODELS.strong,
  thinking: "medium",
  maxOutputTokens: 6000,
  system:
    "You are a ruthless but fair editor. You check accuracy against the claim table, voice against the style rules, and usefulness against the promise. You do not reward length. You quote the exact sentence you are criticising. If a factual sentence has no matching claim, mark it unsupported.",
  user: `Article:
${draft.markdown}

Claim table:
${claimLines}

Mechanical citation audit (pairs the auditor says are unsupported):
${citationAudit.flaggedSentences?.length ? citationAudit.flaggedSentences.map((line) => `- ${line}`).join("\n") : "- none"}

Promise: ${brief.promise}
Disclosure: ${brief.disclosure ?? "none"}
Style rules: ${voiceRules}

Score each dimension 0-10. Verdict is "pass" only if accuracy >= 8 and usefulness >= 8 and there are no high-severity issues.
Check specifically:
1. Every number, date, institution, and research claim maps to a claim number.
2. The first 60 words deliver the promise. A disclaimer, a definition, a note about the article itself, or "Before we begin" in the opening is a high-severity structure issue, even if the disclosure is required elsewhere.
3. The humour is self-deprecating, not smug.
4. No AI-slop phrases and no fake personal story.
5. The article says what the evidence does NOT show.
6. If a disclosure is supplied, the article states it without burying it — but the disclosure never belongs in the opening.
7. The table and checklist are usable, not decorative.
8. The title is descriptive and not clickbait.
9. The body is at least 850 words and has at least two images. A practitioner claim is attributed, never introduced as "research shows".
10. Any sentence that explains a biological or cognitive mechanism ("neural trace", "neural pathways", "primes the brain", "builds connections", "the brain drops data") without a supporting claim is a high-severity fabricated fact, even if it sounds plausible and has no citation.
Return JSON only.`,
  schema: qaSchema,
});
saveCheckpoint("qa", qa);

// ------------------------------------------------------------------ stage 8
function measure(markdown) {
  const stripped = markdown
    .replace(/\[\[IMAGE:[a-z0-9-]+\]\]/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\|[^\n]*\|/g, "");
  const words = stripped.split(/\s+/).filter(Boolean).length;
  const images = (markdown.match(/\[\[IMAGE:[a-z0-9-]+\]\]/g) ?? []).length + (markdown.match(/!\[[^\]]*\]\(/g) ?? []).length;
  const citations = new Set([...markdown.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
  const firstSixty = stripped.split(/\s+/).filter(Boolean).slice(0, 60).join(" ").toLowerCase();
  return { words, images, citations, firstSixty };
}

function contentGates(markdown) {
  const m = measure(markdown);
  const failures = [];
  if (m.words < 850) failures.push(`body is ${m.words} words, floor is 850`);
  if (m.images < 2) failures.push(`body has ${m.images} image(s), minimum is 2`);
  if (m.citations.size < 8) failures.push(`only ${m.citations.size} distinct citations, minimum is 8`);
  const banned = ["quick note", "before we", "in this article", "disclaimer", "this guide will", "editorial protocol"];
  const hit = banned.find((phrase) => m.firstSixty.includes(phrase));
  if (hit) failures.push(`opening 60 words contain "${hit}" — must open with the promise, not a note`);
  for (const marker of (brief.images ?? []).map((image) => image.marker)) {
    const count = (markdown.match(new RegExp(`\\[\\[IMAGE:${marker}\\]\\]`, "g")) ?? []).length;
    if (count > 1) failures.push(`image marker "${marker}" appears ${count} times`);
  }
  return { pass: failures.length === 0, failures, metrics: m };
}

const draftGates = contentGates(draft.markdown);
console.log(`  gates: ${draftGates.pass ? "pass" : "fail"} — ${draftGates.metrics.words} words, ${draftGates.metrics.images} images, ${draftGates.metrics.citations.size} citations`);
for (const failure of draftGates.failures) console.log(`    ! ${failure}`);

let finalDraft = draft;
let finalQa = qa;
let finalCitationAudit = null;
const mustFixCitations = (citationAudit.flaggedSentences?.length ?? 0) >= 2;
const savedRevision = skipRevision ? null : loadCheckpoint("revised");
let revisionReady = Boolean(savedRevision);
if (savedRevision) {
  finalDraft = savedRevision;
  console.log("\n[8/8] revision cache");
} else if (
  !skipRevision &&
  (qa.verdict === "revise" ||
    qa.issues?.some((i) => i.severity === "high") ||
    mustFixCitations ||
    !draftGates.pass)
) {
  console.log("\n[8/8] revision");
  if (mustFixCitations) console.log(`  forcing revision: ${citationAudit.flaggedSentences.length} failed citation pairs`);
  if (!draftGates.pass) console.log(`  forcing revision: ${draftGates.failures.length} content gate failure(s)`);
  finalDraft = await callJson({
    label: "revise",
    model: MODELS.strong,
    thinking: "medium",
    temperature: 0.5,
    maxOutputTokens: 24000,
    timeoutMs: 180_000,
    system:
      `You revise ${voiceName}'s article. Fix every high-severity issue, every unsupported claim, and every mechanical gate failure. Keep the existing title and dek unless the brief's promise is factually wrong there; a revision is not a rebrand. Never invent a fact, number, study, quote or personal story; every cited sentence must stay inside the verbatim quote of the claim it cites.

HARD GATES for the returned article:
- Measured prose body: currently ${draftGates.metrics.words} words; it MUST be 1,000-1,100 words (add at least ${Math.max(0, 1000 - draftGates.metrics.words)} words of substance). The counter strips markdown table rows and image syntax, and counts headings, intro, checklist and FAQ.
- Distinct citations: currently ${draftGates.metrics.citations.size}; keep at least 9.
- Add a full paragraph of 50-65 words to each thin H2 section using only explanations, steps and examples that follow from the supplied claims. Do not pad with filler, repetition or general knowledge.
- Do not put citation markers inside markdown tables (lines starting with "|").
- Never add literal meta headings such as "Disclosure" or "Self-Deprecating Note"; weave those sentences into normal paragraphs.
- Keep these image markers exactly once each, on their own line, in the section they illustrate: ${imageMarkers || "(none)"}.
- Do not remove supported citations. Return the full article JSON, not a diff.`,
    user: `HARD GATES (must all be satisfied in the returned article):
- Measured prose body 1,000-1,100 words; currently ${draftGates.metrics.words} words, so add at least ${Math.max(0, 1000 - draftGates.metrics.words)} words across thin sections.
- At least 9 distinct citation numbers; currently ${draftGates.metrics.citations.size}.
- No citation markers inside markdown table rows.
- Preserve every image marker exactly once on its own line: ${imageMarkers || "(none)"}.

Current title (keep it unless it is inaccurate):
${draft.title}

Current dek:
${draft.dek}

Article:
${draft.markdown}

Editor's issues:
${JSON.stringify(qa.issues, null, 2)}

Unsupported claims:
${JSON.stringify(qa.unsupportedClaims, null, 2)}

Rewrite plan:
${JSON.stringify(qa.rewritePlan, null, 2)}

Mechanical gate failures (must be fixed):
${draftGates.failures.length ? draftGates.failures.map((line) => `- ${line}`).join("\n") : "- none"}

Fixed editorial design (do not change the minutes or pass names):
${JSON.stringify(brief.editorialDesign ?? null, null, 2)}

Failed citation pairs (fix or remove the citation; do not invent a new claim):
${citationAudit.flaggedSentences?.length ? citationAudit.flaggedSentences.map((line) => `- ${line}`).join("\n") : "- none"}

Claims you may use (the verbatim quote is the limit of what each claim supports):
${groundedClaimsFor(draft.markdown, flaggedCitationNumbers(citationAudit.flaggedSentences))}

Return JSON with title, dek, markdown.`,
    schema: {
      type: "object",
      properties: {
        title: { type: "string" },
        dek: { type: "string" },
        markdown: { type: "string" },
      },
      required: ["title", "dek", "markdown"],
    },
  });
  saveCheckpoint("revised", finalDraft);
  revisionReady = true;
} else {
  console.log("\n[8/8] revision skipped (QA passed or --skip-revision)");
  finalCitationAudit = citationAudit;
}

const imageByMarker = new Map(resolvedImages.map((i) => [i.marker, i]));
const imageBriefByMarker = new Map((seo.imageBriefs ?? []).map((i) => [i.marker, i]));

if (revisionReady) {
  let expansionPass = 0;
  let citationFixPass = 0;
  let combinedFixPass = 0;

  for (;;) {
    // Revisions sometimes drop image markers. Put missing ones back before the
    // gate check so "0 images" never triggers a wasted expansion pass.
    finalDraft.markdown = ensureImages(finalDraft.markdown);
    finalCitationAudit = await runCitationAudit(finalDraft.markdown, claims, "citation-audit-final");
    const flagged = finalCitationAudit?.flaggedSentences ?? [];
    const currentGates = contentGates(finalDraft.markdown);
    if (flagged.length === 0 && currentGates.pass) break;
    if (combinedFixPass >= 4) break;

    if (currentGates.failures.length > 0 && expansionPass < 2) {
      expansionPass += 1;
      combinedFixPass += 1;
      const measuredWords = currentGates.metrics.words;
      const measuredCitations = currentGates.metrics.citations.size;
      const targetWords = Math.max(1000, measuredWords + 150);
      console.log(
        `\n[expand ${expansionPass}/2] body ${measuredWords} words, ${measuredCitations} distinct citations: ${currentGates.failures.join("; ")}`,
      );
      finalDraft = await callJson({
        label: "revise-expand",
        model: MODELS.strong,
        maxOutputTokens: 24000,
        temperature: 0.45,
        timeoutMs: 180_000,
        system:
          `You expand and fix ${voiceName}'s article so it clears mechanical gates: ${currentGates.failures.join("; ")}. ` +
          `The word counter strips markdown table rows, image markers and heading hashes, so the measured prose body is ${measuredWords} words today. ` +
          `Return a full article with at least ${targetWords} measured prose words (house target 1,050-1,150) and at least 9 distinct citation numbers. ` +
          `Add substance, never filler or repetition: expand each H2 section with concrete step-by-step explanation, a short "common mistakes" paragraph, worked examples using only the supplied claims, and fuller FAQ answers (40-60 words each). ` +
          `Every factual sentence must stay inside the supplied claims; never invent a fact, number, study, quote, or personal anecdote. ` +
          `If a failed citation pair is listed, rewrite the sentence so the cited quote supports it, switch to a claim whose quote states it, or delete the unsupported detail and its marker. ` +
          `Do not put citation markers inside markdown tables (lines starting with "|"); table cells describe the editorial routine and stay uncited. ` +
          `Keep the title, dek, H2 structure, disclosure sentence and dry voice (one self-deprecating line per ~300 words; never a literal meta heading). ` +
          `Keep these image markers exactly once each, on their own line, in the section they illustrate: ${imageMarkers || "(none)"}. Return JSON only.`,
        user: `Current title: ${finalDraft.title}
Current dek: ${finalDraft.dek}
Current measured body: ${measuredWords} words
Current distinct citation numbers: ${measuredCitations}
Mechanical gate failures (must all be fixed):
${currentGates.failures.map((line) => `- ${line}`).join("\n")}

Failed citation pairs (fix or remove; do not invent a new claim):
${flagged.length ? flagged.map((line) => `- ${line}`).join("\n") : "- none"}

Fixed editorial design (do not change the minutes or pass names):
${JSON.stringify(brief.editorialDesign ?? null, null, 2)}

Claims you may use (the verbatim quote is the limit of what each claim supports):
${groundedClaimsFor(finalDraft.markdown, flaggedCitationNumbers(flagged))}

Full article to expand and fix:
${finalDraft.markdown}

Return JSON with title, dek, markdown.`,
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            dek: { type: "string" },
            markdown: { type: "string" },
          },
          required: ["title", "dek", "markdown"],
        },
      });
      saveCheckpoint("revised", finalDraft);
      continue;
    }

    if (flagged.length > 0 && citationFixPass < 3) {
      citationFixPass += 1;
      combinedFixPass += 1;
      console.log(
        `\n[citation fix ${citationFixPass}/3] fixing ${flagged.length} flagged pair(s) (body ${currentGates.metrics.words} words, ${currentGates.metrics.citations.size} citations)`,
      );
      finalDraft = await callJson({
        label: "revise-citations",
        model: MODELS.strong,
        maxOutputTokens: 24000,
        temperature: 0.35,
        timeoutMs: 180_000,
        system:
          `You fix citation problems in ${voiceName}'s article. Change ONLY the flagged sentences: for each failed pair either rewrite the sentence so the cited verbatim quote directly supports it, switch to a claim whose quote states it, or remove the citation marker and the unsupported detail. Leave every other sentence, paragraph, heading and image marker exactly as it is. Never invent facts or citations. Do not put citation markers inside markdown tables (lines starting with "|"); table cells describe the editorial routine and should stay uncited. Keep the title, dek, structure and these image markers (exactly once each, on their own line): ${imageMarkers || "(none)"}. The measured prose body must stay at 950-1,150 words (currently ${currentGates.metrics.words} words, ${currentGates.metrics.citations.size} distinct citations): if removing an unsupported detail would drop the body below 900 words or under 8 distinct citations, compensate by expanding a supported paragraph from the claims list. Never add literal meta headings such as "Disclosure" or "Self-Deprecating Note". Return the full article as JSON.`,
        user: `Title: ${finalDraft.title}
Dek: ${finalDraft.dek}
Current measured body: ${currentGates.metrics.words} words
Current distinct citations: ${currentGates.metrics.citations.size}

Article:
${finalDraft.markdown}

Failed citation pairs (must all be fixed):
${flagged.map((line) => `- ${line}`).join("\n")}

Claims you may cite (the verbatim quote is the limit of what each claim supports):
${groundedClaimsFor(finalDraft.markdown, flaggedCitationNumbers(flagged))}

Return JSON with title, dek, markdown.`,
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            dek: { type: "string" },
            markdown: { type: "string" },
          },
          required: ["title", "dek", "markdown"],
        },
      });
      saveCheckpoint("revised", finalDraft);
      continue;
    }

    break;
  }

  const preQaGates = contentGates(finalDraft.markdown);
  finalQa = await callJson({
    label: "qa-final",
    model: MODELS.strong,
    thinking: "medium",
    maxOutputTokens: 7000,
    system:
      "You are the final gate. Compare the revised article against the claim table. Approve only if every factual sentence is supported, the voice holds, and the promise is met. Be brief.",
    user: `Article:
${finalDraft.markdown}

Claim table:
${claimLines}

Mechanical gates: ${preQaGates.pass ? "pass" : `fail (${preQaGates.failures.join("; ")})`} - ${preQaGates.metrics.words} words, ${preQaGates.metrics.citations.size} distinct citations.

Score 0-10 on accuracy, usefulness, voice, structure, seo, originality. Verdict pass only if accuracy >= 8, usefulness >= 8, and no high-severity issues.`,
    schema: qaSchema,
  });
}

// ------------------------------------------------------------------ render
function applyImages(markdown) {
  const clean = (value) => String(value ?? "").replace(/["\[\]]/g, "'").replace(/\s+/g, " ").trim();
  return markdown.replace(/\[\[IMAGE:([a-z0-9-]+)\]\]/g, (match, marker) => {
    const image = imageByMarker.get(marker);
    if (!image?.url) return "";
    const meta = imageBriefByMarker.get(marker);
    const alt = clean(meta?.alt ?? image.alt);
    let caption = clean(meta?.caption ?? image.caption);
    // The caption must credit where the image actually came from, and it must not
    // carry a raw URL. Models like to write "Source: BlackStudy Library" or paste
    // the thumbnail address; correct both mechanically.
    caption = caption.replace(/https?:\/\/\S+/g, "").replace(/\s*\|\s*$/, "").trim();
    caption = caption.replace(/\s*(?:Image|Source|Credit):\s*BlackStudy Library\.?/gi, "").trim();
    if (!caption) caption = clean(image.caption || alt || "");
    // Rebuild the credit ourselves. A model caption usually ends with the licence
    // phrase but without punctuation, which produced "...without active review CC0,
    // via Wikimedia Commons." in the first shipped body.
    const credit = image.credit ?? "Wikimedia Commons";
    caption = caption
      .replace(/\s*(?:Image|Source|Credit):.*$/i, "")
      .replace(/\s*(?:CC0|CC BY(?:-SA)?\s*[\d.]+|Public domain)?,?\s*via Wikimedia Commons\.?$/i, "")
      .trim();
    caption = `${caption.replace(/[.;]$/, "")}. Image: ${credit}.`;
    return `![${alt}](${image.url} "${caption}")`;
  });
}

// If the draft forgot an image, place it after the first paragraph of the section
// whose heading best matches the image's alt text. Never leave a resolved image
// on the cutting-room floor: the brief promises at least two.
function ensureImages(markdown) {
  const present = new Set([...markdown.matchAll(/\[\[IMAGE:([a-z0-9-]+)\]\]/g)].map((m) => m[1]));
  let result = markdown;
  for (const image of resolvedImages) {
    if (!image.url || present.has(image.marker)) continue;
    const meta = imageBriefByMarker.get(image.marker);
    const words = `${meta?.alt ?? image.alt ?? ""} ${image.marker}`.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);
    const sections = result.split(/(?=^## )/m);
    let bestIndex = 1;
    let bestScore = -1;
    sections.forEach((section, index) => {
      if (index === 0) return;
      const heading = (section.match(/^## (.+)$/m)?.[1] ?? "").toLowerCase();
      const score = words.filter((word) => heading.includes(word)).length;
      if (score > bestScore) {
        bestScore = score;
        bestIndex = index;
      }
    });
    const section = sections[bestIndex];
    const lines = section.split("\n");
    const headingAt = lines.findIndex((line) => line.startsWith("## "));
    let insertAt = lines.findIndex((line, i) => i > headingAt && line.trim() && !line.startsWith("#"));
    if (insertAt === -1) insertAt = headingAt + 1;
    // After the paragraph: walk to the next blank line.
    while (insertAt < lines.length && lines[insertAt].trim()) insertAt += 1;
    lines.splice(insertAt, 0, "", `[[IMAGE:${image.marker}]]`);
    sections[bestIndex] = lines.join("\n");
    result = sections.join("");
    present.add(image.marker);
    console.log(`  image ${image.marker}: inserted into "${(sections[bestIndex].match(/^## (.+)$/m)?.[1] ?? "body")}"`);
  }
  return result;
}

const renderedBody = applyImages(ensureImages(finalDraft.markdown)).replace(/\n{3,}/g, "\n\n").trim();
// The page renders the title itself. A stray H1 in the body shows it twice.
const bodyWithCitations = renderedBody.replace(/^#\s+[^\n]+\n+/, "").trim();
const finalGates = contentGates(bodyWithCitations);
const wordCount = finalGates.metrics.words;
const readingTimeMinutes = Math.max(1, Math.round(wordCount / 220));
const citationSet = finalGates.metrics.citations;
const badCitations = [...citationSet].filter((n) => n < 1 || n > claims.length);

// Public reading copy carries no `[12]` flags. Provenance stays in the claim
// table and a plain Sources list, which is what readers and crawlers can use.
const sourcesBlock = buildSourcesSection(bodyWithCitations, claims);
const cleanedBody = stripCitationMarkers(bodyWithCitations);
const body = sourcesBlock ? `${cleanedBody}\n\n${sourcesBlock}` : cleanedBody;
const uniqueness = uniquenessCheck(cleanedBody, seo.slug || brief.id);

const publishable =
  finalQa.verdict === "pass" &&
  finalGates.pass &&
  uniqueness.pass &&
  badCitations.length === 0 &&
  Boolean(cover.url) &&
  (finalCitationAudit?.flaggedSentences?.length ?? 0) === 0;

const coverUrl = cover.url;
const coverCredit = cover.credit ?? null;

const sourcesSection = claims
  .map((c, i) => `${i + 1}. [${c.claim}](${c.url}) — ${c.sourceKind}`)
  .join("\n");

const output = `# ${finalDraft.title}

> Generated by \`scripts/tanya-article.mjs\` on ${today}. Source brief: \`${briefPath}\`.
> Draft for editorial review, not a published article. Quotes were string-matched against the fetched text.

**Dek:** ${finalDraft.dek}

**Cover:** \`${coverUrl}\`${coverCredit ? ` — ${coverCredit}` : " — generated card"}
**Cover colour:** ${coverColor ? `\`${coverColor}\`` : "— (falls back to the slug skin)"}
**Cover source:** ${cover.source}

**SEO title:** ${seo.seoTitle}
**Meta description:** ${seo.metaDescription}
**Slug:** \`${seo.slug}\`
**Primary keyword:** ${seo.primaryKeyword}
**Secondary keywords:** ${(seo.secondaryKeywords ?? []).join(", ")}
**Words:** ${wordCount} · **Read:** ${readingTimeMinutes} min

---

${body}

---

## Source list (all fetched claims)

${sourcesSection}

## Image briefs

${resolvedImages
  .map(
    (i) =>
      `### ${i.marker} (${imageBriefByMarker.get(i.marker)?.role ?? i.role})\n- Alt: ${imageBriefByMarker.get(i.marker)?.alt ?? i.alt ?? "MISSING"}\n- Caption: ${imageBriefByMarker.get(i.marker)?.caption ?? i.caption ?? "MISSING"}\n- URL: ${i.url ?? "UNRESOLVED"}\n- Credit: ${i.credit ?? "n/a"}`,
  )
  .join("\n\n")}

## Internal links

${(seo.internalLinks ?? []).map((l) => `- [${l.anchor}](${l.target})`).join("\n")}

## Social derivatives

- **X:** ${seo.social.x}
- **LinkedIn:** ${seo.social.linkedin}
- **Instagram:** ${seo.social.instagram}
- **Threads:** ${seo.social.threads}

## Claim table

| # | Claim | Source | Confidence |
|---|---|---|---|
${claims.map((c, i) => `| ${i + 1} | ${c.claim.replace(/\|/g, "\\|")} | ${c.url} | ${c.confidence} |`).join("\n")}

## QA

**First pass:** ${qa.verdict} — ${JSON.stringify(qa.scores)}
**Final pass:** ${finalQa.verdict} — ${JSON.stringify(finalQa.scores)}

### Mechanical gates

${finalGates.pass ? `- All gates pass: ${wordCount} words, ${finalGates.metrics.images} images, ${citationSet.size} citations.` : finalGates.failures.map((f) => `- ${f}`).join("\n")}
- Uniqueness: Jaccard ${uniqueness.maxJaccard} against ${uniqueness.closest ?? "no earlier body"} (limit ${uniqueness.threshold}) — ${uniqueness.pass ? "pass" : "fail"}.
- Public body: ${citationSet.size} citation flags stripped, ${sourcesBlock ? "Sources block generated" : "no sources block"}.

**Publishable:** ${publishable ? "yes" : "no"}

### Open issues

${(finalQa.issues ?? []).length ? finalQa.issues.map((i) => `- **${i.severity}** “${i.quote}” — ${i.problem} → ${i.fix}`).join("\n") : "- None."}

### Unsupported claims flagged

${(finalQa.unsupportedClaims ?? []).length ? finalQa.unsupportedClaims.map((c) => `- ${c}`).join("\n") : "- None."}

### Citation check

${badCitations.length ? badCitations.map((n) => `- [${n}] points outside the claim table`).join("\n") : `- All ${citationSet.size} inline citations resolve to the claim table.`}

**Citation audit, first pass:** ${citationAudit.flaggedSentences?.length ?? 0} unsupported pair(s)
${citationAudit.flaggedSentences?.length ? citationAudit.flaggedSentences.map((line) => `- ${line}`).join("\n") : ""}

**Citation audit, final:** ${finalCitationAudit?.flaggedSentences?.length ?? 0} unsupported pair(s)
${finalCitationAudit?.flaggedSentences?.length ? finalCitationAudit.flaggedSentences.map((line) => `- ${line}`).join("\n") : ""}

## Run log

| Stage | Model | Time (s) | Prompt | Output | Total |
|---|---|---|---|---|---|
${log.map((l) => `| ${l.label} | ${l.model} | ${(l.ms / 1000).toFixed(1)} | ${l.promptTokens ?? "?"} | ${l.outputTokens ?? "?"} | ${l.totalTokens ?? "?"} |`).join("\n")}

Total calls: ${log.length}. Total tokens: ${log.reduce((sum, l) => sum + (l.totalTokens ?? 0), 0)}.
`;

const slug = seo.slug || brief.id;
const articlePath = join(outDir, `${slug}.md`);
const runPath = join(outDir, `${slug}.run.json`);
const bodyPath = join(outDir, `${slug}.body.md`);
const packPath = join(outDir, `${slug}.pack.json`);
writeFileSync(articlePath, output, "utf8");
writeFileSync(bodyPath, `${body}\n`, "utf8");
writeFileSync(
  packPath,
  JSON.stringify(
    {
      id: `${today}-${slug}`,
      authorUsername,
      status: "draft",
      publishAt: null,
      title: finalDraft.title,
      summary: finalDraft.dek,
      slug,
      content: body,
      coverImageUrl: coverUrl,
      coverImageCredit: coverCredit,
      coverColor: coverColor ?? null,
      coverSource: cover.source,
      theme: brief.theme ?? "auto",
      accent: brief.accent ?? "auto",
      seoTitle: seo.seoTitle,
      metaDescription: seo.metaDescription,
      primaryKeyword: seo.primaryKeyword,
      tags: [seo.primaryKeyword, ...(seo.secondaryKeywords ?? [])]
        .filter(Boolean)
        .map((tag) => String(tag).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""))
        .filter((tag, index, all) => all.indexOf(tag) === index)
        .slice(0, 6),
      images: resolvedImages
        .filter((image) => image.url)
        .map((image) => ({
          marker: image.marker,
          url: image.url,
          alt: imageBriefByMarker.get(image.marker)?.alt ?? image.alt,
          caption: imageBriefByMarker.get(image.marker)?.caption ?? image.caption,
          credit: image.credit,
          licence: image.licence,
          sourcePage: image.page,
        })),
      sources: claims.map((claim, index) => ({
        n: index + 1,
        claim: claim.claim,
        quote: claim.quote,
        url: claim.url,
        kind: claim.sourceKind,
      })),
      social: seo.social,
      qa: { first: qa.scores, final: finalQa.scores, verdict: finalQa.verdict },
      gates: { pass: finalGates.pass, failures: finalGates.failures, wordCount, images: finalGates.metrics.images, citations: citationSet.size },
      uniqueness,
      publishable,
    },
    null,
    2,
  ),
  "utf8",
);
writeFileSync(
  runPath,
  JSON.stringify(
    {
      brief,
      fetch: sources.map(({ text, ...rest }) => ({ ...rest, chars: text.length })),
      claims,
      numbers,
      limits: uniqueLimits,
      outline,
      images: resolvedImages,
      cover,
      draft,
      seo,
      qa,
      citationAudit,
      finalDraft,
      finalQa,
      finalCitationAudit,
      log,
    },
    null,
    2,
  ),
  "utf8",
);

console.log(`\nWrote ${articlePath}`);
console.log(`Wrote ${bodyPath}`);
console.log(`Wrote ${packPath}`);
console.log(`Wrote ${runPath}`);
console.log(`Wrote ${evidencePath}`);
console.log(`QA: ${qa.verdict} -> ${finalQa.verdict} | ${wordCount} words | ${finalGates.metrics.images} images | citations ${citationSet.size}/${claims.length}`);
console.log(`Gates: ${finalGates.pass ? "pass" : `fail (${finalGates.failures.length})`} | publishable: ${publishable ? "yes" : "no"}`);
if (badCitations.length) console.log(`Bad citations: ${badCitations.join(", ")}`);
