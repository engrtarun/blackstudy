"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import {
  Bold,
  Code2,
  Eye,
  Film,
  Heading1,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Loader2,
  Minus,
  PenLine,
  Quote,
  Redo2,
  Table2,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { deleteUserArticle, saveArticle } from "@/lib/actions/articles";
import { markdownToTiptapDoc } from "@/lib/tiptap-doc";
import { idleState } from "@/lib/validation";
import { TiptapRenderer } from "@/components/tiptap-renderer";
import { FieldError, FormMessage, Honeypot } from "@/components/forms/form-parts";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";
import { Button } from "@/components/ui/button";

type SubjectOption = {
  id: string;
  name: string;
  code: string;
  semester: number;
};

type InitialArticle = {
  id: string;
  title: string;
  summary: string;
  subjectId: string | null;
  coverImageUrl: string | null;
  tags: string[];
  seoTitle?: string | null;
  metaDescription?: string | null;
  canonicalUrl?: string | null;
  seriesTitle?: string | null;
  seriesOrder?: number | null;
  rejectionReason?: string | null;
  content: string;
  status: "draft" | "published" | "pending" | "rejected";
};

type SeriesOption = {
  seriesSlug: string;
  seriesTitle: string;
  count: number;
  nextOrder: number;
};

async function compressImageIfNeeded(file: File): Promise<File> {
  if (file.type === "image/gif" || file.size < 250 * 1024) return file;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return file;

  try {
    const bitmap = await createImageBitmap(file);
    const maxWidth = 1280;
    const scale = bitmap.width > maxWidth ? maxWidth / bitmap.width : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.84),
    );
    if (!blob || blob.size >= file.size) return file;
    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, { type: "image/webp" });
  } catch {
    return file;
  }
}

