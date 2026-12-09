import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  parseArticleMarkdown,
  type BlockNode,
  type InlineNode,
} from "@/lib/article-markdown";
import { CodeBlock } from "@/components/article/code-block";

function renderInlines(nodes: InlineNode[], keyPrefix: string): React.ReactNode[] {
  return nodes.map((node, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (node.type) {
      case "text":
        return <span key={key}>{node.value}</span>;
      case "strong":
        return <strong key={key}>{renderInlines(node.children, key)}</strong>;
      case "em":
        return <em key={key}>{renderInlines(node.children, key)}</em>;
      case "strikethrough":
        return <del key={key} className="text-muted">{renderInlines(node.children, key)}</del>;
      case "highlight":
        return (
          <mark
            key={key}
            className="rounded-xs px-0.5"
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--article-accent, var(--color-lime)) 22%, transparent)",
            }}
          >
            {renderInlines(node.children, key)}
          </mark>
        );
      case "code":
        return (
          <code
            key={key}
            className="rounded-xs border border-line bg-forest px-1.5 py-0.5 font-mono text-[0.875em] text-paper"
          >
            {node.value}
          </code>
        );
      case "image":
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={key}
            src={node.src}
            alt={node.alt || "Article visual"}
            loading="lazy"
            className="my-3 max-h-[460px] w-auto rounded-md border border-line bg-forest object-contain"
          />
        );
      case "link":
        if (!node.external) {
          return (
            <Link key={key} href={node.href}>
              {node.label}
            </Link>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex items-baseline gap-0.5 break-words"
          >
            <span>{node.label}</span>
            <ArrowUpRight className="inline size-3 shrink-0 translate-y-0.5" aria-hidden />
          </a>
        );
    }
  });
}

function renderBlock(block: BlockNode, index: number) {
  const key = `block-${index}`;
  switch (block.type) {
    case "heading": {
      if (block.level === 1) {
        return (
          <h2 key={key} className="font-serif text-3xl font-medium tracking-[-0.015em] text-paper">
            {renderInlines(block.children, key)}
          </h2>
        );
      }
      if (block.level === 2) {
        return <h2 key={key}>{renderInlines(block.children, key)}</h2>;
      }
      return <h3 key={key}>{renderInlines(block.children, key)}</h3>;
    }
    case "paragraph":
      return <p key={key}>{renderInlines(block.children, key)}</p>;
    case "blockquote":
      return (
        <blockquote key={key} className="space-y-2">
          {block.lines.map((line, lineIdx) => (
            <p key={`${key}-q-${lineIdx}`}>{renderInlines(line, `${key}-q-${lineIdx}`)}</p>
          ))}
        </blockquote>
      );
    case "list": {
      const Tag = block.ordered ? "ol" : "ul";
      return (
        <Tag key={key}>
          {block.items.map((item, itemIdx) => (
            <li key={`${key}-li-${itemIdx}`}>{renderInlines(item, `${key}-li-${itemIdx}`)}</li>
          ))}
        </Tag>
      );
    }
    case "code":
      return <CodeBlock key={key} code={block.code} language={block.language} />;
    case "image":
      return (
        <figure key={key} className="my-6 overflow-hidden rounded-lg border border-line bg-forest/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={block.src}
            alt={block.alt || "Article visual"}
            loading="lazy"
            className="mx-auto max-h-[540px] w-full object-contain bg-ink/40"
          />
          {block.caption ? (
            <figcaption className="border-t border-line px-4 py-2 text-center text-xs text-muted">
              {block.caption}
            </figcaption>
          ) : null}
        </figure>
      );
    case "hr":
      return <hr key={key} className="my-8 border-0 border-t border-line" />;
  }
}

export function ArticleContent({ content }: { content: string }) {
  const blocks = parseArticleMarkdown(content);
  return <div className="prose-editorial min-w-0 break-words">{blocks.map(renderBlock)}</div>;
}
