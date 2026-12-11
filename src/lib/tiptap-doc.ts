import {
  classifyMediaUrl,
  matchImageLine,
  parseInline,
  sanitizeAudioSrc,
  sanitizeImageSrc,
  sanitizeLinkHref,
  sanitizeVideoFileSrc,
  sanitizeVideoSrc,
  type InlineNode,
} from "@/lib/article-markdown";

export type TiptapMark =
  | { type: "bold" }
  | { type: "italic" }
  | { type: "underline" }
  | { type: "strikethrough" }
  | { type: "highlight" }
  | { type: "code" }
  | { type: "link"; attrs: { href: string } };

export type TiptapNode =
  | { type: "doc"; content: TiptapNode[] }
  | { type: "text"; text: string; marks?: TiptapMark[] }
  | { type: "hardBreak" }
  | { type: "horizontalRule" }
  | { type: "heading"; attrs: { level: 1 | 2 | 3 }; content?: TiptapNode[] }
  | { type: "paragraph"; content?: TiptapNode[] }
  | { type: "blockquote"; content?: TiptapNode[] }
  | { type: "bulletList"; content?: TiptapNode[] }
  | { type: "orderedList"; content?: TiptapNode[] }
  | { type: "listItem"; content?: TiptapNode[] }
  | { type: "taskList"; content?: TiptapNode[] }
  | { type: "taskItem"; attrs: { checked: boolean }; content?: TiptapNode[] }
  | { type: "codeBlock"; attrs?: { language?: string }; content?: TiptapNode[] }
  | { type: "table"; content?: TiptapNode[] }
  | { type: "tableRow"; content?: TiptapNode[] }
  | { type: "tableHeader"; content?: TiptapNode[] }
  | { type: "tableCell"; content?: TiptapNode[] }
  | { type: "callout"; attrs: { tone: "note" | "tip" | "warn" }; content?: TiptapNode[] }
  | { type: "toggle"; attrs: { title: string }; content?: TiptapNode[] }
  | { type: "video"; attrs: { src: string } }
  | { type: "audio"; attrs: { src: string } }
  | { type: "videoFile"; attrs: { src: string } }
  | { type: "bookmark"; attrs: { href: string } }
  | { type: "toc" }
  | { type: "image"; attrs: { src: string; alt?: string; title?: string } };

export type TiptapDoc = Extract<TiptapNode, { type: "doc" }>;

function inlineNodesToTiptap(nodes: InlineNode[], marks: TiptapMark[] = []): TiptapNode[] {
  const out: TiptapNode[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case "text":
        if (node.value) {
          out.push(
            marks.length > 0
              ? { type: "text", text: node.value, marks: [...marks] }
              : { type: "text", text: node.value },
          );
        }
        break;
      case "strong":
        out.push(...inlineNodesToTiptap(node.children, [...marks, { type: "bold" }]));
        break;
      case "em":
        out.push(...inlineNodesToTiptap(node.children, [...marks, { type: "italic" }]));
        break;
      case "strikethrough":
        out.push(...inlineNodesToTiptap(node.children, [...marks, { type: "strikethrough" }]));
        break;
      case "highlight":
        out.push(...inlineNodesToTiptap(node.children, [...marks, { type: "highlight" }]));
        break;
      case "code":
        out.push({
          type: "text",
          text: node.value,
          marks: [...marks, { type: "code" }],
        });
        break;
      case "link":
        out.push({
          type: "text",
          text: node.label,
          marks: [...marks, { type: "link", attrs: { href: node.href } }],
        });
        break;
      case "image":
        out.push({
          type: "image",
          attrs: { src: node.src, alt: node.alt },
        });
        break;
    }
  }
  return out;
}

function splitTableCells(row: string) {
  const trimmed = row.trim().replace(/^\|/, "").replace(/\|$/, "");
  return trimmed.split("|").map((cell) => cell.trim());
}

/**
 * Converts Markdown (including GFM tables) into valid Tiptap JSON `doc` nodes so
 * articles written in Markdown or Tiptap share one canonical JSON format.
 */
