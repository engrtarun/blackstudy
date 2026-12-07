import { writeFileSync } from "node:fs";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36 BlackStudyBot/1.0";

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", mdash: "—", ndash: "–",
  hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”",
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

const [url, out] = process.argv.slice(2);
if (!url) {
  console.error("usage: bun scripts/research/fetch-text.mjs <url> [out.txt]");
  process.exit(1);
}
const response = await fetch(url, {
  headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml" },
  redirect: "follow",
  signal: AbortSignal.timeout(30_000),
});
if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
const text = htmlToText(await response.text());
if (out) {
  writeFileSync(out, text, "utf8");
  console.log(`${response.status} ${text.length} chars -> ${out}`);
} else {
  console.log(text);
}
