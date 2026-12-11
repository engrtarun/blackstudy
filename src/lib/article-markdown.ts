/**
 * Safe, dependency-free Markdown parser for BlackStudy community articles.
 * Produces structured AST blocks/inlines without raw HTML sinks, neutralizing
 * stored XSS by design.
 */

export type InlineNode =
  | { type: "text"; value: string }
  | { type: "strong"; children: InlineNode[] }
  | { type: "em"; children: InlineNode[] }
  | { type: "strikethrough"; children: InlineNode[] }
  | { type: "highlight"; children: InlineNode[] }
  | { type: "code"; value: string }
  | { type: "link"; label: string; href: string; external: boolean }
  | { type: "image"; alt: string; src: string };

export type BlockNode =
  | { type: "heading"; level: 1 | 2 | 3; children: InlineNode[] }
  | { type: "paragraph"; children: InlineNode[] }
  | { type: "blockquote"; lines: InlineNode[][] }
  | { type: "list"; ordered: boolean; items: InlineNode[][] }
  | { type: "code"; language: string; code: string }
  | { type: "image"; alt: string; src: string; caption?: string }
  | { type: "hr" };

// Wikimedia/Commons filenames routinely contain parentheses ("Foo_(bar).jpg"),
// so the URL group accepts one level of balanced parentheses instead of
// stopping at the first ")".
const MARKDOWN_IMAGE_RE =
  /^!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"([^"]*)")?\)/;

const MARKDOWN_IMAGE_LINE_RE =
  /^!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"([^"]*)")?\)$/;

/** Matches a standalone `![alt](url "caption")` line, parentheses included. */
export function matchImageLine(line: string): RegExpMatchArray | null {
  return line.match(MARKDOWN_IMAGE_LINE_RE);
}

export function sanitizeLinkHref(raw: string): { href: string; external: boolean } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
    return { href: trimmed, external: false };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      if (parsed.username || parsed.password) return null;
      return { href: parsed.toString(), external: true };
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeImageSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\/api\/media\/[0-9a-f-]{36}$/i.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (
      (parsed.protocol === "https:" || parsed.protocol === "http:") &&
      !parsed.username &&
      !parsed.password
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Whitelists a pasted video URL and returns the privacy-enhanced embed src.
 * Only YouTube and Vimeo are accepted; everything else (arbitrary hosts,
 * credentials, non-http protocols) returns null so no raw src is ever trusted.
 */
export function sanitizeVideoSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

  // YouTube: watch, youtu.be, shorts, live and existing embed URLs.
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtube-nocookie.com" || host === "youtu.be") {
    let id = "";
    if (host === "youtu.be") {
      id = parsed.pathname.split("/")[1] ?? "";
    } else if (parsed.pathname === "/watch") {
      id = parsed.searchParams.get("v") ?? "";
    } else if (parsed.pathname.startsWith("/embed/")) {
      id = parsed.pathname.slice("/embed/".length);
    } else if (parsed.pathname.startsWith("/shorts/")) {
      id = parsed.pathname.slice("/shorts/".length);
    } else if (parsed.pathname.startsWith("/live/")) {
      id = parsed.pathname.slice("/live/".length);
    }
    id = (id.split(/[?&#/]/)[0] ?? "").trim();
    if (/^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      // playsinline keeps iOS from hijacking the article with fullscreen
      // playback; rel=0 limits end-screen suggestions to the same channel.
      return `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&rel=0`;
    }
    return null;
  }

  // Vimeo: vimeo.com/<id> and player.vimeo.com/video/<id>.
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const segments = parsed.pathname.split("/").filter(Boolean);
    const id = segments[segments.length - 1] ?? "";
    if (/^\d{5,12}$/.test(id)) {
      return `https://player.vimeo.com/video/${id}`;
    }
    return null;
  }

  return null;
}

const AUDIO_URL_EXTENSIONS = new Set([
  "mp3",
  "m4a",
  "aac",
  "ogg",
  "oga",
  "opus",
  "wav",
  "flac",
  "weba",
]);

const VIDEO_FILE_URL_EXTENSIONS = new Set(["mp4", "webm", "ogv", "mov", "m4v"]);

// SVG is deliberately excluded: the editor never uploads it, and bare-URL
// auto-embedding should not turn arbitrary vector files into article images.
const IMAGE_URL_EXTENSIONS = new Set(["jpg", "jpeg", "png", "webp", "gif", "avif", "bmp"]);

function urlFileExtension(parsed: URL): string {
  const segment = parsed.pathname.split("/").pop() ?? "";
  const dot = segment.lastIndexOf(".");
  if (dot < 0 || dot === segment.length - 1) return "";
  return segment.slice(dot + 1).toLowerCase();
}

function sanitizeMediaFileSrc(raw: string, extensions: Set<string>): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password) return null;
  if (!extensions.has(urlFileExtension(parsed))) return null;
  return parsed.toString();
}