export function markdownToTiptapDoc(source: string): TiptapDoc {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const content: TiptapNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i] ?? "";
    let trimmed = line.trim();

    // YouTube's "Embed" dialog copies a multi-line <iframe> snippet. Collapse
    // it into one line before matching, otherwise every attribute line becomes
    // a separate paragraph and the embed is lost.
    if (/^<iframe\b/i.test(trimmed) && !/<\/iframe>/i.test(trimmed)) {
      const joined: string[] = [trimmed];
      i += 1;
      while (i < lines.length) {
        const next = (lines[i] ?? "").trim();
        joined.push(next);
        i += 1;
        if (/<\/iframe>/i.test(next)) break;
      }
      trimmed = joined.join(" ").replace(/\s+/g, " ");
      const media = classifyMediaUrl(trimmed);
      if (media?.kind === "video") {
        content.push({ type: "video", attrs: { src: media.src } });
      }
      continue;
    }

    if (!trimmed) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith(":::toggle")) {
      const title = trimmed.slice(":::toggle".length).trim().slice(0, 160) || "Click to reveal answer";
      const innerLines: string[] = [];
      i += 1;
      while (i < lines.length && (lines[i] ?? "").trim() !== ":::") {
        innerLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      const nested = markdownToTiptapDoc(innerLines.join("\n")).content;
      content.push({
        type: "toggle",
        attrs: { title },
        content: nested.length > 0 ? nested : [{ type: "paragraph", content: [{ type: "text", text: "Details" }] }],
      });
      continue;
    }

    if (trimmed.startsWith(":::callout")) {
      const rawTone = trimmed.slice(":::callout".length).trim().toLowerCase();
      const tone: "note" | "tip" | "warn" =
        rawTone === "tip" ? "tip" : rawTone === "warn" || rawTone === "warning" ? "warn" : "note";
      const innerLines: string[] = [];
      i += 1;
      while (i < lines.length && (lines[i] ?? "").trim() !== ":::") {
        innerLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      const nested = markdownToTiptapDoc(innerLines.join("\n")).content;
      if (nested.length > 0) {
        content.push({ type: "callout", attrs: { tone }, content: nested });
      }
      continue;
    }

    // Table of contents: self-contained marker (no content of its own — the
    // renderer derives headings from the doc), so a lone `:::toc` is enough.
    if (trimmed === ":::toc" || trimmed.startsWith(":::toc ")) {
      content.push({ type: "toc" });
      i += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const language = trimmed.slice(3).trim().slice(0, 24);
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? "").trim().startsWith("```")) {
        codeLines.push(lines[i] ?? "");
        i += 1;
      }
      if (i < lines.length) i += 1;
      content.push({
        type: "codeBlock",
        attrs: language ? { language } : undefined,
        content: [{ type: "text", text: codeLines.join("\n") }],
      });
      continue;
    }

    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      content.push({ type: "horizontalRule" });
      i += 1;
      continue;
    }

    const imageMatch = matchImageLine(trimmed);
    if (imageMatch) {
      const src = sanitizeImageSrc(imageMatch[2] ?? "");
      if (src) {
        content.push({
          type: "image",
          attrs: {
            src,
            alt: imageMatch[1] ?? "",
            title: imageMatch[3] || imageMatch[1] || undefined,
          },
        });
        i += 1;
        continue;
      }
      // Rejected image URL (javascript:, data:, broken): drop the line and
      // keep advancing — falling through would leave `i` untouched forever.
      i += 1;
      continue;
    }

    // A line that is exactly one media URL (or a pasted YouTube/Vimeo iframe)
    // becomes a real embed: privacy-enhanced video, native audio/video player,
    // image/GIF, or a bookmark card for everything else.
    if (/^https?:\/\/\S+$/.test(trimmed) || /^<iframe\b/i.test(trimmed)) {
      const media = classifyMediaUrl(trimmed);
      if (media) {
        if (media.kind === "video") {
          content.push({ type: "video", attrs: { src: media.src } });
        } else if (media.kind === "audio") {
          content.push({ type: "audio", attrs: { src: media.src } });
        } else if (media.kind === "video-file") {
          content.push({ type: "videoFile", attrs: { src: media.src } });
        } else {
          content.push({ type: "image", attrs: { src: media.src, alt: "" } });
        }
        i += 1;
        continue;
      }
      const link = sanitizeLinkHref(trimmed);
      if (link) {
        content.push({ type: "bookmark", attrs: { href: link.href } });
        i += 1;
        continue;
      }
      // Unlinkable URL / unsupported iframe: skip the line so the paragraph
      // branch below never sees an unconsumable line.
      i += 1;
      continue;
    }

    // Markdown table: header row + separator row (| --- | --- |)
    if (
      trimmed.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lines[i + 1] ?? "")
    ) {
      const headerCells = splitTableCells(trimmed);
      const tableRows: TiptapNode[] = [
        {
          type: "tableRow",
          content: headerCells.map((cell) => ({
            type: "tableHeader",
            content: [{ type: "paragraph", content: inlineNodesToTiptap(parseInline(cell)) }],
          })),
        },
      ];
      i += 2;
      while (i < lines.length && (lines[i] ?? "").trim().includes("|")) {
        const rowCells = splitTableCells(lines[i] ?? "");
        tableRows.push({
          type: "tableRow",
          content: rowCells.map((cell) => ({
            type: "tableCell",
            content: [{ type: "paragraph", content: inlineNodesToTiptap(parseInline(cell)) }],
          })),
        });
        i += 1;
      }
      content.push({ type: "table", content: tableRows });
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1]!.length as 1 | 2 | 3;
      content.push({
        type: "heading",
        attrs: { level },
        content: inlineNodesToTiptap(parseInline(headingMatch[2]!.trim())),
      });
      i += 1;
      continue;
    }

    if (trimmed.startsWith(">")) {
      const alertHeader = trimmed.match(/^>\s*\[!(NOTE|TIP|IMPORTANT|WARNING)\]\s*(.*)$/i);
      if (alertHeader) {
        const tag = alertHeader[1]!.toUpperCase();
        const tone: "note" | "tip" | "warn" =
          tag === "TIP" ? "tip" : tag === "WARNING" ? "warn" : "note";
        const bodyLines: string[] = [];
        if (alertHeader[2]?.trim()) bodyLines.push(alertHeader[2].trim());
        i += 1;
        while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
          bodyLines.push((lines[i] ?? "").trim().replace(/^>\s?/, ""));
          i += 1;
        }
        const nested = markdownToTiptapDoc(bodyLines.join("\n")).content;
        if (nested.length > 0) {
          content.push({ type: "callout", attrs: { tone }, content: nested });
        }
        continue;
      }

      const quoteParagraphs: TiptapNode[] = [];
      while (i < lines.length && (lines[i] ?? "").trim().startsWith(">")) {
        const text = (lines[i] ?? "").trim().replace(/^>\s?/, "");
        if (text) {
          quoteParagraphs.push({
            type: "paragraph",
            content: inlineNodesToTiptap(parseInline(text)),
          });
        }
        i += 1;
      }
      if (quoteParagraphs.length > 0) {
        content.push({ type: "blockquote", content: quoteParagraphs });
      }
      continue;
    }

    // GFM/Notion to-do items (`- [ ] open`, `- [x] done`) are matched before
    // the plain bullet branch, which would otherwise swallow the `[ ]` markers.
    if (/^[-*+]\s+\[([ xX])\]/.test(trimmed)) {
      const items: TiptapNode[] = [];
      while (i < lines.length) {
        const match = /^[-*+]\s+\[([ xX])\]\s*(.*)$/.exec((lines[i] ?? "").trim());
        if (!match) break;
        items.push({
          type: "taskItem",
          attrs: { checked: (match[1] ?? " ").toLowerCase() === "x" },
          content: [
            { type: "paragraph", content: inlineNodesToTiptap(parseInline(match[2] ?? "")) },
          ],
        });
        i += 1;
      }
      content.push({ type: "taskList", content: items });
      continue;
    }

    if (/^[-*+]\s+/.test(trimmed)) {
      const items: TiptapNode[] = [];
      while (i < lines.length && /^[-*+]\s+/.test((lines[i] ?? "").trim())) {
        const text = (lines[i] ?? "").trim().replace(/^[-*+]\s+/, "");
        items.push({
          type: "listItem",
          content: [{ type: "paragraph", content: inlineNodesToTiptap(parseInline(text)) }],
        });
        i += 1;
      }
      content.push({ type: "bulletList", content: items });
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const items: TiptapNode[] = [];
      while (i < lines.length && /^\d+\.\s+/.test((lines[i] ?? "").trim())) {
        const text = (lines[i] ?? "").trim().replace(/^\d+\.\s+/, "");
        items.push({
          type: "listItem",
          content: [{ type: "paragraph", content: inlineNodesToTiptap(parseInline(text)) }],
        });
        i += 1;
      }
      content.push({ type: "orderedList", content: items });
      continue;
    }

    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = (lines[i] ?? "").trim();
      if (
        !cur ||
        cur.startsWith("```") ||
        cur.startsWith(":::") ||
        /^#{1,3}\s+/.test(cur) ||
        cur.startsWith(">") ||
        /^[-*+]\s+/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        Boolean(matchImageLine(cur)) ||
        /^https?:\/\/\S+$/.test(cur) ||
        /^<iframe\b/i.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      i += 1;
    }
    if (paraLines.length > 0) {
      content.push({
        type: "paragraph",
        content: inlineNodesToTiptap(parseInline(paraLines.join(" "))),
      });
    } else {
      // Progress guarantee: the line matched no branch (e.g. an unknown
      // `:::marker`), so skip it. Without this the outer loop never advances
      // `i` and markdownToTiptapDoc blocks the event loop forever.
      i += 1;
    }
  }

  return { type: "doc", content };
}

