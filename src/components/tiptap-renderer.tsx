import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Bookmark, ChevronRight, Info, Lightbulb } from "lucide-react";
import { extractArticleToc } from "@/lib/article-toc";
import { sanitizeAudioSrc, sanitizeLinkHref, sanitizeVideoFileSrc, sanitizeVideoSrc } from "@/lib/article-markdown";
import { type TiptapMark, type TiptapNode } from "@/lib/tiptap-doc";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { ArticleHeadingsProvider, InlineToc } from "@/components/article/article-toc";
import { CodeBlock } from "@/components/article/code-block";
import { EditorialLinkPill } from "@/components/article/link-pill";

function applyMarks(
  text: string,
  marks: TiptapMark[] | undefined,
  key: string,
  inHeading = false,
): React.ReactNode {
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
      case "strikethrough":
        element = (
          <del key={`${key}-s-${i}`} className="text-muted">
            {element}
          </del>
        );
        break;
      case "highlight":
        element = (
          <mark
            key={`${key}-h-${i}`}
            className="rounded-xs px-0.5 text-inherit"
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--article-accent, var(--color-lime)) 22%, transparent)",
            }}
          >
            {element}
          </mark>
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
        if (inHeading) {
          element = valid.external ? (
            <a key={`${key}-l-${i}`} href={valid.href} target="_blank" rel="noopener noreferrer nofollow">
              {element}
            </a>
          ) : (
            <Link key={`${key}-l-${i}`} href={valid.href}>
              {element}
            </Link>
          );
          break;
        }
        element = (
          <EditorialLinkPill
            key={`${key}-l-${i}`}
            href={valid.href}
            external={valid.external}
            rawLabel={text}
          >
            {element}
          </EditorialLinkPill>
        );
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
  inHeading = false,
): React.ReactNode {
  switch (node.type) {
    case "doc":
      return (node.content ?? []).map((child, idx) =>
        renderNode(child, `${key}-${idx}`, idByIndex?.[idx]),
      );
    case "text":
      return <span key={key}>{applyMarks(node.text, node.marks, key, inHeading)}</span>;
    case "hardBreak":
      return <br key={key} />;
    case "horizontalRule":
      return <hr key={key} className="my-10 border-0 border-t border-line" />;
    case "heading": {
      const inner = (node.content ?? []).map((child, idx) =>
        renderNode(child, `${key}-${idx}`, undefined, undefined, true),
      );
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
    case "taskList":
      return (
        <ul key={key} className="list-none! pl-0!">
          {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
        </ul>
      );
    case "taskItem": {
      const checked = node.attrs.checked;
      return (
        <li key={key} className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={checked}
            readOnly
            disabled
            aria-label={checked ? "Done" : "Not done"}
            className="mt-[0.3em] size-4 shrink-0 disabled:opacity-100"
            style={{ accentColor: "var(--article-accent, var(--color-lime))" }}
          />
          <div className="min-w-0 flex-1 space-y-2 [&>p]:my-0">
            {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
          </div>
        </li>
      );
    }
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
    case "callout": {
      const tone = node.attrs?.tone ?? "note";
      const Icon = tone === "tip" ? Lightbulb : tone === "warn" ? AlertTriangle : Info;
      const borderClass =
        tone === "warn"
          ? "border-[#7d5228] bg-[#261a0e]/75 text-paper"
          : tone === "tip"
            ? "article-panel border-[var(--article-accent,var(--color-lime))]/40"
            : "article-panel";
      return (
        <aside key={key} className={`my-6 flex gap-3 rounded-lg border px-4 py-3.5 text-sm ${borderClass}`}>
          <Icon
            className="mt-0.5 size-4 shrink-0"
            style={{
              color: tone === "warn" ? "#e7b37a" : "var(--article-accent, var(--color-lime))",
            }}
            aria-hidden
          />
          <div className="min-w-0 flex-1 space-y-2 [&>p]:my-0">
            {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
          </div>
        </aside>
      );
    }
    case "toggle":
      return (
        <details key={key} className="article-panel group my-5 rounded-lg border px-4 py-3">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-paper marker:hidden">
            <ChevronRight
              className="size-4 shrink-0 transition-transform duration-150 group-open:rotate-90"
              style={{ color: "var(--article-accent, var(--color-lime))" }}
              aria-hidden
            />
            <span>{node.attrs.title}</span>
          </summary>
          <div className="mt-3 space-y-3 border-t border-paper/10 pt-3 text-sm leading-relaxed [&>p]:my-0">
            {(node.content ?? []).map((child, idx) => renderNode(child, `${key}-${idx}`))}
          </div>
        </details>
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
    case "audio": {
      const audioSrc = sanitizeAudioSrc(node.attrs.src);
      if (!audioSrc) return null;
      return (
        <figure key={key} className="my-8 overflow-hidden rounded-lg border border-line bg-forest/50 px-4 py-4">
          <audio controls preload="metadata" src={audioSrc} className="w-full">
            Your browser does not support audio playback.
          </audio>
        </figure>
      );
    }
    case "videoFile": {
      const fileSrc = sanitizeVideoFileSrc(node.attrs.src);
      if (!fileSrc) return null;
      return (
        <figure key={key} className="my-8 overflow-hidden rounded-lg border border-line bg-forest/50">
          <video
            controls
            playsInline
            preload="metadata"
            src={fileSrc}
            className="mx-auto max-h-[560px] w-full bg-ink object-contain"
          >
            Your browser does not support video playback.
          </video>
        </figure>
      );
    }
    case "video": {
      // src already passed sanitizeVideoSrc at parse/sanitize time; re-check
      // anyway so a hand-crafted doc can never inject an arbitrary iframe.
      const embedSrc = sanitizeVideoSrc(node.attrs.src);
      if (!embedSrc) return null;
      const isYouTube = embedSrc.includes("youtube");
      return (
        <figure key={key} className="my-8 overflow-hidden rounded-lg border border-line bg-forest/50">
          <div className="relative aspect-video w-full bg-ink">
            <iframe
              src={embedSrc}
              title={isYouTube ? "YouTube video" : "Vimeo video"}
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              className="absolute inset-0 size-full border-0"
            />
          </div>
        </figure>
      );
    }
    case "bookmark": {
      const valid = sanitizeLinkHref(node.attrs.href);
      if (!valid) return null;
      let host = "";
      let path = valid.href;
      try {
        const url = new URL(valid.href);
        host = url.hostname.replace(/^www\./, "");
        path = url.pathname === "/" ? "" : url.pathname;
      } catch {
        // sanitizeLinkHref already guarantees a parseable URL; keep fallback.
      }
      return (
        <a
          key={key}
          href={valid.href}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="group my-6 flex items-center gap-3 rounded-lg border border-line bg-forest/60 px-4 py-3.5 transition-colors hover:border-[var(--article-accent,var(--color-lime))]/40"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-card">
            <Bookmark
              className="size-4 text-muted transition-colors group-hover:text-[var(--article-accent,var(--color-lime))]"
              aria-hidden
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-paper">{host}</span>
            <span className="block truncate text-xs text-muted">{path || valid.href}</span>
          </span>
          <ArrowUpRight
            className="size-4 shrink-0 text-muted transition-colors group-hover:text-[var(--article-accent,var(--color-lime))]"
            aria-hidden
          />
        </a>
      );
    }
    case "toc":
      return <InlineToc key={key} />;
  }
}

export function TiptapRenderer({
  contentJson,
  fallbackMarkdown,
}: {
  contentJson?: string | null;
  fallbackMarkdown: string;
}) {
  const { doc, headings, idByIndex } = extractArticleToc(contentJson, fallbackMarkdown);
  if (doc.content.length === 0) return null;
  return (
    <ArticleHeadingsProvider headings={headings}>
      <div className="prose-editorial min-w-0 break-words">
        {renderNode(doc, "doc", undefined, idByIndex)}
      </div>
    </ArticleHeadingsProvider>
  );
}