/** Whitelists direct audio files (mp3/m4a/ogg/wav/…) for a native player. */
export function sanitizeAudioSrc(raw: string): string | null {
  return sanitizeMediaFileSrc(raw, AUDIO_URL_EXTENSIONS);
}

/** Whitelists direct video files (mp4/webm/…) for a native player. */
export function sanitizeVideoFileSrc(raw: string): string | null {
  return sanitizeMediaFileSrc(raw, VIDEO_FILE_URL_EXTENSIONS);
}

/** Whitelists direct image/GIF files; used only for bare-URL auto-embedding. */
export function sanitizeImageFileSrc(raw: string): string | null {
  return sanitizeMediaFileSrc(raw, IMAGE_URL_EXTENSIONS);
}

/**
 * Pulls the `src` out of a pasted `<iframe>` embed snippet. YouTube's "Embed"
 * button copies a full iframe tag, and writers paste it verbatim.
 */
export function extractIframeSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!/^<iframe\b/i.test(trimmed)) return null;
  const match = trimmed.match(/\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  const src = (match?.[1] ?? match?.[2] ?? "").trim();
  return src || null;
}

export type MediaUrlKind = "video" | "audio" | "video-file" | "image";

/**
 * Classifies a bare URL (or a pasted iframe snippet) into the embed it should
 * become. Order matters: YouTube/Vimeo embeds win over file extensions, and an
 * unknown URL returns null so callers can fall back to a bookmark card.
 */
export function classifyMediaUrl(raw: string): { kind: MediaUrlKind; src: string } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = extractIframeSrc(trimmed) ?? trimmed;

  const video = sanitizeVideoSrc(candidate);
  if (video) return { kind: "video", src: video };

  const audio = sanitizeAudioSrc(candidate);
  if (audio) return { kind: "audio", src: audio };

  const videoFile = sanitizeVideoFileSrc(candidate);
  if (videoFile) return { kind: "video-file", src: videoFile };

  const image = sanitizeImageFileSrc(candidate);
  if (image) return { kind: "image", src: image };

  return null;
}

