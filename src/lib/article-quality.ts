/**
 * Editorial gate for AI-written study guides.
 *
 * These are deterministic text checks, not a model: BlackStudy's ₹0 budget
 * rules out paid linting APIs, and the failure modes we actually see from
 * LLM drafts are mechanical anyway — thin drafts, missing structure, stock
 * openers, placeholder text, emoji walls. The rules mirror skills/no-ai-slop:
 * concrete beats generic, structure beats vibes, no hype vocabulary.
 *
 * Draft saves get warnings (the writer can fix them); publishing is blocked
 * only on `block`-level issues so a good-but-quirky article never gets stuck.
 */

export type QualityIssue = {
  level: "block" | "warn";
  rule: string;
  message: string;
};

/** Stock LLM phrasing that reads as slop in a student-facing study guide. */
const BANNED_PHRASES: string[] = [
  "in today's fast-paced world",
  "in today's digital age",
  "in today's interconnected world",
  "in the ever-evolving world",
  "in the realm of",
  "the landscape of",
  "a tapestry of",
  "delve into",
  "delves into",
  "dive deep into",
  "unlock the power",
  "unleash the power",
  "unlock the potential",
  "game-changer",
  "game changer",
  "cutting-edge",
  "revolutionize the way",
  "seamlessly",
  "effortlessly",
  "supercharge",
  "elevate your learning",
  "it's important to note that",
  "it is important to note that",
  "needless to say",
  "at the end of the day",
  "a testament to",
  "in this article, we will",
  "in this guide, we will",
  "let's embark",
  "embark on a journey",
  "look no further",
  "the bottom line is",
  "rest assured",
  "leverage the power of",
];

const PLACEHOLDER_PATTERNS: RegExp[] = [
  /lorem ipsum/i,
  /\bas an ai\b/i,
  /\bi hope this (article|guide|helps)\b/i,
  /\b\[?placeholder\]?\b/i,
  /\bTODO:/,
  /\bcoming soon\b/,
];

const HEADING_PATTERN = /^#{2,4}\s+\S/m;
const EMOJI_PATTERN = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu;

function countWords(text: string) {
  const cleaned = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/https?:\/\/\S+/g, " ")
    .replace(/[#*_>`~-]/g, " ");
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function countOccurrences(haystack: string, needle: string) {
  let count = 0;
  let index = haystack.indexOf(needle);
  while (index !== -1) {
    count += 1;
    index = haystack.indexOf(needle, index + needle.length);
  }
  return count;
}

function repeatedSentences(content: string): string | null {
  const seen = new Map<string, number>();
  for (const raw of content.split(/[.!?]\s+/)) {
    const normalized = raw.replace(/\s+/g, " ").trim().toLowerCase();
    if (normalized.length < 50) continue;
    const next = (seen.get(normalized) ?? 0) + 1;
    seen.set(normalized, next);
    if (next >= 3) return raw.trim().slice(0, 80);
  }
  return null;
}

export function checkArticleQuality(input: { title: string; content: string }): QualityIssue[] {
  const issues: QualityIssue[] = [];
  const title = input.title.trim();
  const content = input.content;
  const lower = content.toLowerCase();

  const words = countWords(content);
  if (words < 300) {
    issues.push({
      level: "block",
      rule: "length",
      message: `The body is ${words} words. A study guide needs at least 300 — add worked examples, steps, or a worked-out problem.`,
    });
  } else if (words < 450) {
    issues.push({
      level: "warn",
      rule: "length",
      message: `The body is ${words} words. Around 450+ reads as a complete guide rather than a note.`,
    });
  }

  if (!HEADING_PATTERN.test(content)) {
    issues.push({
      level: "block",
      rule: "structure",
      message: "Add at least two '## ' section headings so readers can scan the guide.",
    });
  }

  let bannedHits = 0;
  for (const phrase of BANNED_PHRASES) {
    bannedHits += countOccurrences(lower, phrase);
  }
  if (bannedHits >= 2) {
    issues.push({
      level: "block",
      rule: "stock-phrasing",
      message: `${bannedHits} stock phrases found (for example "delve into", "in today's fast-paced world"). Rewrite in plain student language: name the actual concept, syllabus unit, or exam question.`,
    });
  } else if (bannedHits === 1) {
    issues.push({
      level: "warn",
      rule: "stock-phrasing",
      message: 'One stock phrase detected ("delve", "unlock", "game-changer" family). Swap it for the concrete thing you mean.',
    });
  }

  for (const pattern of PLACEHOLDER_PATTERNS) {
    if (pattern.test(content)) {
      issues.push({
        level: "block",
        rule: "placeholder",
        message: `Placeholder or assistant-speak text detected (${pattern.source}). Remove it before publishing.`,
      });
      break;
    }
  }

  if (EMOJI_PATTERN.test(title)) {
    issues.push({
      level: "block",
      rule: "title-emoji",
      message: "No emoji in titles. Use the subject name or the exam question instead.",
    });
  }
  if (title.includes("!")) {
    issues.push({
      level: "block",
      rule: "title-exclamation",
      message: "No exclamation marks in titles. State what the guide covers.",
    });
  }
  const titleWords = title.split(/\s+/).filter(Boolean).length;
  if (titleWords > 14) {
    issues.push({
      level: "warn",
      rule: "title-length",
      message: `The title is ${titleWords} words. Under 14 reads sharper in lists and search results.`,
    });
  }

  const emojiInBody = content.match(EMOJI_PATTERN)?.length ?? 0;
  if (emojiInBody > 25) {
    issues.push({
      level: "block",
      rule: "emoji",
      message: `${emojiInBody} emoji in the body. Keep it under 10; this is a study guide, not a chat reply.`,
    });
  } else if (emojiInBody > 10) {
    issues.push({
      level: "warn",
      rule: "emoji",
      message: `${emojiInBody} emoji in the body. Trim to what genuinely labels a step.`,
    });
  }

  const emDashes = (content.match(/—/g) ?? []).length;
  if (emDashes > 8) {
    issues.push({
      level: "warn",
      rule: "em-dash",
      message: `${emDashes} em dashes. Short sentences beat dash chains; split a few.`,
    });
  }

  const repeat = repeatedSentences(content);
  if (repeat) {
    issues.push({
      level: "block",
      rule: "repetition",
      message: `The same sentence appears three times: "${repeat}…". Deduplicate.`,
    });
  }

  return issues;
}

export function qualityBlocks(issues: QualityIssue[]) {
  return issues.filter((issue) => issue.level === "block");
}

export function qualityWarnings(issues: QualityIssue[]) {
  return issues.filter((issue) => issue.level === "warn");
}
