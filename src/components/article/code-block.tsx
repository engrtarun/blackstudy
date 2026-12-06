"use client";

import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { tokenizeCode, type CodeTokenKind } from "@/lib/code-highlight";

const TOKEN_CLASSES: Record<CodeTokenKind, string> = {
  plain: "text-paper",
  comment: "italic text-muted",
  string: "text-[#9fe08b]",
  keyword: "font-medium text-lime",
  number: "text-[#e7b37a]",
  type: "text-[#dcd9c8]",
};

export function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);
  const tokens = useMemo(() => tokenizeCode(code, language), [code, language]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="my-6 overflow-hidden rounded-lg border border-line bg-forest/90">
      <div className="flex items-center justify-between border-b border-line bg-ink/60 px-4 py-2">
        <span className="label text-muted">{language ? language : "code"}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          aria-label="Copy code snippet"
          className="inline-flex items-center gap-1.5 rounded-sm px-2 py-1 text-xs text-muted transition-colors hover:bg-card hover:text-paper"
        >
          {copied ? (
            <>
              <Check className="size-3.5 text-lime" aria-hidden />
              <span className="text-lime">Copied</span>
            </>
          ) : (
            <>
              <Copy className="size-3.5" aria-hidden />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[0.875rem] leading-[1.65]">
        <code>
          {tokens.map((token, idx) => (
            <span key={idx} className={TOKEN_CLASSES[token.kind]}>
              {token.text}
            </span>
          ))}
        </code>
      </pre>
    </div>
  );
}