export function parseInline(input: string, depth = 0): InlineNode[] {
  if (!input) return [];
  if (depth > 4) return [{ type: "text", value: input }];

  const nodes: InlineNode[] = [];
  let cursor = 0;

  const pushText = (text: string) => {
    if (!text) return;
    const last = nodes[nodes.length - 1];
    if (last && last.type === "text") {
      last.value += text;
    } else {
      nodes.push({ type: "text", value: text });
    }
  };

  while (cursor < input.length) {
    const rest = input.slice(cursor);

    // Inline code: `code`
    if (rest.startsWith("`")) {
      const end = rest.indexOf("`", 1);
      if (end > 1) {
        nodes.push({ type: "code", value: rest.slice(1, end) });
        cursor += end + 1;
        continue;
      }
    }

    // Inline image: ![alt](url)
    if (rest.startsWith("![")) {
      const match = rest.match(MARKDOWN_IMAGE_RE);
      if (match) {
        const src = sanitizeImageSrc(match[2] ?? "");
        if (src) {
          nodes.push({ type: "image", alt: match[1] ?? "", src });
          cursor += match[0].length;
          continue;
        }
      }
    }

    // Link: [label](url)
    if (rest.startsWith("[")) {
      const match = rest.match(/^\[([^\]]+)\]\(([^)\s]+)\)/);
      if (match) {
        const safe = sanitizeLinkHref(match[2] ?? "");
        if (safe) {
          nodes.push({
            type: "link",
            label: match[1] ?? safe.href,
            href: safe.href,
            external: safe.external,
          });
          cursor += match[0].length;
          continue;
        }
      }
    }

    // Bold: **text** or __text__
    if (rest.startsWith("**") || rest.startsWith("__")) {
      const marker = rest.slice(0, 2);
      const end = rest.indexOf(marker, 2);
      if (end > 2) {
        nodes.push({
          type: "strong",
          children: parseInline(rest.slice(2, end), depth + 1),
        });
        cursor += end + 2;
        continue;
      }
    }

    // Strikethrough: ~~text~~
    if (rest.startsWith("~~")) {
      const end = rest.indexOf("~~", 2);
      if (end > 2) {
        nodes.push({
          type: "strikethrough",
          children: parseInline(rest.slice(2, end), depth + 1),
        });
        cursor += end + 2;
        continue;
      }
    }

    // Highlight: ==text==
    if (rest.startsWith("==")) {
      const end = rest.indexOf("==", 2);
      if (end > 2) {
        nodes.push({
          type: "highlight",
          children: parseInline(rest.slice(2, end), depth + 1),
        });
        cursor += end + 2;
        continue;
      }
    }

    // Italic: *text* or _text_
    if ((rest.startsWith("*") || rest.startsWith("_")) && !rest.startsWith("**") && !rest.startsWith("__")) {
      const marker = rest[0]!;
      const end = rest.indexOf(marker, 1);
      if (end > 1) {
        nodes.push({
          type: "em",
          children: parseInline(rest.slice(1, end), depth + 1),
        });
        cursor += end + 1;
        continue;
      }
    }

    // Bare URL: https://... or http://...
    if (rest.startsWith("https://") || rest.startsWith("http://")) {
      const urlMatch = rest.match(/^https?:\/\/[^\s<>()]+/);
      if (urlMatch) {
        const rawUrl = urlMatch[0].replace(/[.,!?;:]+$/, "");
        const safe = sanitizeLinkHref(rawUrl);
        if (safe) {
          nodes.push({
            type: "link",
            label: rawUrl,
            href: safe.href,
            external: true,
          });
          cursor += rawUrl.length;
          continue;
        }
      }
    }

    // Advance one character (or up to next special token) so scanning stays fast.
    const nextSpecial = rest.slice(1).search(/[`!*_[\]=~]|https?:\/\//);
    if (nextSpecial === -1) {
      pushText(rest);
      break;
    }
    pushText(rest.slice(0, nextSpecial + 1));
    cursor += nextSpecial + 1;
  }

  return nodes;
}

export function parseArticleMarkdown(source: string): BlockNode[] {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const blocks: BlockNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim().slice(0, 24);
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: "code", language, code: codeLines.join("\n") });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: "hr" });
      i += 1;
      continue;
    }

    // Standalone image or GIF line: ![alt](url "optional caption")
    const imageMatch = matchImageLine(trimmed);
    if (imageMatch) {
      const src = sanitizeImageSrc(imageMatch[2] ?? "");
      if (src) {
        blocks.push({
          type: "image",
          alt: imageMatch[1] ?? "",
          src,
          caption: imageMatch[3] || imageMatch[1] || undefined,
        });
        i += 1;
        continue;
      }
    }

    // Headings (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1]!.length as 1 | 2 | 3;
      blocks.push({
        type: "heading",
        level,
        children: parseInline(headingMatch[2]!.trim()),
      });
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith(">")) {
      const quoteLines: InlineNode[][] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        const text = (lines[i] ?? "").trim().replace(/^>\s?/, "");
        if (text) quoteLines.push(parseInline(text));
        i += 1;
      }
      if (quoteLines.length > 0) {
        blocks.push({ type: "blockquote", lines: quoteLines });
      }
      continue;
    }

    // Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: InlineNode[][] = [];
      while (i < lines.length && /^[-*+]\s+/.test((lines[i] ?? "").trim())) {
        const text = (lines[i] ?? "").trim().replace(/^[-*+]\s+/, "");
        items.push(parseInline(text));
        i += 1;
      }
      blocks.push({ type: "list", ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: InlineNode[][] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        const text = (lines[i] ?? "").trim().replace(/^\d+\.\s+/, "");
        items.push(parseInline(text));
        i += 1;
      }
      blocks.push({ type: "list", ordered: true, items });
      continue;
    }

    // Paragraph (coalesce contiguous non-special lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = (lines[i] ?? "").trim();
      if (
        !cur ||
        cur.startsWith("```") ||
        /^#{1,3}\s+/.test(cur) ||
        cur.startsWith(">") ||
        /^[-*+]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        Boolean(matchImageLine(cur))
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: "paragraph",
        children: parseInline(paraLines.join(" ")),
      });
    }
  }

  return blocks;
}

export function plainTextExcerpt(markdown: string, maxLength = 200) {
  const cleaned = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/!\[[^\]]*\]\((?:[^()]|\([^()]*\))*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[-*+]\s*\[[ xX]\]\s*/gm, " ")
    .replace(/==/g, " ")
    .replace(/[*_`>~-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}