export function ArticleEditor({
  subjects,
  existingSeries = [],
  startedAt,
  siteKey,
  initial,
  needsFirstApproval = false,
}: {
  subjects: SubjectOption[];
  existingSeries?: SeriesOption[];
  startedAt: number;
  siteKey: string | null;
  initial?: InitialArticle | null;
  needsFirstApproval?: boolean;
}) {
  const [state, action, pending] = useActionState(saveArticle, idleState);
  const turnstileResetKey = useTurnstileResetKey(state);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [articleId, setArticleId] = useState(initial?.id ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? "");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? "");
  const [metaDescription, setMetaDescription] = useState(initial?.metaDescription ?? "");
  const [canonicalUrl, setCanonicalUrl] = useState(initial?.canonicalUrl ?? "");
  const [seriesTitle, setSeriesTitle] = useState(initial?.seriesTitle ?? "");
  const [seriesOrder, setSeriesOrder] = useState(
    initial?.seriesOrder ? String(initial.seriesOrder) : "",
  );
  const [content, setContent] = useState(initial?.content ?? "");
  const [coverUrl, setCoverUrl] = useState(initial?.coverImageUrl ?? "");

  const [history, setHistory] = useState<string[]>([initial?.content ?? ""]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [dirty, setDirty] = useState(false);
  const [saveNote, setSaveNote] = useState<string>("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingBody, setUploadingBody] = useState(false);

  const [panel, setPanel] = useState<"none" | "link" | "mediaUrl">("none");
  const [linkLabel, setLinkLabel] = useState("");
  const [linkHref, setLinkHref] = useState("");
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [mediaCaption, setMediaCaption] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bodyFileRef = useRef<HTMLInputElement>(null);
  const coverFileRef = useRef<HTMLInputElement>(null);

  const contentJson = useMemo(() => {
    return JSON.stringify(markdownToTiptapDoc(content));
  }, [content]);

  const commitContent = (nextText: string) => {
    setContent(nextText);
    setDirty(true);
    setHistory((prev) => {
      const sliced = prev.slice(0, historyIndex + 1);
      if (sliced[sliced.length - 1] === nextText) return prev;
      const updated = [...sliced, nextText].slice(-40);
      setHistoryIndex(updated.length - 1);
      return updated;
    });
  };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    const nextIndex = historyIndex - 1;
    setHistoryIndex(nextIndex);
    setContent(history[nextIndex] ?? "");
    setDirty(true);
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const nextIndex = historyIndex + 1;
    setHistoryIndex(nextIndex);
    setContent(history[nextIndex] ?? "");
    setDirty(true);
  };

  // Warn before leaving when edits have not yet been saved.
  useEffect(() => {
    if (!dirty || pending) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, pending]);

  // Debounced background draft auto-save (never touches live published items).
  useEffect(() => {
    if (!dirty || pending || initial?.status === "published") return;
    if (title.trim().length < 4 || content.trim().length < 20) return;

    const timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/articles/autosave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            articleId: articleId || undefined,
            title,
            summary,
            subjectId,
            coverImageUrl: coverUrl,
            tags,
            seoTitle,
            metaDescription,
            canonicalUrl,
            seriesTitle,
            seriesOrder,
            content,
            contentJson,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as { articleId?: string; savedAt?: string; skipped?: boolean };
        if (data.articleId && !articleId) {
          setArticleId(data.articleId);
        }
        if (data.savedAt) {
          setDirty(false);
          setSaveNote("Draft auto-saved");
        }
      } catch {
        // Keep unsaved status on transient network failure.
      }
    }, 3500);

    return () => window.clearTimeout(timer);
  }, [
    dirty,
    pending,
    initial?.status,
    articleId,
    title,
    summary,
    subjectId,
    coverUrl,
    tags,
    seoTitle,
    metaDescription,
    canonicalUrl,
    seriesTitle,
    seriesOrder,
    content,
    contentJson,
  ]);

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      commitContent(content ? `${content}\n${snippet}` : snippet);
      return;
    }
    const start = el.selectionStart ?? content.length;
    const end = el.selectionEnd ?? content.length;
    const next = `${content.slice(0, start)}${snippet}${content.slice(end)}`;
    commitContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelection = (before: string, after: string, placeholder: string) => {
    const el = textareaRef.current;
    if (!el) {
      insertAtCursor(`${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = content.slice(start, end) || placeholder;
    const next = `${content.slice(0, start)}${before}${selected}${after}${content.slice(end)}`;
    commitContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const uploadImageOrGif = async (file: File, target: "cover" | "body") => {
    if (target === "cover") setUploadingCover(true);
    else setUploadingBody(true);

    try {
      const prepared = await compressImageIfNeeded(file);
      const formData = new FormData();
      formData.append("purpose", target === "cover" ? "cover" : "article");
      formData.append("file", prepared);

      const response = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        toast.error(data.error ?? "Upload failed.");
        return;
      }

      if (target === "cover") {
        setCoverUrl(data.url);
        setDirty(true);
        toast.success("Cover uploaded.");
      } else {
        const cleanAlt = file.name.replace(/\.[^.]+$/, "").replace(/[[\]]/g, "") || "Visual";
        insertAtCursor(`\n![${cleanAlt}](${data.url})\n`);
        toast.success("Image or GIF added to your article.");
      }
    } catch {
      toast.error("Could not upload the file right now.");
    } finally {
      if (target === "cover") setUploadingCover(false);
      else setUploadingBody(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLTextAreaElement>) => {
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      e.preventDefault();
      void uploadImageOrGif(file, "body");
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
    if (file) {
      e.preventDefault();
      void uploadImageOrGif(file, "body");
    }
  };

  const handleInsertLink = () => {
    const url = linkHref.trim();
    if (!url) return;
    const label = linkLabel.trim() || url;
    insertAtCursor(`[${label}](${url})`);
    setLinkLabel("");
    setLinkHref("");
    setPanel("none");
  };

  const handleInsertMediaUrl = () => {
    const url = mediaUrlInput.trim();
    if (!url) return;
    const alt = mediaCaption.trim() || "Visual";
    const safeCap = mediaCaption.trim().replace(/"/g, "");
    const markdown = safeCap ? `\n![${alt}](${url} "${safeCap}")\n` : `\n![${alt}](${url})\n`;
    insertAtCursor(markdown);
    setMediaUrlInput("");
    setMediaCaption("");
    setPanel("none");
  };

  const publishLabel = pending
    ? "Saving…"
    : initial?.status === "published"
      ? "Update article"
      : needsFirstApproval
        ? "Submit for review"
        : "Publish article";

  return (
    <div className="space-y-6">
      {initial?.status === "rejected" && initial.rejectionReason ? (
        <div className="rounded-sm border border-[#6d3a30] bg-[#2a1714] px-4 py-3 text-sm text-[#f0c5ba]">
          <p className="font-medium text-paper">Returned by moderation</p>
          <p className="mt-1">{initial.rejectionReason}</p>
        </div>
      ) : null}

      <form
        action={action}
        onSubmit={() => setDirty(false)}
        className="relative space-y-6"
        aria-busy={pending}
      >
        <Honeypot />
        <input type="hidden" name="startedAt" value={startedAt} />
        <input type="hidden" name="contentJson" value={contentJson} />
        {articleId ? <input type="hidden" name="articleId" value={articleId} /> : null}

        <FormMessage state={state} />

        <div>
          <div className="mb-2 flex items-center justify-between gap-2">
            <label htmlFor="article-title" className="field-label">
              Article title
            </label>
            <span className="label text-muted">
              {dirty ? "Unsaved changes" : saveNote || "Ready"}
            </span>
          </div>
          <input
            id="article-title"
            name="title"
            type="text"
            required
            minLength={4}
            maxLength={140}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
            placeholder="Visual guide to DBMS Normalization (1NF to BCNF)"
            className="field font-serif text-xl"
            aria-invalid={Boolean(state.errors?.title) || undefined}
          />
          <FieldError errors={state.errors} name="title" id="article-title-error" />
        </div>

        <div className="rounded-lg border border-line bg-forest/50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="article-cover" className="field-label">
              Cover image or GIF (optional)
            </label>
            <div className="flex items-center gap-2">
              <input
                ref={coverFileRef}
                type="file"
                aria-label="Upload cover image or GIF"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const input = e.currentTarget;
                  const file = input.files?.[0];
                  if (file) {
                    void uploadImageOrGif(file, "cover").finally(() => {
                      input.value = "";
                    });
                  }
                }}
              />
              <Button
                variant="outline"
                size="sm"
                disabled={uploadingCover}
                onClick={() => coverFileRef.current?.click()}
              >
                {uploadingCover ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  <Upload className="size-3.5" aria-hidden />
                )}
                {uploadingCover ? "Uploading…" : "Upload cover"}
              </Button>
              {coverUrl ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setCoverUrl("");
                    setDirty(true);
                  }}
                >
                  <X className="size-3.5" aria-hidden />
                  Clear
                </Button>
              ) : null}
            </div>
          </div>

          <input
            id="article-cover"
            name="coverImageUrl"
            type="text"
            value={coverUrl}
            onChange={(e) => {
              setCoverUrl(e.target.value);
              setDirty(true);
            }}
            placeholder="Upload an image/GIF or paste https://... URL"
            className="field mt-3 text-sm"
          />
          <FieldError errors={state.errors} name="coverImageUrl" id="article-cover-error" />

          {coverUrl ? (
            <div className="mt-3 overflow-hidden rounded-md border border-line bg-ink/50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={coverUrl}
                alt="Cover preview"
                className="max-h-56 w-full object-cover"
              />
            </div>
          ) : null}
        </div>

        <div className="rounded-lg border border-line bg-forest/40">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                title="Undo"
                aria-label="Undo"
                disabled={!canUndo}
                onClick={handleUndo}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper disabled:opacity-40"
              >
                <Undo2 className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Redo"
                aria-label="Redo"
                disabled={!canRedo}
                onClick={handleRedo}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper disabled:opacity-40"
              >
                <Redo2 className="size-4" aria-hidden />
              </button>

              <span aria-hidden className="mx-1 h-5 w-px bg-line" />

              <button
                type="button"
                title="Heading 1"
                aria-label="Insert heading 1"
                onClick={() => insertAtCursor("\n# Section Title\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Heading1 className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Heading 2"
                aria-label="Insert heading 2"
                onClick={() => insertAtCursor("\n## Heading\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Heading2 className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Heading 3"
                aria-label="Insert heading 3"
                onClick={() => insertAtCursor("\n### Subheading\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Heading3 className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Bold"
                aria-label="Bold text"
                onClick={() => wrapSelection("**", "**", "bold text")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Bold className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Italic"
                aria-label="Italic text"
                onClick={() => wrapSelection("*", "*", "italic text")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Italic className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Bullet list"
                aria-label="Insert bullet list"
                onClick={() => insertAtCursor("\n- Point one\n- Point two\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <List className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Numbered list"
                aria-label="Insert numbered list"
                onClick={() => insertAtCursor("\n1. First step\n2. Second step\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <ListOrdered className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Quote"
                aria-label="Insert quote"
                onClick={() => insertAtCursor("\n> Key takeaway or note\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Quote className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Code block"
                aria-label="Insert code block"
                onClick={() => insertAtCursor("\n```sql\nSELECT * FROM students;\n```\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Code2 className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Insert table"
                aria-label="Insert table"
                onClick={() =>
                  insertAtCursor("\n| Concept | Summary |\n| --- | --- |\n| 1NF | Atomic values |\n")
                }
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Table2 className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Divider"
                aria-label="Insert horizontal separator"
                onClick={() => insertAtCursor("\n---\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Minus className="size-4" aria-hidden />
              </button>

              <span aria-hidden className="mx-1 h-5 w-px bg-line" />

              <button
                type="button"
                onClick={() => setPanel((p) => (p === "link" ? "none" : "link"))}
                className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs text-muted hover:bg-card hover:text-paper"
              >
                <Link2 className="size-3.5" aria-hidden />
                Link
              </button>

              <input
                ref={bodyFileRef}
                type="file"
                aria-label="Upload article image or GIF"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const input = e.currentTarget;
                  const file = input.files?.[0];
                  if (file) {
                    void uploadImageOrGif(file, "body").finally(() => {
                      input.value = "";
                    });
                  }
                }}
              />
              <button
                type="button"
                disabled={uploadingBody}
                onClick={() => bodyFileRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs text-lime hover:bg-card disabled:opacity-50"
              >
                {uploadingBody ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  <ImagePlus className="size-3.5" aria-hidden />
                )}
                {uploadingBody ? "Uploading…" : "Upload Image/GIF"}
              </button>

              <button
                type="button"
                onClick={() => setPanel((p) => (p === "mediaUrl" ? "none" : "mediaUrl"))}
                className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs text-muted hover:bg-card hover:text-paper"
              >
                <Film className="size-3.5" aria-hidden />
                GIF / Image URL
              </button>
            </div>

            <div className="flex rounded-sm border border-line bg-ink p-0.5">
              <button
                type="button"
                onClick={() => setMode("write")}
                className={`inline-flex items-center gap-1.5 rounded-xs px-3 py-1 text-xs ${
                  mode === "write" ? "bg-card text-lime" : "text-muted hover:text-paper"
                }`}
              >
                <PenLine className="size-3" aria-hidden />
                Write
              </button>
              <button
                type="button"
                onClick={() => setMode("preview")}
                className={`inline-flex items-center gap-1.5 rounded-xs px-3 py-1 text-xs ${
                  mode === "preview" ? "bg-card text-lime" : "text-muted hover:text-paper"
                }`}
              >
                <Eye className="size-3" aria-hidden />
                Preview
              </button>
            </div>
          </div>

          {panel === "link" ? (
            <div className="flex flex-wrap items-end gap-3 border-b border-line bg-ink/60 p-3">
              <div className="min-w-[160px] flex-1">
                <label className="label mb-1 block text-muted">Link text</label>
                <input
                  type="text"
                  value={linkLabel}
                  onChange={(e) => setLinkLabel(e.target.value)}
                  placeholder="Official DBMS syllabus"
                  className="field min-h-9 py-1.5 text-sm"
                />
              </div>
              <div className="min-w-[200px] flex-[2]">
                <label className="label mb-1 block text-muted">URL (https://)</label>
                <input
                  type="url"
                  value={linkHref}
                  onChange={(e) => setLinkHref(e.target.value)}
                  placeholder="https://example.edu/notes"
                  className="field min-h-9 py-1.5 text-sm"
                />
              </div>
              <Button size="sm" onClick={handleInsertLink}>
                Insert link
              </Button>
            </div>
          ) : null}

          {panel === "mediaUrl" ? (
            <div className="flex flex-wrap items-end gap-3 border-b border-line bg-ink/60 p-3">
              <div className="min-w-[200px] flex-[2]">
                <label className="label mb-1 block text-muted">
                  Image or GIF URL (Giphy, Tenor, ImageKit, etc.)
                </label>
                <input
                  type="url"
                  value={mediaUrlInput}
                  onChange={(e) => setMediaUrlInput(e.target.value)}
                  placeholder="https://media.giphy.com/media/.../giphy.gif"
                  className="field min-h-9 py-1.5 text-sm"
                />
              </div>
              <div className="min-w-[140px] flex-1">
                <label className="label mb-1 block text-muted">Caption / Alt text</label>
                <input
                  type="text"
                  value={mediaCaption}
                  onChange={(e) => setMediaCaption(e.target.value)}
                  placeholder="Recursion diagram"
                  className="field min-h-9 py-1.5 text-sm"
                />
              </div>
              <Button size="sm" onClick={handleInsertMediaUrl}>
                Embed visual
              </Button>
            </div>
          ) : null}

          {mode === "write" ? (
            <div className="p-3">
              <textarea
                ref={textareaRef}
                id="article-content"
                name="content"
                required
                minLength={20}
                maxLength={40000}
                rows={16}
                value={content}
                onChange={(e) => commitContent(e.target.value)}
                onDrop={handleDrop}
                onPaste={handlePaste}
                placeholder={`Write your article...\n\n## Why this topic matters\nExplain clearly with tables, code blocks and examples.\n\n- Drag & drop or paste screenshots / GIFs directly here\n- Add links like [NPTEL Lecture](https://nptel.ac.in)\n- Or embed GIF URLs with ![Demo](https://media.giphy.com/...)`}
                className="w-full resize-y bg-transparent font-sans text-base leading-relaxed text-paper outline-none placeholder:text-muted/70"
                aria-invalid={Boolean(state.errors?.content) || undefined}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
                <span>Drag & drop or paste images/GIFs directly. Stored as structured document JSON.</span>
                <span className="font-mono">{content.length} / 40000</span>
              </div>
            </div>
          ) : (
            <div className="min-h-[340px] p-5 md:p-7">
              <input type="hidden" name="content" value={content} />
              {content.trim() ? (
                <TiptapRenderer contentJson={contentJson} fallbackMarkdown={content} />
              ) : (
                <p className="text-sm text-muted">Nothing written yet. Switch back to Write to add content.</p>
              )}
            </div>
          )}
        </div>
        <FieldError errors={state.errors} name="content" id="article-content-error" />

        <details className="rounded-lg border border-line bg-forest/40 p-4">
          <summary className="cursor-pointer select-none text-sm font-medium text-paper">
            Advanced options (series, subject, tags &amp; SEO)
          </summary>
          <div className="mt-4 space-y-5 border-t border-line pt-4">
            <div className="rounded-md border border-line bg-ink/50 p-4 space-y-4">
              <div>
                <p className="eyebrow text-lime">Article series (optional)</p>
                <p className="mt-1 text-xs text-muted">
                  Group multi-part guides under one series so readers can step from Part 1 to Part 2 cleanly.
                </p>
              </div>

              {existingSeries.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {existingSeries.map((s) => {
                    const active = seriesTitle.trim().toLowerCase() === s.seriesTitle.toLowerCase();
                    return (
                      <button
                        key={s.seriesSlug}
                        type="button"
                        onClick={() => {
                          setSeriesTitle(s.seriesTitle);
                          setSeriesOrder(String(s.nextOrder));
                          setDirty(true);
                        }}
                        className={`rounded-sm border px-2.5 py-1 text-xs transition-colors ${
                          active
                            ? "border-lime/50 bg-card text-lime"
                            : "border-line bg-forest/60 text-muted hover:text-paper"
                        }`}
                      >
                        {s.seriesTitle} ({s.count} {s.count === 1 ? "part" : "parts"})
                      </button>
                    );
                  })}
                </div>
              ) : null}

              <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
                <div>
                  <label htmlFor="article-series-title" className="field-label mb-1.5 block">
                    Series title
                  </label>
                  <input
                    id="article-series-title"
                    name="seriesTitle"
                    type="text"
                    maxLength={80}
                    value={seriesTitle}
                    onChange={(e) => {
                      setSeriesTitle(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="e.g. Complete DBMS Mastery"
                    className="field text-sm"
                  />
                  <FieldError errors={state.errors} name="seriesTitle" id="article-series-title-error" />
                </div>
                <div>
                  <label htmlFor="article-series-order" className="field-label mb-1.5 block">
                    Part number
                  </label>
                  <input
                    id="article-series-order"
                    name="seriesOrder"
                    type="number"
                    min={1}
                    max={200}
                    value={seriesOrder}
                    onChange={(e) => {
                      setSeriesOrder(e.target.value);
                      setDirty(true);
                    }}
                    placeholder="Auto (1)"
                    className="field text-sm"
                  />
                  <FieldError errors={state.errors} name="seriesOrder" id="article-series-order-error" />
                </div>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <label htmlFor="article-subject" className="field-label mb-2 block">
                  Subject (optional)
                </label>
                <select
                  id="article-subject"
                  name="subjectId"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setDirty(true);
                  }}
                  className="field text-sm"
                >
                  <option value="">General study / All subjects</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      Sem {subject.semester} · {subject.code} · {subject.name}
                    </option>
                  ))}
                </select>
                <FieldError errors={state.errors} name="subjectId" id="article-subject-error" />
              </div>

              <div>
                <label htmlFor="article-tags" className="field-label mb-2 block">
                  Tags (comma separated)
                </label>
                <input
                  id="article-tags"
                  name="tags"
                  type="text"
                  maxLength={200}
                  value={tags}
                  onChange={(e) => {
                    setTags(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="dbms, sql, exam-prep"
                  className="field text-sm"
                />
                <FieldError errors={state.errors} name="tags" id="article-tags-error" />
              </div>
            </div>

            <div>
              <label htmlFor="article-summary" className="field-label mb-2 block">
                Short description (optional — auto-filled if blank)
              </label>
              <input
                id="article-summary"
                name="summary"
                type="text"
                maxLength={300}
                value={summary}
                onChange={(e) => {
                  setSummary(e.target.value);
                  setDirty(true);
                }}
                placeholder="Step-by-step explanation with diagrams and solved university questions."
                className="field text-sm"
              />
              <FieldError errors={state.errors} name="summary" id="article-summary-error" />
            </div>

            <div>
              <label htmlFor="article-seo-title" className="field-label mb-1.5 block">
                SEO title (optional)
              </label>
              <input
                id="article-seo-title"
                name="seoTitle"
                type="text"
                maxLength={120}
                value={seoTitle}
                onChange={(e) => {
                  setSeoTitle(e.target.value);
                  setDirty(true);
                }}
                placeholder="Leave blank to use article title"
                className="field text-sm"
              />
              <FieldError errors={state.errors} name="seoTitle" id="article-seo-title-error" />
            </div>

            <div>
              <label htmlFor="article-meta-desc" className="field-label mb-1.5 block">
                Meta description (optional)
              </label>
              <textarea
                id="article-meta-desc"
                name="metaDescription"
                rows={2}
                maxLength={240}
                value={metaDescription}
                onChange={(e) => {
                  setMetaDescription(e.target.value);
                  setDirty(true);
                }}
                placeholder="Leave blank to use your article summary"
                className="field resize-y text-sm"
              />
              <FieldError
                errors={state.errors}
                name="metaDescription"
                id="article-meta-desc-error"
              />
            </div>

            <div>
              <label htmlFor="article-canonical" className="field-label mb-1.5 block">
                Canonical URL (optional — if originally published elsewhere)
              </label>
              <input
                id="article-canonical"
                name="canonicalUrl"
                type="text"
                maxLength={2000}
                value={canonicalUrl}
                onChange={(e) => {
                  setCanonicalUrl(e.target.value);
                  setDirty(true);
                }}
                placeholder="https://yourblog.com/original-post"
                className="field text-sm"
              />
              <FieldError
                errors={state.errors}
                name="canonicalUrl"
                id="article-canonical-error"
              />
            </div>
          </div>
        </details>

        <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <p className="text-sm text-muted">
            {needsFirstApproval
              ? "New author safeguard: your first submission goes live after quick admin review."
              : "Published articles appear under your public /u/ profile and in the library index."}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              name="intent"
              value="draft"
              variant="outline"
              disabled={pending || uploadingBody || uploadingCover}
            >
              Save draft
            </Button>
            <Button
              type="submit"
              name="intent"
              value="publish"
              variant="primary"
              disabled={pending || uploadingBody || uploadingCover}
            >
              {publishLabel}
            </Button>
          </div>
        </div>
      </form>

      {articleId ? (
        <form action={deleteUserArticle} className="flex justify-end border-t border-line pt-4">
          <input type="hidden" name="id" value={articleId} />
          <Button type="submit" variant="danger" size="sm">
            <Trash2 className="size-3.5" aria-hidden />
            Delete article
          </Button>
        </form>
      ) : null}
    </div>
  );
}
