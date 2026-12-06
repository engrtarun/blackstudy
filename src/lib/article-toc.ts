import { slugify } from "@/lib/utils";
import {
  markdownToTiptapDoc,
  parseTiptapJson,
  type TiptapDoc,
  type TiptapNode,
} from "@/lib/tiptap-doc";

export type ArticleHeading = {
  id: string;
  text: string;
  level: 2 | 3;
};

function readNodeText(node: TiptapNode): string {
  if (node.type === "text") return node.text;
  if ("content" in node && Array.isArray(node.content)) {
    return node.content.map(readNodeText).join("");
  }
  return "";
}

export function resolveArticleDoc(
  contentJson?: string | null,
  fallbackMarkdown = "",
): TiptapDoc {
  const parsed = parseTiptapJson(contentJson);
  if (parsed && parsed.content.length > 0) return parsed;
  return markdownToTiptapDoc(fallbackMarkdown);
}

/**
 * Produces deterministic anchor IDs paired one-to-one with headings rendered by TiptapRenderer.
 */
export function extractArticleToc(
  contentJson?: string | null,
  fallbackMarkdown = "",
): { doc: TiptapDoc; headings: ArticleHeading[]; idByIndex: string[] } {
  const doc = resolveArticleDoc(contentJson, fallbackMarkdown);
  const headings: ArticleHeading[] = [];
  const idByIndex: string[] = [];
  const seen = new Map<string, number>();

  for (let i = 0; i < doc.content.length; i += 1) {
    const node = doc.content[i];
    if (!node || node.type !== "heading") continue;
    const text = readNodeText(node).trim();
    if (!text) continue;
    const base = slugify(text) || `section-${headings.length + 1}`;
    const count = (seen.get(base) ?? 0) + 1;
    seen.set(base, count);
    const id = count === 1 ? base : `${base}-${count}`;
    idByIndex[i] = id;
    headings.push({
      id,
      text,
      level: node.attrs.level === 3 ? 3 : 2,
    });
  }

  return { doc, headings, idByIndex };
}
