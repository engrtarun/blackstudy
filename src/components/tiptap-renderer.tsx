import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { extractArticleToc } from "@/lib/article-toc";
import { sanitizeLinkHref } from "@/lib/article-markdown";
import { type TiptapMark, type TiptapNode } from "@/lib/tiptap-doc";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { CodeBlock } from "@/components/article/code-block";

function applyMarks(text: string, marks: TiptapMark[] | undefined, key: string): React.ReactNode {
  let element: React.ReactNode = text;
  if (!marks || marks.length === 0) return element;

  for (let i = 0; i < marks.length; i += 1) {
    const mark = marks[i]!;
    switch (mark.type) {
      case "bold":
        element = <strong key={`${key}-b-${i}`}>{element}</strong>;
        break;
      case "italic":
        element = <em key={`${key}-i-${i}`}>{element}</em>;
        break;
      case "underline":
        element = (
          <u key={`${key}-u-${i}`} className="decoration-lime/60 underline-offset-4">
            {element}
          </u>
        );
        break;
      case "code":
        element = (
          <code
            key={`${key}-c-${i}`}
            className="rounded-xs border border-line bg-forest px-1.5 py-0.5 font-mono text-[0.875em] text-paper"
          >
            {element}
          </code>
        );
        break;
      case "link": {
        const valid = sanitizeLinkHref(mark.attrs.href);
        if (!valid) break;
        if (!valid.external) {
          element = (
            <Link key={`${key}-l-${i}`} href={valid.href}>
              {element}
            </Link>
          );
        } else {
          element = (
            <a
              key={`${key}-l-${i}`}
              href={valid.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-baseline gap-0.5 break-words"
            >
              <span>{element}</span>
              <ArrowUpRight className="inline size-3 shrink-0 translate-y-0.5" aria-hidden />
            </a>
          );
        }
        break;
      }
    }
  }
  return element;
}

function renderNode(
  node: TiptapNode,
  key: string,
  headingId?: string,
  idByIndex?: string[],
): React.ReactNode {
  switch (node.type) {
    case "doc":
      return (node.content ?? []).map((child, idx) =>
        renderNode(child, `${key}-${idx}`, idByIndex?.[idx]),
      );
    case "text":
      return <span key={key}>{applyMarks(node.text, node.marks, key)}</span>;
    case "hardBreak":
      return <br key={key} />;
    case "horizontalRule":
      return <hr key={key} className="my-10 border-0 border-t border-line" />;
    case "heading": {
      const inner = (node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`));
      if (node.attrs.level === 1) {
        return (
          <h2
            id={headingId}
            key={key}
            className="scroll-mt-24 font-serif text-3xl font-medium tracking-[-0.015em] text-paper"
          >
            {inner}
          </h2>
        );
      }
      if (node.attrs.level === 2) {
        return (
          <h2 id={headingId} key={key} className="scroll-mt-24">
            {inner}
          </h2>
        );
      }
      return (
        <h3 id={headingId} key={key} className="scroll-mt-24">
          {inner}
        </h3>
      );
    }
    case "paragraph":
      return (
        <p key={key}>
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </p>
      );
    case "blockquote":
      return (
        <blockquote key={key} className="space-y-2">
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </blockquote>
      );
    case "bulletList":
      return (
        <ul key={key}>
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </ul>
      );
    case "orderedList":
      return (
        <ol key={key}>
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </ol>
      );
    case "listItem":
      return (
        <li key={key}>
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </li>
      );
    case "codeBlock": {
      const codeText = (node.content ?? [])
        .map((c) => (c.type === "text" ? c.text : ""))
        .join("");
      const language = node.attrs?.language;
      return <CodeBlock key={key} code={codeText} language={language} />;
    }
    case "table":
      return (
        <div key={key} className="my-7 overflow-x-auto rounded-lg border border-line bg-forest/30">
          <table className="w-full border-collapse text-left text-sm">
            <tbody>
              {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
            </tbody>
          </table>
        </div>
      );
    case "tableRow":
      return (
        <tr key={key} className="border-b border-line/80 transition-colors hover:bg-card/50 last:border-b-0">
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </tr>
      );
    case "tableHeader":
      return (
        <th
          key={key}
          className="bg-forest px-4 py-3 font-mono text-xs font-medium text-lime"
        >
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </th>
      );
    case "tableCell":
      return (
        <td key={key} className="px-4 py-3 text-paper/90">
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </td>
      );
    case "image": {
      const optimizedSrc = optimizeImageUrl(node.attrs.src, { width: 1200 });
      const caption = node.attrs.title || node.attrs.alt;
      return (
        <figure key={key} className="my-8 overflow-hidden rounded-lg border border-line bg-forest/50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={optimizedSrc}
            alt={node.attrs.alt || "Article visual"}
            loading="lazy"
            className="mx-auto max-h-[560px] w-full bg-ink/40 object-contain"
          />
          {caption ? (
            <figcaption className="border-t border-line px-4 py-2.5 text-center text-xs text-muted">
              {caption}
            </figcaption>
          ) : null}
        </figure>
      );
    }
  }
}

export function TiptapRenderer({
  contentJson,
  fallbackMarkdown,
}: {
  contentJson?: string | null;
  fallbackMarkdown: string;
}) {
  const { doc, idByIndex } = extractArticleToc(contentJson, fallbackMarkdown);
  if (doc.content.length === 0) return null;
  return (
    <div className="prose-editorial min-w-0 break-words">
      {renderNode(doc, "doc", undefined, idByIndex)}
    </div>
  );
}
