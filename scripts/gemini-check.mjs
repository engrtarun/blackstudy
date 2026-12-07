// Gemini API readiness check for the BlackStudy article engine.
// Usage:
//   bun --env-file=.dev.vars scripts/gemini-check.mjs            # list + JSON + tokens
//   bun --env-file=.dev.vars scripts/gemini-check.mjs --ground    # + Google Search grounding
//   bun --env-file=.dev.vars scripts/gemini-check.mjs --embed     # + embeddings
//
// The key is read from GEMINI_API_KEY only. Never pass it on the command line.

const BASE = "https://generativelanguage.googleapis.com/v1beta";
const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("GEMINI_API_KEY missing. Add it to .dev.vars, then run with --env-file=.dev.vars");
  process.exit(1);
}

const args = new Set(process.argv.slice(2));

async function api(path, { method = "GET", body, retries = 3 } = {}) {
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const response = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        "x-goog-api-key": key,
        "content-type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(120_000),
    });

    if (response.ok) return response.json();

    const text = await response.text();
    const retryable = response.status === 429 || response.status >= 500;
    if (!retryable || attempt === retries) {
      throw new Error(`${method} ${path} -> ${response.status}\n${text.slice(0, 900)}`);
    }
    const wait = 1200 * 2 ** attempt + Math.random() * 400;
    console.warn(`  retry ${attempt + 1}/${retries} after ${Math.round(wait)}ms (${response.status})`);
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
}

function usage(meta) {
  if (!meta) return "n/a";
  const u = meta.usageMetadata ?? {};
  return `prompt=${u.promptTokenCount ?? "?"} candidates=${u.candidatesTokenCount ?? "?"} total=${u.totalTokenCount ?? "?"}`;
}

const models = await api("/models?pageSize=200");
const usable = models.models
  .filter((m) => (m.supportedGenerationMethods ?? []).includes("generateContent"))
  .map((m) => ({
    id: String(m.name).replace(/^models\//, ""),
    display: m.displayName,
    in: m.inputTokenLimit,
    out: m.outputTokenLimit,
  }));

console.log(`MODELS (${usable.length} generateContent)`);
for (const m of usable) {
  console.log(`  ${m.id.padEnd(38)} ${String(m.display ?? "").padEnd(24)} in=${m.in ?? "?"} out=${m.out ?? "?"}`);
}

const preferred = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
  "gemini-4-hydrogen",
  "gemini-4-carbon",
  "gemini-2.5-flash",
  "gemini-2.0-flash",
];
const model = preferred.find((id) => usable.some((m) => m.id === id)) ?? usable[0]?.id;
if (!model) throw new Error("No generateContent model available for this key");
console.log(`\nTEST MODEL: ${model}`);

const json = await api(`/models/${model}:generateContent`, {
  method: "POST",
  body: {
    systemInstruction: {
      parts: [{ text: "You are the research editor for BlackStudy, a study resource site." }],
    },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: "Give one evergreen article idea for Indian engineering students. Return title, angle, and three source types to check.",
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 400,
      responseMimeType: "application/json",
      responseSchema: {
        type: "object",
        properties: {
          title: { type: "string" },
          angle: { type: "string" },
          sourceTypes: { type: "array", items: { type: "string" } },
        },
        required: ["title", "angle", "sourceTypes"],
      },
    },
  },
});

const candidate = json.candidates?.[0];
console.log(`finishReason: ${candidate?.finishReason ?? "?"}`);
console.log(`usage: ${usage(json)}`);
const text = candidate?.content?.parts?.map((p) => p.text).filter(Boolean).join("") ?? "";
try {
  console.log(`json: ${JSON.stringify(JSON.parse(text)).slice(0, 600)}`);
} catch {
  console.log(`text: ${text.slice(0, 600)}`);
}

const count = await api(`/models/${model}:countTokens`, {
  method: "POST",
  body: { contents: [{ role: "user", parts: [{ text: "How do I pick a credible source?" }] }] },
});
console.log(`countTokens: ${count.totalTokens}`);

if (args.has("--ground")) {
  const grounded = await api(`/models/${model}:generateContent`, {
    method: "POST",
    body: {
      contents: [
        {
          role: "user",
          parts: [
            {
              text: "What did the University Grants Commission change about M.Tech credit requirements most recently? Answer in two sentences and name the official document.",
            },
          ],
        },
      ],
      tools: [{ google_search: {} }],
    },
  });
  const g = grounded.candidates?.[0];
  const gm = g?.groundingMetadata;
  console.log(`\nGROUNDING: finish=${g?.finishReason ?? "?"} usage=${usage(grounded)}`);
  console.log(`  sources: ${(gm?.groundingChunks ?? []).length}, queries: ${JSON.stringify(gm?.webSearchQueries ?? [])}`);
  for (const chunk of (gm?.groundingChunks ?? []).slice(0, 5)) {
    console.log(`  - ${chunk.web?.title ?? "?"} ${chunk.web?.uri ?? "?"}`);
  }
  console.log(`  answer: ${(g?.content?.parts ?? []).map((p) => p.text).join("").slice(0, 500)}`);
}

if (args.has("--embed")) {
  const embeddings = await api(`/models/gemini-embedding-001:embedContent`, {
    method: "POST",
    body: {
      model: "models/gemini-embedding-001",
      content: { parts: [{ text: "How to revise a 40-page chapter in 25 minutes" }] },
      taskType: "RETRIEVAL_DOCUMENT",
      outputDimensionality: 768,
    },
  });
  console.log(`\nEMBEDDING: dims=${embeddings.embedding?.values?.length ?? "?"} preview=${(embeddings.embedding?.values ?? []).slice(0, 5).map((n) => n.toFixed(0)).join(",")}`);
}