function sanitizeMarks(rawMarks: unknown): TiptapMark[] | undefined {
  if (!Array.isArray(rawMarks)) return undefined;
  const safe: TiptapMark[] = [];
  for (const item of rawMarks) {
    if (!item || typeof item !== "object") continue;
    const mark = item as { type?: unknown; attrs?: { href?: unknown } };
    if (
      mark.type === "bold" ||
      mark.type === "italic" ||
      mark.type === "underline" ||
      mark.type === "strikethrough" ||
      mark.type === "highlight" ||
      mark.type === "code"
    ) {
      safe.push({ type: mark.type });
    } else if (mark.type === "link" && typeof mark.attrs?.href === "string") {
      const valid = sanitizeLinkHref(mark.attrs.href);
      if (valid) safe.push({ type: "link", attrs: { href: valid.href } });
    }
  }
  return safe.length > 0 ? safe : undefined;
}

function sanitizeNode(raw: unknown, depth = 0): TiptapNode | null {
  if (!raw || typeof raw !== "object" || depth > 12) return null;
  const node = raw as {
    type?: unknown;
    text?: unknown;
    marks?: unknown;
    attrs?: Record<string, unknown>;
    content?: unknown;
  };
  const children = Array.isArray(node.content)
    ? node.content.map((c) => sanitizeNode(c, depth + 1)).filter((c): c is TiptapNode => c !== null)
    : undefined;

  switch (node.type) {
    case "doc":
      return { type: "doc", content: children ?? [] };
    case "text":
      if (typeof node.text !== "string") return null;
      return { type: "text", text: node.text, marks: sanitizeMarks(node.marks) };
    case "hardBreak":
      return { type: "hardBreak" };
    case "horizontalRule":
      return { type: "horizontalRule" };
    case "heading": {
      const lvl = Number(node.attrs?.level);
      const level: 1 | 2 | 3 = lvl === 1 ? 1 : lvl === 3 ? 3 : 2;
      return { type: "heading", attrs: { level }, content: children };
    }
    case "paragraph":
      return { type: "paragraph", content: children };
    case "blockquote":
      return { type: "blockquote", content: children };
    case "bulletList":
      return { type: "bulletList", content: children };
    case "orderedList":
      return { type: "orderedList", content: children };
    case "listItem":
      return { type: "listItem", content: children };
    case "taskList":
      return { type: "taskList", content: children };
    case "taskItem":
      return {
        type: "taskItem",
        attrs: { checked: node.attrs?.checked === true },
        content: children,
      };
    case "codeBlock": {
      const lang =
        typeof node.attrs?.language === "string" ? node.attrs.language.slice(0, 24) : undefined;
      return {
        type: "codeBlock",
        attrs: lang ? { language: lang } : undefined,
        content: children,
      };
    }
    case "table":
      return { type: "table", content: children };
    case "tableRow":
      return { type: "tableRow", content: children };
    case "tableHeader":
      return { type: "tableHeader", content: children };
    case "tableCell":
      return { type: "tableCell", content: children };
    case "callout": {
      const t = node.attrs?.tone;
      const tone: "note" | "tip" | "warn" = t === "tip" ? "tip" : t === "warn" ? "warn" : "note";
      return { type: "callout", attrs: { tone }, content: children };
    }
    case "toggle": {
      const rawTitle = typeof node.attrs?.title === "string" ? node.attrs.title.trim().slice(0, 160) : "";
      return {
        type: "toggle",
        attrs: { title: rawTitle || "Details" },
        content: children,
      };
    }
    case "video": {
      // Re-derive the embed src from the stored URL — never trust it raw.
      const rawSrc = typeof node.attrs?.src === "string" ? node.attrs.src : "";
      const src = sanitizeVideoSrc(rawSrc);
      if (!src) return null;
      return { type: "video", attrs: { src } };
    }
    case "audio": {
      const rawSrc = typeof node.attrs?.src === "string" ? node.attrs.src : "";
      const src = sanitizeAudioSrc(rawSrc);
      if (!src) return null;
      return { type: "audio", attrs: { src } };
    }
    case "videoFile": {
      const rawSrc = typeof node.attrs?.src === "string" ? node.attrs.src : "";
      const src = sanitizeVideoFileSrc(rawSrc);
      if (!src) return null;
      return { type: "videoFile", attrs: { src } };
    }
    case "bookmark": {
      const rawHref = typeof node.attrs?.href === "string" ? node.attrs.href : "";
      const link = sanitizeLinkHref(rawHref);
      if (!link) return null;
      return { type: "bookmark", attrs: { href: link.href } };
    }
    case "toc":
      return { type: "toc" };
    case "image": {
      const rawSrc = typeof node.attrs?.src === "string" ? node.attrs.src : "";
      const src = sanitizeImageSrc(rawSrc);
      if (!src) return null;
      return {
        type: "image",
        attrs: {
          src,
          alt: typeof node.attrs?.alt === "string" ? node.attrs.alt.slice(0, 200) : undefined,
          title: typeof node.attrs?.title === "string" ? node.attrs.title.slice(0, 200) : undefined,
        },
      };
    }
    default:
      return null;
  }
}

export function parseTiptapJson(raw: string | null | undefined): TiptapDoc | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    const sanitized = sanitizeNode(parsed, 0);
    return sanitized?.type === "doc" ? sanitized : null;
  } catch {
    return null;
  }
}

export function tiptapDocToPlainText(node: TiptapNode): string {
  if (node.type === "text") return node.text;
  if (node.type === "hardBreak") return "\n";
  if (node.type === "toggle") {
    const inner = (node.content ?? []).map(tiptapDocToPlainText).join(" ");
    return `${node.attrs.title}: ${inner}`;
  }
  if ("content" in node && Array.isArray(node.content)) {
    return node.content.map(tiptapDocToPlainText).join(node.type === "paragraph" || node.type === "heading" ? "\n" : " ");
  }
  return "";
}
