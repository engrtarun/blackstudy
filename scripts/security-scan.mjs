#!/usr/bin/env node
/**
 * Static security checks that do not need a database or a browser.
 * This is a tripwire, not a full SAST tool. It fails the build on patterns
 * that have no legitimate use in this codebase.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();
// `skills/` is vendored third-party content (see skills/registry.json) — it
// belongs in the tripwire, not outside it. Markdown is covered by the manual
// SEC-7.6 review because these rules only understand executable formats.
const scanRoots = ["src", "scripts", ".github", "skills", "next.config.ts", "wrangler.jsonc"];
const skip = new Set(["node_modules", ".next", ".open-next", ".wrangler", ".git", "dist"]);

const failures = [];
const warnings = [];

const files = [];
function walk(path) {
  let info;
  try {
    info = statSync(path);
  } catch {
    return;
  }
  if (info.isDirectory()) {
    for (const entry of readdirSync(path)) {
      if (!skip.has(entry)) walk(join(path, entry));
    }
    return;
  }
  if (/\.(ts|tsx|js|mjs|cjs|json|jsonc|yml|yaml|sql)$/.test(path)) files.push(path);
}
for (const entry of scanRoots) walk(join(root, entry));
// The scanner contains the patterns it looks for; scanning itself is noise.
const self = join(root, "scripts", "security-scan.mjs");
for (let i = files.length - 1; i >= 0; i -= 1) {
  if (files[i] === self) files.splice(i, 1);
}

const rules = [
  { id: "raw-html", re: /dangerouslySetInnerHTML|\binnerHTML\b/, message: "Raw HTML sink found" },
  { id: "dynamic-code", re: /\beval\s*\(|new Function\s*\(/, message: "Dynamic code execution" },
  { id: "raw-sql", re: /sql\.raw\s*\(/, message: "Raw SQL builder — use parameters" },
  { id: "wildcard-cors", re: /Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*/i, message: "Wildcard CORS" },
  { id: "private-key", re: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/, message: "Private key material" },
  { id: "github-token", re: /\b(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,})\b/, message: "GitHub token" },
  { id: "aws-key", re: /\bAKIA[0-9A-Z]{16}\b/, message: "AWS access key" },
  { id: "stripe-key", re: /\bsk_(live|test)_[A-Za-z0-9]{16,}\b/, message: "Stripe secret key" },
  { id: "assigned-secret", re: /\b(password|secret|token|api[_-]?key)\s*[:=]\s*["'][^"'\s]{12,}["']/i, message: "Possible hardcoded credential" },
];

const intentionalFindings = {
  // This extractor writes a local reference artifact; it does not render extracted HTML in the app.
  "raw-html": new Set(["skills/web-ui-extractor/scripts/extract-ui.mjs"]),
  // Public read-only endpoints, OAuth discovery documents and the Creator MCP
  // plane. The Creator endpoints authenticate with a bearer header, never a
  // cookie, so `*` cannot ride an ambient session; browsers must be allowed to
  // call them for the OAuth redirect and Streamable HTTP transport to work.
  "wildcard-cors": new Set([
    "src/app/api/v1/skills/[slug]/route.ts",
    "src/app/mcp/route.ts",
    "src/app/mcp/creator/route.ts",
    "src/app/mcp/creator/register/route.ts",
    "src/app/mcp/creator/revoke/route.ts",
    "src/app/mcp/creator/token/route.ts",
    "src/app/.well-known/oauth-authorization-server/route.ts",
    "src/app/.well-known/openid-configuration/route.ts",
    "src/app/.well-known/oauth-protected-resource/route.ts",
    "src/app/.well-known/oauth-protected-resource/mcp/creator/route.ts",
    "src/app/openapi.json/route.ts",
    "src/lib/api/response.ts",
    "src/lib/mcp/protocol.ts",
  ]),
};

const allowedEnv = new Set(["NEXT_PUBLIC_SITE_URL"]);

for (const file of files) {
  const rel = relative(root, file).replace(/\\/g, "/");
  const text = readFileSync(file, "utf8");
  for (const rule of rules) {
    const match = text.match(rule.re);
    if (match && !intentionalFindings[rule.id]?.has(rel)) {
      failures.push(`${rel}: ${rule.message} (${rule.id})`);
    }
  }
  const publicEnv = text.matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g);
  for (const match of publicEnv) {
    if (!allowedEnv.has(match[0])) {
      warnings.push(`${rel}: ${match[0]} is public — confirm it is not a secret`);
    }
  }
  if (
    /x-forwarded-for/i.test(text) &&
    rel.startsWith("src") &&
    !/cf-connecting-ip/i.test(text)
  ) {
    warnings.push(
      `${rel}: X-Forwarded-For referenced without cf-connecting-ip — only use it as a documented proxy fallback`,
    );
  }
}

const gitignore = readFileSync(join(root, ".gitignore"), "utf8");
for (const required of [".env", ".dev.vars", "AUDIT.md"]) {
  if (!gitignore.includes(required)) failures.push(`.gitignore is missing ${required}`);
}
if (/^\.env$/m.test(gitignore)) {
  // The block is intentional; real values are ignored and examples are allowed.
}

const report = () => {
  console.log(`security-scan: ${files.length} files checked`);
  for (const warning of warnings) console.log(`WARN  ${warning}`);
  for (const failure of failures) console.error(`FAIL  ${failure}`);
  if (failures.length) {
    console.error(`security-scan: ${failures.length} blocking issue(s)`);
    process.exit(1);
  }
  console.log("security-scan: passed");
};
report();
