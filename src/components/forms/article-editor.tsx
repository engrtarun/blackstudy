"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import {
  AlertCircle,
  ArrowLeft,
  Bold,
  CalendarClock,
  CheckCircle2,
  ChevronsUpDown,
  Code2,
  Eye,
  Film,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  ImagePlus,
  Info,
  Italic,
  Layers,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  ListTree,
  Loader2,
  Minus,
  Palette,
  PenLine,
  Quote,
  Redo2,
  Search,
  SlidersHorizontal,
  Strikethrough,
  Table2,
  Trash2,
  Undo2,
  Users,
  Video,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { deleteUserArticle, saveArticle } from "@/lib/actions/articles";
import {
  articleStatusMessage,
  formatIstDateTime,
  fromIstInputValue,
  toIstInputValue,
  validateScheduledFor,
} from "@/lib/article-schedule";
import {
  ARTICLE_ACCENT_OPTIONS,
  ARTICLE_THEME_OPTIONS,
  resolveArticleSkin,
  type ArticleAccent,
  type ArticleTheme,
} from "@/lib/article-theme";
import { dominantColorFromPixels, normaliseHex } from "@/lib/article-color";
import { parseCoverGalleryJson, type ArticleCoverItem } from "@/lib/cover-gallery";
import { optimizeImageUrl } from "@/lib/image-optimize";
import { markdownToTiptapDoc } from "@/lib/tiptap-doc";
import { classifyMediaUrl, sanitizeImageSrc } from "@/lib/article-markdown";
import type { MediaSearchItem } from "@/lib/media-search";
import { clearQueuedPostChime, primePostAudio, queuePostChime } from "@/lib/sound-effects";
import { initials, readingTime } from "@/lib/utils";
import { idleState } from "@/lib/validation";
import {
  MAX_ARTICLE_COAUTHORS,
  MAX_ARTICLE_MENTIONS,
  MAX_ARTICLE_TAGS,
  extractMentionUsernames,
  parseRawCollaboratorList,
} from "@/lib/validation/articles";
import { TiptapRenderer } from "@/components/tiptap-renderer";
import { ArticleCoverManager } from "@/components/forms/article-cover-manager";
import { ArticleMediaPicker } from "@/components/forms/article-media-picker";
import {
  ImageEditorDialog,
  type AspectPreset,
} from "@/components/media/image-editor-dialog";
import { FieldError, FormMessage, Honeypot } from "@/components/forms/form-parts";
import { TurnstileField, useTurnstileResetKey } from "@/components/forms/turnstile-field";
import { Button } from "@/components/ui/button";

const BODY_IMAGE_PRESETS: AspectPreset[] = [
  { id: "original", label: "Original", ratio: 1 },
  { id: "wide", label: "16:9", ratio: 16 / 9 },
  { id: "classic", label: "4:3", ratio: 4 / 3 },
  { id: "square", label: "1:1", ratio: 1 },
];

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
  coverGalleryJson?: string | null;
  tags: string[];
  collaboratorUsernames?: string[];
  seoTitle?: string | null;
  metaDescription?: string | null;
  canonicalUrl?: string | null;
  seriesTitle?: string | null;
  seriesOrder?: number | null;
  rejectionReason?: string | null;
  coverImageCredit?: string | null;
  theme?: ArticleTheme;
  accent?: ArticleAccent;
  coverColor?: string | null;
  themeHex?: string | null;
  accentHex?: string | null;
  scheduledFor?: string | null;
  content: string;
  status: "draft" | "published" | "pending" | "scheduled" | "rejected";
};

type SeriesOption = {
  seriesSlug: string;
  seriesTitle: string;
  count: number;
  nextOrder: number;
};

type CollaboratorCandidateOption = {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
  verifiedBadge: number;
};

function countDistinctTagTokens(raw: string): number {
  const seen = new Set<string>();
  for (const part of raw.split(",")) {
    const clean = part
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 28);
    if (clean.length >= 2) seen.add(clean);
  }
  return seen.size;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

type DraftPhase = "idle" | "unsaved" | "saving" | "saved" | "error";

const ERROR_FIELD_MAP: Record<
  string,
  { targetId: string; focusId: string; group?: "options" | "advanced" }
> = {
  title: { targetId: "article-title-section", focusId: "article-title" },
  coverImageUrl: { targetId: "article-cover-section", focusId: "cover-url-0" },
  content: { targetId: "article-content-section", focusId: "article-content" },
  contentJson: { targetId: "article-content-section", focusId: "article-content" },
  seriesTitle: { targetId: "article-series-title", focusId: "article-series-title", group: "options" },
  seriesOrder: { targetId: "article-series-order", focusId: "article-series-order", group: "options" },
  subjectId: { targetId: "article-subject", focusId: "article-subject", group: "options" },
  tags: { targetId: "article-tags", focusId: "article-tags", group: "options" },
  collaborators: { targetId: "article-collaborators-section", focusId: "article-collaborators", group: "options" },
  summary: { targetId: "article-summary", focusId: "article-summary", group: "options" },
  seoTitle: { targetId: "article-seo-title", focusId: "article-seo-title", group: "options" },
  metaDescription: { targetId: "article-meta-desc", focusId: "article-meta-desc", group: "options" },
  canonicalUrl: { targetId: "article-canonical", focusId: "article-canonical", group: "options" },
  themeHex: { targetId: "article-theme-hex", focusId: "article-theme-hex", group: "advanced" },
  accentHex: { targetId: "article-accent-hex", focusId: "article-accent-hex", group: "advanced" },
  scheduledFor: { targetId: "article-scheduled-section", focusId: "article-scheduled-at", group: "advanced" },
};

function DraftStatusPill({
  phase,
  timeLabel,
  needsMoreText,
}: {
  phase: DraftPhase;
  timeLabel: string;
  needsMoreText: boolean;
}) {
  if (phase === "saving") {
    return (
      <span
        data-draft-pill
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full bg-lime/10 px-2.5 py-1 text-[11px] font-medium text-lime"
      >
        <Loader2 className="size-3 animate-spin" aria-hidden />
        <span>Saving…</span>
      </span>
    );
  }
  if (phase === "saved") {
    return (
      <span
        data-draft-pill
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full bg-lime/10 px-2.5 py-1 text-[11px] font-medium text-lime"
      >
        <CheckCircle2 data-draft-check className="size-3 shrink-0" aria-hidden />
        <span>Saved{timeLabel ? ` · ${timeLabel}` : ""}</span>
      </span>
    );
  }
  if (phase === "error") {
    return (
      <span
        data-draft-pill
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full bg-[#e07a68]/15 px-2.5 py-1 text-[11px] font-medium text-[#f0c5ba]"
      >
        <AlertCircle className="size-3 shrink-0" aria-hidden />
        <span>Save failed</span>
      </span>
    );
  }
  if (phase === "unsaved") {
    return (
      <span
        data-draft-pill
        className="inline-flex items-center gap-1.5 rounded-full bg-[#E86A28]/12 px-2.5 py-1 text-[11px] text-[#f6b189]"
      >
        <span className="size-1.5 rounded-full bg-[#E86A28]" aria-hidden />
        <span>{needsMoreText ? "Drafting" : "Unsaved"}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-card/70 px-2.5 py-1 text-[11px] text-muted">
      <span className="size-1.5 rounded-full bg-muted/60" aria-hidden />
      <span>Ready</span>
    </span>
  );
}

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
  collaboratorCandidates = [],
  startedAt,
  siteKey,
  initial,
  needsFirstApproval = false,
  authorUsername,
}: {
  subjects: SubjectOption[];
  existingSeries?: SeriesOption[];
  collaboratorCandidates?: CollaboratorCandidateOption[];
  startedAt: number;
  siteKey: string | null;
  initial?: InitialArticle | null;
  needsFirstApproval?: boolean;
  authorUsername?: string;
}) {
  const [state, action, pending] = useActionState(saveArticle, idleState);
  const turnstileResetKey = useTurnstileResetKey(state);
  const [mode, setMode] = useState<"write" | "preview">("write");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [articleId, setArticleId] = useState(initial?.id ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [subjectId, setSubjectId] = useState(initial?.subjectId ?? "");
  const [tags, setTags] = useState(initial?.tags.join(", ") ?? "");
  const [collaborators, setCollaborators] = useState(
    initial?.collaboratorUsernames?.join(", ") ?? "",
  );
  const [seoTitle, setSeoTitle] = useState(initial?.seoTitle ?? "");
  const [metaDescription, setMetaDescription] = useState(initial?.metaDescription ?? "");
  const [canonicalUrl, setCanonicalUrl] = useState(initial?.canonicalUrl ?? "");
  const [seriesTitle, setSeriesTitle] = useState(initial?.seriesTitle ?? "");
  const [seriesOrder, setSeriesOrder] = useState(
    initial?.seriesOrder ? String(initial.seriesOrder) : "",
  );
  const [content, setContent] = useState(initial?.content ?? "");
  const contentRef = useRef(content);
  const [covers, setCovers] = useState<ArticleCoverItem[]>(() =>
    parseCoverGalleryJson(
      initial?.coverGalleryJson,
      initial?.coverImageUrl,
      initial?.coverImageCredit,
    ),
  );
  const primaryCover = covers.find((cover) => cover.url.trim()) ?? null;
  const coverUrl = primaryCover?.url ?? "";
  const coverCredit = primaryCover?.credit ?? "";
  const coverGalleryJson = useMemo(() => JSON.stringify(covers), [covers]);
  const [theme, setTheme] = useState<ArticleTheme>(initial?.theme ?? "auto");
  const [accent, setAccent] = useState<ArticleAccent>(initial?.accent ?? "auto");
  const [coverColor, setCoverColor] = useState(initial?.coverColor ?? "");
  const [themeHex, setThemeHex] = useState(initial?.themeHex ?? "");
  const [accentHex, setAccentHex] = useState(initial?.accentHex ?? "");
  const [coverColorState, setCoverColorState] = useState<
    "idle" | "reading" | "ready" | "blocked"
  >(initial?.coverColor ? "ready" : "idle");
  const [scheduledAt, setScheduledAt] = useState(toIstInputValue(initial?.scheduledFor));
  const scheduledIso = fromIstInputValue(scheduledAt) ?? "";
  const scheduledLabel = formatIstDateTime(scheduledIso);
  const isLive = initial?.status === "published";

  const [history, setHistory] = useState<string[]>([initial?.content ?? ""]);
  const [historyIndex, setHistoryIndex] = useState(0);

  const [dirty, setDirty] = useState(false);
  const [draftPhase, setDraftPhase] = useState<DraftPhase>(
    initial?.status === "draft" ? "saved" : "idle",
  );
  const [draftTimeLabel, setDraftTimeLabel] = useState<string>("");
  const [activeIntent, setActiveIntent] = useState<"draft" | "schedule" | "publish" | null>(null);
  const [guidedIssue, setGuidedIssue] = useState<{ field: string; message: string } | null>(null);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingBody, setUploadingBody] = useState(false);

  const shakeTarget = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.fromTo(
      el,
      { x: -7 },
      { x: 0, duration: 0.44, ease: "elastic.out(1.2, 0.3)", clearProps: "x" },
    );
  }, []);

  const revealErrorLocation = useCallback(
    (fieldKey: string, toastCopy?: string) => {
      const meta = ERROR_FIELD_MAP[fieldKey] ?? {
        targetId: "article-form-message",
        focusId: "article-title",
      };
      if (meta.group === "options" || meta.group === "advanced") {
        setInspectorOpen(true);
      }
      if (toastCopy) {
        toast.error(toastCopy);
      }
      window.requestAnimationFrame(() => {
        const targetEl = document.getElementById(meta.targetId);
        const focusEl = document.getElementById(meta.focusId);
        targetEl?.scrollIntoView({ behavior: "smooth", block: "center" });
        focusEl?.focus({ preventScroll: true });
        shakeTarget(targetEl);
      });
    },
    [shakeTarget],
  );

  useEffect(() => {
    if (state.status !== "error") return;
    clearQueuedPostChime();
    // Reveal after paint: opening the inspector and focusing a field are UI
    // side effects, and doing them synchronously in the effect body causes a
    // cascading render (flagged by react-hooks/set-state-in-effect).
    const frame = window.requestAnimationFrame(() => {
      const errorEntries = state.errors ? Object.entries(state.errors) : [];
      const firstValid = errorEntries.find(([, messages]) => messages && messages.length > 0);
      if (firstValid) {
        revealErrorLocation(firstValid[0], firstValid[1][0]);
        return;
      }
      if (state.message) {
        toast.error(state.message);
        const msgEl = document.getElementById("article-form-message");
        msgEl?.scrollIntoView({ behavior: "smooth", block: "center" });
        shakeTarget(msgEl);
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [state, revealErrorLocation, shakeTarget]);

  const [panel, setPanel] = useState<"none" | "link" | "mediaUrl" | "video">("none");
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false);
  const [bodyEditorFile, setBodyEditorFile] = useState<File | null>(null);
  const [linkLabel, setLinkLabel] = useState("");
  const [linkHref, setLinkHref] = useState("");
  const [mediaUrlInput, setMediaUrlInput] = useState("");
  const [mediaCaption, setMediaCaption] = useState("");
  const [videoUrlInput, setVideoUrlInput] = useState("");

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bodyFileRef = useRef<HTMLInputElement>(null);
  const coverColorSourceRef = useRef(initial?.coverImageUrl ?? "");
  const coverColorTimerRef = useRef<number | null>(null);
  const coverColorRequestRef = useRef(0);

  const contentJson = useMemo(() => {
    return JSON.stringify(markdownToTiptapDoc(content));
  }, [content]);

  const wordCount = useMemo(() => countWords(content), [content]);
  const estMinutes = useMemo(() => (content.trim() ? readingTime(content) : 0), [content]);

  const markDirty = (clearedField?: string) => {
    setDirty(true);
    setDraftPhase("unsaved");
    if (clearedField && guidedIssue?.field === clearedField) {
      setGuidedIssue(null);
    }
  };

  const applyContent = (nextText: string) => {
    contentRef.current = nextText;
    setContent(nextText);
  };

  const commitContent = (nextText: string) => {
    applyContent(nextText);
    markDirty("content");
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
    applyContent(history[nextIndex] ?? "");
    markDirty("content");
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const nextIndex = historyIndex + 1;
    setHistoryIndex(nextIndex);
    applyContent(history[nextIndex] ?? "");
    markDirty("content");
  };

  useEffect(() => {
    if (!dirty || pending) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, pending]);

  useEffect(() => {
    if (!inspectorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setInspectorOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectorOpen]);

  const readCoverColor = (url: string) => {
    const trimmed = url.trim();
    if (!trimmed) return;

    if (trimmed !== coverColorSourceRef.current) {
      coverColorSourceRef.current = trimmed;
      setCoverColor("");
    }
    setCoverColorState("reading");
    const requestId = coverColorRequestRef.current + 1;
    coverColorRequestRef.current = requestId;

    const image = new Image();
    image.crossOrigin = "anonymous";
    image.decoding = "async";
    image.onload = () => {
      if (requestId !== coverColorRequestRef.current) return;
      try {
        const size = 48;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const context = canvas.getContext("2d", { willReadFrequently: true });
        if (!context) throw new Error("Canvas is unavailable.");
        context.drawImage(image, 0, 0, size, size);
        const pixels = context.getImageData(0, 0, size, size).data;
        const hex = dominantColorFromPixels(pixels, size, size);
        if (!hex) throw new Error("No colour found.");
        setCoverColor(hex);
        setCoverColorState("ready");
      } catch {
        setCoverColorState("blocked");
      }
    };
    image.onerror = () => {
      if (requestId === coverColorRequestRef.current) setCoverColorState("blocked");
    };
    image.src = trimmed;
  };

  const scheduleCoverColor = (url: string) => {
    if (coverColorTimerRef.current) window.clearTimeout(coverColorTimerRef.current);
    coverColorRequestRef.current += 1;
    if (!url.trim()) {
      coverColorSourceRef.current = "";
      setCoverColor("");
      setCoverColorState("idle");
      return;
    }
    setCoverColorState("reading");
    coverColorTimerRef.current = window.setTimeout(() => readCoverColor(url), 450);
  };

  useEffect(() => {
    return () => {
      if (coverColorTimerRef.current) window.clearTimeout(coverColorTimerRef.current);
    };
  }, []);

  const uploadCoverFile = useCallback(async (file: File): Promise<string | null> => {
    setUploadingCover(true);
    try {
      const prepared = await compressImageIfNeeded(file);
      const formData = new FormData();
      formData.append("purpose", "cover");
      formData.append("file", prepared);

      const response = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        toast.error(data.error ?? "Upload failed.");
        return null;
      }
      toast.success("Cover uploaded.");
      return data.url;
    } catch {
      toast.error("Could not upload the file right now.");
      return null;
    } finally {
      setUploadingCover(false);
    }
  }, []);

  const handleCoversChange = (next: ArticleCoverItem[]) => {
    setCovers(next);
    markDirty("coverImageUrl");
    const nextPrimary = next.find((cover) => cover.url.trim())?.url ?? "";
    if (nextPrimary !== coverColorSourceRef.current) scheduleCoverColor(nextPrimary);
  };

  const skinPreview = useMemo(
    () =>
      resolveArticleSkin({
        theme,
        accent,
        themeHex: theme === "custom" ? themeHex : null,
        accentHex: accent === "custom" ? accentHex : null,
        coverColor,
        coverImageUrl: coverUrl,
        seed: initial?.id ?? (title || "new-article"),
      }),
    [theme, accent, themeHex, accentHex, coverColor, coverUrl, initial?.id, title],
  );

  // Debounced background draft auto-save (never touches live published items).
  useEffect(() => {
    if (!dirty || pending || initial?.status === "published" || initial?.status === "scheduled") return;
    if (title.trim().length < 4 || content.trim().length < 20) return;

    const timer = window.setTimeout(async () => {
      setDraftPhase("saving");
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
            coverImageCredit: coverCredit,
            coverGalleryJson,
            theme,
            accent,
            coverColor,
            themeHex,
            accentHex,
            tags,
            collaborators,
            seoTitle,
            metaDescription,
            canonicalUrl,
            seriesTitle,
            seriesOrder,
            content,
            contentJson,
          }),
        });
        if (!res.ok) {
          setDraftPhase("error");
          return;
        }
        const data = (await res.json()) as { articleId?: string; savedAt?: string; skipped?: boolean };
        if (data.articleId && !articleId) {
          setArticleId(data.articleId);
        }
        if (data.savedAt) {
          setDirty(false);
          setDraftPhase("saved");
          const savedTime = new Intl.DateTimeFormat("en-IN", {
            timeStyle: "short",
            timeZone: "Asia/Kolkata",
          }).format(new Date(data.savedAt));
          setDraftTimeLabel(savedTime);
          window.requestAnimationFrame(() => {
            if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
            gsap.fromTo(
              "[data-draft-pill]",
              { scale: 0.92 },
              { scale: 1, duration: 0.42, ease: "back.out(2.2)", clearProps: "scale" },
            );
            gsap.fromTo(
              "[data-draft-check]",
              { scale: 0, rotate: -45 },
              { scale: 1, rotate: 0, duration: 0.4, ease: "back.out(2.4)", clearProps: "transform" },
            );
          });
        }
      } catch {
        setDraftPhase("error");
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
    coverCredit,
    coverGalleryJson,
    theme,
    accent,
    coverColor,
    themeHex,
    accentHex,
    tags,
    collaborators,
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
    const current = contentRef.current;
    if (!el) {
      commitContent(current ? `${current}\n${snippet}` : snippet);
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const next = `${current.slice(0, start)}${snippet}${current.slice(end)}`;
    commitContent(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const wrapSelection = (before: string, after: string, placeholder: string) => {
    const el = textareaRef.current;
    const current = contentRef.current;
    if (!el) {
      insertAtCursor(`${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    const selected = current.slice(start, end) || placeholder;
    const next = `${current.slice(0, start)}${before}${selected}${after}${current.slice(end)}`;
    commitContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    });
  };

  const performBodyUpload = async (file: File) => {
    setUploadingBody(true);
    try {
      const prepared = await compressImageIfNeeded(file);
      const formData = new FormData();
      formData.append("purpose", "article");
      formData.append("file", prepared);

      const response = await fetch("/api/media/upload", {
        method: "POST",
        body: formData,
      });
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok || !data.url) {
        throw new Error(data.error ?? "Upload failed.");
      }

      const cleanAlt = file.name.replace(/\.[^.]+$/, "").replace(/[[\]]/g, "") || "Visual";
      insertAtCursor(`\n![${cleanAlt}](${data.url})\n`);
      toast.success("Image or GIF added.");
    } finally {
      setUploadingBody(false);
    }
  };

  const uploadBodyImage = async (file: File) => {
    if (!file.type.startsWith("image/")) return;
    if (file.type === "image/gif") {
      try {
        await performBodyUpload(file);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not upload the file right now.");
      }
      return;
    }
    setBodyEditorFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLTextAreaElement>) => {
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) {
      e.preventDefault();
      void uploadBodyImage(file);
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
    if (file) {
      e.preventDefault();
      void uploadBodyImage(file);
      return;
    }

    const text = e.clipboardData.getData("text/plain").trim();
    if (!text) return;
    if (!/^<iframe\b/i.test(text) && text.includes("\n")) return;
    const media = classifyMediaUrl(text);
    if (!media) return;
    e.preventDefault();
    insertAtCursor(`\n${media.src}\n`);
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
    const safeSrc = sanitizeImageSrc(url);
    if (!safeSrc) {
      toast.error("Paste a direct image or GIF link (https://…jpg, .png, .webp, .gif).");
      return;
    }
    const alt = mediaCaption.trim() || "Visual";
    const safeCap = mediaCaption.trim().replace(/"/g, "");
    const markdown = safeCap
      ? `\n![${alt}](${safeSrc} "${safeCap}")\n`
      : `\n![${alt}](${safeSrc})\n`;
    insertAtCursor(markdown);
    setMediaUrlInput("");
    setMediaCaption("");
    setPanel("none");
  };

  const handleInsertEmbed = () => {
    const raw = videoUrlInput.trim();
    if (!raw) return;
    const media = classifyMediaUrl(raw);
    if (!media) {
      toast.error(
        "Paste a YouTube/Vimeo link or embed code, an MP4/WebM or MP3/WAV URL, or an image/GIF link.",
      );
      return;
    }
    insertAtCursor(`\n${media.src}\n`);
    setVideoUrlInput("");
    setPanel("none");
  };

  const handleInsertSearchResult = (item: MediaSearchItem) => {
    const alt =
      (item.alt || item.title || "Visual")
        .replace(/[[\]()]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120) || "Visual";
    const caption = (item.credit || `${item.title} · ${item.license}`)
      .replace(/"/g, "'")
      .trim()
      .slice(0, 190);
    insertAtCursor(`\n![${alt}](${item.url} "${caption}")\n`);
    toast.success(item.kind === "gif" ? "GIF added with credit." : "Image added with credit.");
  };

  const publishLabel = pending && activeIntent === "publish"
    ? "Saving…"
    : initial?.status === "published"
      ? "Update"
      : initial?.status === "scheduled"
        ? "Publish now"
        : needsFirstApproval
          ? "Submit"
          : "Publish";

  const setTomorrowMorning = () => {
    const next = new Date(Date.now() + 86_400_000);
    setScheduledAt(`${toIstInputValue(next.toISOString()).slice(0, 10)}T07:00`);
    markDirty("scheduledFor");
  };

  const hasFieldError = (key: string) =>
    Boolean(guidedIssue?.field === key || state.errors?.[key]?.length);

  const guideClientError = (fieldKey: string, message: string) => {
    setGuidedIssue({ field: fieldKey, message });
    revealErrorLocation(fieldKey, message);
  };

  const mentionHandles = useMemo(() => extractMentionUsernames(content), [content]);
  const tagCount = useMemo(() => countDistinctTagTokens(tags), [tags]);
  const selectedCollabs = useMemo(() => parseRawCollaboratorList(collaborators), [collaborators]);
  const selectedSubject = subjects.find((s) => s.id === subjectId) ?? null;

  const hasInspectorDetails = Boolean(
    subjectId ||
      tags.trim() ||
      seriesTitle.trim() ||
      collaborators.trim() ||
      scheduledIso ||
      seoTitle.trim() ||
      metaDescription.trim() ||
      canonicalUrl.trim() ||
      summary.trim(),
  );

  const toggleCollaboratorHandle = (handle: string) => {
    const clean = handle.toLowerCase();
    if (selectedCollabs.includes(clean)) {
      const next = selectedCollabs.filter((h) => h !== clean);
      setCollaborators(next.join(", "));
      setDirty(true);
      return;
    }
    if (selectedCollabs.length >= MAX_ARTICLE_COAUTHORS) {
      toast.error(
        `Maximum ${MAX_ARTICLE_COAUTHORS} co-authors allowed (${MAX_ARTICLE_COAUTHORS + 1} collaborators total including you).`,
      );
      return;
    }
    setCollaborators([...selectedCollabs, clean].join(", "));
    setDirty(true);
  };

  const handleFormSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const rawIntent = submitter?.value;
    const intent: "draft" | "schedule" | "publish" =
      rawIntent === "draft" || rawIntent === "schedule" ? rawIntent : "publish";

    if (title.trim().length < 4) {
      event.preventDefault();
      guideClientError("title", "Write at least 4 characters for the title.");
      return;
    }

    if (content.trim().length < 20) {
      event.preventDefault();
      guideClientError("content", "Write at least 20 characters in the article body.");
      return;
    }

    if (mentionHandles.length > MAX_ARTICLE_MENTIONS) {
      event.preventDefault();
      guideClientError(
        "content",
        `Use at most ${MAX_ARTICLE_MENTIONS} @mentions (${mentionHandles.length} found).`,
      );
      return;
    }

    if (tagCount > MAX_ARTICLE_TAGS) {
      event.preventDefault();
      guideClientError(
        "tags",
        `Use at most ${MAX_ARTICLE_TAGS} hashtags (${tagCount} entered).`,
      );
      return;
    }

    if (selectedCollabs.length > MAX_ARTICLE_COAUTHORS) {
      event.preventDefault();
      guideClientError(
        "collaborators",
        `Choose up to ${MAX_ARTICLE_COAUTHORS} co-authors.`,
      );
      return;
    }

    if ((intent === "schedule" || intent === "publish") && !coverUrl.trim()) {
      event.preventDefault();
      guideClientError("coverImageUrl", "Add a cover image or GIF before publishing.");
      return;
    }

    if (intent === "schedule") {
      if (!scheduledIso) {
        event.preventDefault();
        guideClientError("scheduledFor", "Pick an IST publish date and time first.");
        return;
      }
      const slot = validateScheduledFor(scheduledIso);
      if (!slot.ok) {
        event.preventDefault();
        guideClientError("scheduledFor", slot.error);
        return;
      }
    }

    setGuidedIssue(null);
    setActiveIntent(intent);
    if (intent !== "draft") queuePostChime(intent);
  };

  const statusNotice = initial
    ? articleStatusMessage({
        status: initial.status,
        scheduledFor: initial.scheduledFor ?? null,
        rejectionReason: initial.rejectionReason,
      })
    : null;

  const toolBtn =
    "inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-card hover:text-paper disabled:opacity-35";

  return (
    <div>
      <form
        noValidate
        action={action}
        onSubmit={handleFormSubmit}
        aria-busy={pending}
        className="relative"
      >
        <Honeypot />
        <input type="hidden" name="startedAt" value={startedAt} />
        <input type="hidden" name="contentJson" value={contentJson} />
        {articleId ? <input type="hidden" name="articleId" value={articleId} /> : null}
        <input type="hidden" name="coverImageUrl" value={coverUrl} />
        <input type="hidden" name="coverImageCredit" value={coverCredit} />
        <input type="hidden" name="coverGalleryJson" value={coverGalleryJson} />
        <input type="hidden" name="theme" value={theme} />
        <input type="hidden" name="accent" value={accent} />
        <input type="hidden" name="coverColor" value={coverColor} />
        <input type="hidden" name="scheduledFor" value={isLive ? "" : scheduledIso} />

        {/* Sticky Minimal Studio Header */}
        <header className="sticky top-0 z-30 border-b border-line/80 bg-ink/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href={authorUsername ? `/u/${authorUsername}` : "/articles"}
                aria-label="Back to profile"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-line/80 bg-forest/40 text-muted transition-colors hover:border-paper/30 hover:text-paper"
              >
                <ArrowLeft className="size-4" aria-hidden />
              </Link>
              <div className="flex min-w-0 items-center gap-2">
                <span className="truncate text-sm font-medium text-paper">
                  {initial ? "Edit" : "New article"}
                </span>
                <DraftStatusPill
                  phase={pending && activeIntent === "draft" ? "saving" : draftPhase}
                  timeLabel={draftTimeLabel}
                  needsMoreText={dirty && (title.trim().length < 4 || content.trim().length < 20)}
                />
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setInspectorOpen((prev) => !prev)}
                aria-expanded={inspectorOpen}
                aria-controls="article-inspector-panel"
                className={`relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors lg:hidden ${
                  inspectorOpen
                    ? "border-lime/50 bg-lime/10 text-lime"
                    : "border-line bg-forest/40 text-muted hover:text-paper"
                }`}
              >
                <SlidersHorizontal className="size-3.5" aria-hidden />
                <span className="hidden sm:inline">Settings</span>
                {hasInspectorDetails ? (
                  <span className="size-1.5 rounded-full bg-lime" aria-hidden />
                ) : null}
              </button>

              <Button
                type="submit"
                name="intent"
                value="draft"
                variant="outline"
                size="sm"
                className="h-9 px-3 text-xs"
                disabled={pending || uploadingBody || uploadingCover}
              >
                {pending && activeIntent === "draft" ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                ) : (
                  "Draft"
                )}
              </Button>

              {!isLive ? (
                <Button
                  type="submit"
                  name="intent"
                  value="schedule"
                  variant="outline"
                  size="sm"
                  className="h-9 px-2.5 text-xs sm:px-3"
                  disabled={pending || uploadingBody || uploadingCover}
                  title={
                    !coverUrl.trim()
                      ? "Add a cover first"
                      : scheduledIso
                        ? `Schedule for ${scheduledLabel ?? "selected time"}`
                        : "Pick a publish time in Settings"
                  }
                  onClick={() => primePostAudio()}
                >
                  <CalendarClock className="size-3.5 sm:mr-1" aria-hidden />
                  <span className="hidden sm:inline">
                    {initial?.status === "scheduled"
                      ? "Reschedule"
                      : needsFirstApproval
                        ? "Request"
                        : "Schedule"}
                  </span>
                </Button>
              ) : null}

              <Button
                type="submit"
                name="intent"
                value="publish"
                variant="primary"
                size="sm"
                className="h-9 px-3.5 text-xs font-semibold"
                disabled={pending || uploadingBody || uploadingCover}
                title={!coverUrl.trim() ? "Add a cover first" : undefined}
                onClick={() => primePostAudio()}
              >
                {publishLabel}
              </Button>
            </div>
          </div>
        </header>

        {/* Main Studio Split Layout */}
        <div className="mx-auto grid max-w-[1380px] grid-cols-1 gap-6 px-4 pt-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10 lg:px-8 lg:pt-8">
          {/* LEFT: Distraction-free Writing Canvas */}
          <div className="mx-auto w-full max-w-[780px] space-y-5">
            {statusNotice ? (
              <div
                className={`rounded-xl border px-4 py-3 text-xs leading-relaxed sm:text-sm ${
                  initial?.status === "scheduled"
                    ? "border-lime/35 bg-lime/8 text-paper"
                    : "border-[#6d3a30] bg-[#2a1714] text-[#f0c5ba]"
                }`}
              >
                {statusNotice}
              </div>
            ) : null}

            <div id="article-form-message" className="scroll-mt-24">
              <FormMessage state={state} />
            </div>

            {/* Cover Strip */}
            <div id="article-cover-section" className="scroll-mt-24">
              <ArticleCoverManager
                covers={covers}
                onChange={handleCoversChange}
                onUpload={uploadCoverFile}
                uploading={uploadingCover}
                onDirty={() => markDirty("coverImageUrl")}
                invalid={hasFieldError("coverImageUrl")}
              />
              {guidedIssue?.field === "coverImageUrl" ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#f0c5ba]">
                  <AlertCircle className="size-3.5 shrink-0 text-[#e07a68]" aria-hidden />
                  {guidedIssue.message}
                </p>
              ) : (
                <FieldError errors={state.errors} name="coverImageUrl" id="article-cover-error" />
              )}
            </div>

            {/* Seamless Title */}
            <div
              id="article-title-section"
              className={`scroll-mt-24 transition-colors ${
                hasFieldError("title")
                  ? "rounded-xl border border-[#e07a68]/80 bg-[#2a1714]/35 p-3"
                  : ""
              }`}
            >
              <label htmlFor="article-title" className="sr-only">
                Article title
              </label>
              <input
                id="article-title"
                name="title"
                type="text"
                minLength={4}
                maxLength={140}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  markDirty("title");
                }}
                placeholder="Article title…"
                className="w-full bg-transparent font-serif text-3xl leading-[1.15] tracking-[-0.02em] text-paper outline-none placeholder:text-muted/45 sm:text-4xl"
                aria-invalid={hasFieldError("title") || undefined}
              />
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted">
                {selectedSubject ? (
                  <span className="rounded-full border border-line bg-forest/50 px-2 py-0.5 font-mono text-paper/80">
                    {selectedSubject.code}
                  </span>
                ) : null}
                {seriesTitle.trim() ? (
                  <span className="rounded-full border border-line bg-forest/50 px-2 py-0.5 text-paper/80">
                    {seriesTitle.trim()}
                    {seriesOrder ? ` · Part ${seriesOrder}` : ""}
                  </span>
                ) : null}
                {scheduledLabel && !isLive ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-lime/10 px-2 py-0.5 text-lime">
                    <CalendarClock className="size-3" aria-hidden />
                    {scheduledLabel}
                  </span>
                ) : null}
                {wordCount > 0 ? (
                  <span className="font-mono">
                    {wordCount} words · {estMinutes} min read
                  </span>
                ) : null}
                {needsFirstApproval ? (
                  <span className="text-muted/80">First post reviewed before going live</span>
                ) : null}
              </div>
              {guidedIssue?.field === "title" ? (
                <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#f0c5ba]">
                  <AlertCircle className="size-3.5 shrink-0 text-[#e07a68]" aria-hidden />
                  {guidedIssue.message}
                </p>
              ) : (
                <FieldError errors={state.errors} name="title" id="article-title-error" />
              )}
            </div>

            {/* Body Editor Shell */}
            <div
              id="article-content-section"
              className={`scroll-mt-24 overflow-hidden rounded-2xl border transition-colors ${
                hasFieldError("content")
                  ? "border-[#e07a68] bg-[#2a1714]/30"
                  : "border-line/75 bg-forest/25"
              }`}
            >
              {/* Single-row Scrollable Toolbar */}
              <div className="flex items-center justify-between gap-2 border-b border-line/75 bg-ink/50 px-2.5 py-2">
                <div className="flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  <button type="button" title="Undo" aria-label="Undo" disabled={!canUndo} onClick={handleUndo} className={toolBtn}>
                    <Undo2 className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Redo" aria-label="Redo" disabled={!canRedo} onClick={handleRedo} className={toolBtn}>
                    <Redo2 className="size-3.5" aria-hidden />
                  </button>

                  <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-line" />

                  <button type="button" title="Heading 1" aria-label="Insert heading 1" onClick={() => insertAtCursor("\n# Section Title\n")} className={toolBtn}>
                    <Heading1 className="size-4" aria-hidden />
                  </button>
                  <button type="button" title="Heading 2" aria-label="Insert heading 2" onClick={() => insertAtCursor("\n## Heading\n")} className={toolBtn}>
                    <Heading2 className="size-4" aria-hidden />
                  </button>
                  <button type="button" title="Heading 3" aria-label="Insert heading 3" onClick={() => insertAtCursor("\n### Subheading\n")} className={toolBtn}>
                    <Heading3 className="size-4" aria-hidden />
                  </button>
                  <button type="button" title="Bold" aria-label="Bold text" onClick={() => wrapSelection("**", "**", "bold text")} className={toolBtn}>
                    <Bold className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Italic" aria-label="Italic text" onClick={() => wrapSelection("*", "*", "italic text")} className={toolBtn}>
                    <Italic className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Strikethrough" aria-label="Strikethrough text" onClick={() => wrapSelection("~~", "~~", "struck text")} className={toolBtn}>
                    <Strikethrough className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Highlight" aria-label="Highlight text" onClick={() => wrapSelection("==", "==", "highlighted text")} className={toolBtn}>
                    <Highlighter className="size-3.5" aria-hidden />
                  </button>

                  <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-line" />

                  <button type="button" title="Bullet list" aria-label="Insert bullet list" onClick={() => insertAtCursor("\n- Point one\n- Point two\n")} className={toolBtn}>
                    <List className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Numbered list" aria-label="Insert numbered list" onClick={() => insertAtCursor("\n1. First step\n2. Second step\n")} className={toolBtn}>
                    <ListOrdered className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="To-do list" aria-label="Insert to-do list" onClick={() => insertAtCursor("\n- [ ] First task\n- [ ] Second task\n")} className={toolBtn}>
                    <ListChecks className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Quote" aria-label="Insert quote" onClick={() => insertAtCursor("\n> Key takeaway\n")} className={toolBtn}>
                    <Quote className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Code block" aria-label="Insert code block" onClick={() => insertAtCursor("\n```sql\nSELECT * FROM students;\n```\n")} className={toolBtn}>
                    <Code2 className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Callout block" aria-label="Insert callout block" onClick={() => insertAtCursor("\n:::callout note\nKey takeaway\n:::\n")} className={toolBtn}>
                    <Info className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Toggle block" aria-label="Insert toggle block" onClick={() => insertAtCursor("\n:::toggle Click to reveal\nHidden detail\n:::\n")} className={toolBtn}>
                    <ChevronsUpDown className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Table" aria-label="Insert table" onClick={() => insertAtCursor("\n| Concept | Summary |\n| --- | --- |\n| 1NF | Atomic values |\n")} className={toolBtn}>
                    <Table2 className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Divider" aria-label="Insert horizontal separator" onClick={() => insertAtCursor("\n---\n")} className={toolBtn}>
                    <Minus className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" title="Table of contents" aria-label="Insert table of contents" onClick={() => insertAtCursor("\n:::toc\n")} className={toolBtn}>
                    <ListTree className="size-3.5" aria-hidden />
                  </button>

                  <span aria-hidden className="mx-1 h-4 w-px shrink-0 bg-line" />

                  <button
                    type="button"
                    title="Insert link"
                    aria-label="Insert link"
                    onClick={() => setPanel((p) => (p === "link" ? "none" : "link"))}
                    className={`${toolBtn} ${panel === "link" ? "bg-lime/15 text-lime" : ""}`}
                  >
                    <Link2 className="size-3.5" aria-hidden />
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
                        void uploadBodyImage(file).finally(() => {
                          input.value = "";
                        });
                      }
                    }}
                  />
                  <button
                    type="button"
                    title="Upload image or GIF"
                    aria-label="Upload image or GIF"
                    disabled={uploadingBody}
                    onClick={() => bodyFileRef.current?.click()}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs text-lime transition-colors hover:bg-card disabled:opacity-50"
                  >
                    {uploadingBody ? (
                      <Loader2 className="size-3.5 animate-spin" aria-hidden />
                    ) : (
                      <ImagePlus className="size-3.5" aria-hidden />
                    )}
                    <span className="hidden sm:inline">Upload</span>
                  </button>
                  <button
                    type="button"
                    title="Find image or GIF"
                    aria-label="Find image or GIF"
                    onClick={() => setMediaPickerOpen(true)}
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md px-2 text-xs text-paper/85 transition-colors hover:bg-card hover:text-lime"
                  >
                    <Search className="size-3.5" aria-hidden />
                    <span className="hidden sm:inline">Find</span>
                  </button>
                  <button
                    type="button"
                    title="Image or GIF URL"
                    aria-label="Image or GIF URL"
                    onClick={() => setPanel((p) => (p === "mediaUrl" ? "none" : "mediaUrl"))}
                    className={`${toolBtn} ${panel === "mediaUrl" ? "bg-lime/15 text-lime" : ""}`}
                  >
                    <Film className="size-3.5" aria-hidden />
                  </button>
                  <button
                    type="button"
                    title="Video or audio embed"
                    aria-label="Video or audio embed"
                    onClick={() => setPanel((p) => (p === "video" ? "none" : "video"))}
                    className={`${toolBtn} ${panel === "video" ? "bg-lime/15 text-lime" : ""}`}
                  >
                    <Video className="size-3.5" aria-hidden />
                  </button>
                </div>

                {/* Write / Preview Switch */}
                <div className="flex shrink-0 rounded-lg border border-line/80 bg-ink p-0.5">
                  <button
                    type="button"
                    onClick={() => setMode("write")}
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                      mode === "write" ? "bg-card text-lime" : "text-muted hover:text-paper"
                    }`}
                  >
                    <PenLine className="size-3" aria-hidden />
                    <span className="hidden sm:inline">Write</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("preview")}
                    className={`inline-flex h-7 items-center gap-1 rounded-md px-2.5 text-xs font-medium transition-colors ${
                      mode === "preview" ? "bg-card text-lime" : "text-muted hover:text-paper"
                    }`}
                  >
                    <Eye className="size-3" aria-hidden />
                    <span className="hidden sm:inline">Preview</span>
                  </button>
                </div>
              </div>

              {/* Inline Media/Link Pop-in Panels */}
              {panel === "link" ? (
                <div className="flex flex-wrap items-end gap-2.5 border-b border-line/70 bg-ink/70 p-3">
                  <div className="min-w-[140px] flex-1">
                    <label className="label mb-1 block text-muted">Text</label>
                    <input
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Link label"
                      className="field min-h-9 py-1.5 text-sm"
                    />
                  </div>
                  <div className="min-w-[180px] flex-[2]">
                    <label className="label mb-1 block text-muted">URL</label>
                    <input
                      type="url"
                      value={linkHref}
                      onChange={(e) => setLinkHref(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleInsertLink();
                        }
                      }}
                      placeholder="https://…"
                      className="field min-h-9 py-1.5 text-sm"
                    />
                  </div>
                  <Button type="button" size="sm" onClick={handleInsertLink}>
                    Insert
                  </Button>
                </div>
              ) : null}

              {panel === "mediaUrl" ? (
                <div className="flex flex-wrap items-end gap-2.5 border-b border-line/70 bg-ink/70 p-3">
                  <div className="min-w-[180px] flex-[2]">
                    <label className="label mb-1 block text-muted">Image / GIF URL</label>
                    <input
                      type="url"
                      value={mediaUrlInput}
                      onChange={(e) => setMediaUrlInput(e.target.value)}
                      placeholder="https://…gif"
                      className="field min-h-9 py-1.5 text-sm"
                    />
                  </div>
                  <div className="min-w-[130px] flex-1">
                    <label className="label mb-1 block text-muted">Alt / caption</label>
                    <input
                      type="text"
                      value={mediaCaption}
                      onChange={(e) => setMediaCaption(e.target.value)}
                      placeholder="Diagram"
                      className="field min-h-9 py-1.5 text-sm"
                    />
                  </div>
                  <Button type="button" size="sm" onClick={handleInsertMediaUrl}>
                    Embed
                  </Button>
                </div>
              ) : null}

              {panel === "video" ? (
                <div className="flex flex-wrap items-end gap-2.5 border-b border-line/70 bg-ink/70 p-3">
                  <div className="min-w-[200px] flex-[3]">
                    <label className="label mb-1 block text-muted">YouTube, Vimeo, MP4, MP3 or embed</label>
                    <input
                      type="url"
                      value={videoUrlInput}
                      onChange={(e) => setVideoUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleInsertEmbed();
                        }
                      }}
                      placeholder="https://youtube.com/watch?v=…"
                      className="field min-h-9 py-1.5 text-sm"
                    />
                  </div>
                  <Button type="button" size="sm" onClick={handleInsertEmbed}>
                    Embed
                  </Button>
                </div>
              ) : null}

              {mode === "write" ? (
                <div className="p-4 sm:p-6">
                  <textarea
                    ref={textareaRef}
                    id="article-content"
                    name="content"
                    minLength={20}
                    maxLength={40000}
                    rows={18}
                    value={content}
                    onChange={(e) => commitContent(e.target.value)}
                    onDrop={handleDrop}
                    onPaste={handlePaste}
                    placeholder="Start writing… (Markdown supported — drop or paste images, GIFs, or video links directly)"
                    className="min-h-[400px] w-full resize-y bg-transparent font-sans text-[15px] leading-[1.75] text-paper outline-none placeholder:text-muted/50 sm:min-h-[480px] sm:text-base"
                    aria-invalid={hasFieldError("content") || undefined}
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-2.5 font-mono text-[11px] text-muted">
                    <span>{wordCount} words{estMinutes ? ` · ${estMinutes}m` : ""}</span>
                    <div className="flex items-center gap-3">
                      <span className={mentionHandles.length > MAX_ARTICLE_MENTIONS ? "font-semibold text-[#e07a68]" : ""}>
                        @{mentionHandles.length}/{MAX_ARTICLE_MENTIONS}
                      </span>
                      <span>{content.length}/40000</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="min-h-[420px] p-5 sm:p-8">
                  <input type="hidden" name="content" value={content} />
                  {content.trim() ? (
                    <TiptapRenderer contentJson={contentJson} fallbackMarkdown={content} />
                  ) : (
                    <p className="text-sm text-muted">Nothing to preview yet.</p>
                  )}
                </div>
              )}
            </div>
            {guidedIssue?.field === "content" ? (
              <p className="-mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#f0c5ba]">
                <AlertCircle className="size-3.5 shrink-0 text-[#e07a68]" aria-hidden />
                {guidedIssue.message}
              </p>
            ) : (
              <FieldError errors={state.errors} name="content" id="article-content-error" />
            )}

            <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />
          </div>

          {/* Mobile Drawer Backdrop */}
          {inspectorOpen ? (
            <button
              type="button"
              aria-label="Close settings"
              onClick={() => setInspectorOpen(false)}
              className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
            />
          ) : null}

          {/* RIGHT: Sticky Inspector Sidebar (Desktop) / Slide-up Drawer (Mobile) */}
          <aside
            id="article-inspector-panel"
            aria-label="Article settings"
            className={`${
              inspectorOpen
                ? "fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-line bg-[#0e110f] p-5 shadow-2xl"
                : "hidden"
            } space-y-5 lg:sticky lg:top-[76px] lg:block lg:max-h-[calc(100dvh-96px)] lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-line/75 lg:bg-forest/25 lg:p-4 lg:shadow-none`}
          >
            <div className="flex items-center justify-between border-b border-line/70 pb-3 lg:pb-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-paper/90">
                <SlidersHorizontal className="size-3.5 text-lime" aria-hidden />
                Post settings
              </span>
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                aria-label="Close settings"
                className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-card hover:text-paper lg:hidden"
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            {/* Publish Schedule */}
            <section id="article-scheduled-section" className="scroll-mt-24 space-y-2.5">
              <div className="flex items-center justify-between">
                <label htmlFor="article-scheduled-at" className="inline-flex items-center gap-1.5 text-xs font-medium text-paper">
                  <CalendarClock className="size-3.5 text-lime" aria-hidden />
                  Publish time (IST)
                </label>
                {!isLive ? (
                  <button
                    type="button"
                    onClick={setTomorrowMorning}
                    className="text-[11px] font-medium text-lime hover:underline"
                  >
                    Tomorrow 7 AM
                  </button>
                ) : null}
              </div>
              <input
                id="article-scheduled-at"
                type="datetime-local"
                value={scheduledAt}
                disabled={isLive}
                onChange={(e) => {
                  setScheduledAt(e.target.value);
                  markDirty("scheduledFor");
                }}
                aria-invalid={hasFieldError("scheduledFor") || undefined}
                className={`field min-h-9 text-xs disabled:opacity-50 ${
                  hasFieldError("scheduledFor") ? "border-[#e07a68]" : ""
                }`}
              />
              {scheduledLabel && !isLive ? (
                <p className="text-[11px] text-lime">{scheduledLabel}</p>
              ) : isLive ? (
                <p className="text-[11px] text-muted">Live — updates apply immediately.</p>
              ) : null}
              {guidedIssue?.field === "scheduledFor" ? (
                <p className="inline-flex items-center gap-1.5 text-xs text-[#f0c5ba]">
                  <AlertCircle className="size-3.5 shrink-0 text-[#e07a68]" aria-hidden />
                  {guidedIssue.message}
                </p>
              ) : (
                <FieldError errors={state.errors} name="scheduledFor" id="article-scheduled-error" />
              )}
            </section>

            {/* Organization: Subject, Tags, Series, Summary */}
            <section className="space-y-3 border-t border-line/60 pt-4">
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-paper">
                <Layers className="size-3.5 text-lime" aria-hidden />
                Details
              </p>

              <div>
                <label htmlFor="article-subject" className="mb-1 block text-[11px] text-muted">
                  Subject
                </label>
                <select
                  id="article-subject"
                  name="subjectId"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setDirty(true);
                  }}
                  className="field min-h-9 text-xs"
                >
                  <option value="">General study</option>
                  {subjects.map((subject) => (
                    <option key={subject.id} value={subject.id}>
                      Sem {subject.semester} · {subject.code} · {subject.name}
                    </option>
                  ))}
                </select>
                <FieldError errors={state.errors} name="subjectId" id="article-subject-error" />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="article-tags" className="text-[11px] text-muted">
                    Hashtags
                  </label>
                  <span className={`font-mono text-[10px] ${tagCount > MAX_ARTICLE_TAGS ? "text-[#e07a68]" : "text-muted"}`}>
                    {tagCount}/{MAX_ARTICLE_TAGS}
                  </span>
                </div>
                <input
                  id="article-tags"
                  name="tags"
                  type="text"
                  maxLength={200}
                  value={tags}
                  onChange={(e) => {
                    setTags(e.target.value);
                    markDirty("tags");
                  }}
                  placeholder="dbms, sql, exam-prep"
                  className="field min-h-9 text-xs"
                  aria-invalid={hasFieldError("tags") || undefined}
                />
                {guidedIssue?.field === "tags" ? (
                  <p className="mt-1 text-xs text-[#f0c5ba]">{guidedIssue.message}</p>
                ) : (
                  <FieldError errors={state.errors} name="tags" id="article-tags-error" />
                )}
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-[1fr_72px] gap-2">
                  <div>
                    <label htmlFor="article-series-title" className="mb-1 block text-[11px] text-muted">
                      Series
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
                      placeholder="Optional series"
                      className="field min-h-9 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="article-series-order" className="mb-1 block text-[11px] text-muted">
                      Part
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
                      placeholder="1"
                      className="field min-h-9 text-xs"
                    />
                  </div>
                </div>
                <FieldError errors={state.errors} name="seriesTitle" id="article-series-title-error" />
                <FieldError errors={state.errors} name="seriesOrder" id="article-series-order-error" />

                {existingSeries.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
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
                          className={`rounded-full border px-2 py-0.5 text-[11px] transition-colors ${
                            active
                              ? "border-lime/50 bg-lime/10 text-lime"
                              : "border-line bg-ink/50 text-muted hover:text-paper"
                          }`}
                        >
                          {s.seriesTitle} #{s.nextOrder}
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>

              <div>
                <label htmlFor="article-summary" className="mb-1 block text-[11px] text-muted">
                  Summary
                </label>
                <textarea
                  id="article-summary"
                  name="summary"
                  rows={2}
                  maxLength={300}
                  value={summary}
                  onChange={(e) => {
                    setSummary(e.target.value);
                    setDirty(true);
                  }}
                  placeholder="Auto-filled if left blank"
                  className="field resize-y text-xs"
                />
                <FieldError errors={state.errors} name="summary" id="article-summary-error" />
              </div>
            </section>

            {/* Collaborators */}
            <section id="article-collaborators-section" className="scroll-mt-24 space-y-2.5 border-t border-line/60 pt-4">
              <div className="flex items-center justify-between">
                <label htmlFor="article-collaborators" className="inline-flex items-center gap-1.5 text-xs font-medium text-paper">
                  <Users className="size-3.5 text-lime" aria-hidden />
                  Co-authors
                </label>
                <span className={`font-mono text-[10px] ${selectedCollabs.length > MAX_ARTICLE_COAUTHORS ? "text-[#e07a68]" : "text-muted"}`}>
                  {selectedCollabs.length}/{MAX_ARTICLE_COAUTHORS}
                </span>
              </div>
              <input
                id="article-collaborators"
                name="collaborators"
                type="text"
                maxLength={240}
                value={collaborators}
                onChange={(e) => {
                  setCollaborators(e.target.value);
                  markDirty("collaborators");
                }}
                placeholder="@username, @username"
                className="field min-h-9 text-xs"
                aria-invalid={hasFieldError("collaborators") || undefined}
              />
              {collaboratorCandidates.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {collaboratorCandidates.slice(0, 12).map((candidate) => {
                    const lower = candidate.username.toLowerCase();
                    const picked = selectedCollabs.includes(lower);
                    const disabledAdd = !picked && selectedCollabs.length >= MAX_ARTICLE_COAUTHORS;
                    const avatar = candidate.avatarUrl
                      ? optimizeImageUrl(candidate.avatarUrl, { width: 48, height: 48, face: true })
                      : null;
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        disabled={disabledAdd}
                        onClick={() => toggleCollaboratorHandle(candidate.username)}
                        className={`inline-flex items-center gap-1 rounded-full border py-0.5 pl-0.5 pr-2 text-[11px] transition-colors disabled:opacity-40 ${
                          picked
                            ? "border-lime/60 bg-lime/12 text-lime"
                            : "border-line bg-ink/50 text-paper/80 hover:border-paper/30"
                        }`}
                      >
                        {avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={avatar} alt="" className="size-4 rounded-full object-cover" />
                        ) : (
                          <span className="flex size-4 items-center justify-center rounded-full bg-card font-mono text-[8px] text-lime">
                            {initials(candidate.name)}
                          </span>
                        )}
                        <span>@{candidate.username}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {guidedIssue?.field === "collaborators" ? (
                <p className="text-xs text-[#f0c5ba]">{guidedIssue.message}</p>
              ) : (
                <FieldError errors={state.errors} name="collaborators" id="article-collaborators-error" />
              )}
            </section>

            {/* Reading Skin */}
            <section className="space-y-3 border-t border-line/60 pt-4">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-xs font-medium text-paper">
                  <Palette className="size-3.5 text-lime" aria-hidden />
                  Reading skin
                </p>
                <span
                  aria-label={coverColor ? `Cover colour ${coverColor}` : "No cover colour"}
                  title={
                    coverColorState === "reading"
                      ? "Reading cover colour…"
                      : coverColorState === "blocked"
                        ? "Host blocks colour reading"
                        : coverColor || "Auto"
                  }
                  className="size-4 rounded-full border border-line"
                  style={{ backgroundColor: coverColor || "#2a2f28" }}
                />
              </div>

              <div>
                <label htmlFor="article-theme" className="mb-1 block text-[11px] text-muted">
                  Background
                </label>
                <select
                  id="article-theme"
                  value={theme}
                  onChange={(e) => {
                    const next = e.target.value as ArticleTheme;
                    setTheme(next);
                    if (next === "custom" && !themeHex) {
                      setThemeHex(coverColor || "#101512");
                    }
                    setDirty(true);
                  }}
                  className="field min-h-9 text-xs"
                >
                  {ARTICLE_THEME_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label} — {option.hint}
                    </option>
                  ))}
                </select>
                {theme === "custom" ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Custom background colour"
                      value={normaliseHex(themeHex) ?? "#101512"}
                      onChange={(e) => {
                        setThemeHex(e.target.value);
                        setDirty(true);
                      }}
                      className="h-8 w-10 shrink-0 cursor-pointer rounded border border-line bg-ink p-0.5"
                    />
                    <input
                      id="article-theme-hex"
                      name="themeHex"
                      type="text"
                      maxLength={7}
                      value={themeHex}
                      onChange={(e) => setThemeHex(e.target.value)}
                      onBlur={() => {
                        const normalised = normaliseHex(themeHex);
                        if (normalised) setThemeHex(normalised);
                      }}
                      placeholder="#101512"
                      className="field min-h-8 font-mono text-xs"
                    />
                  </div>
                ) : null}
                <FieldError errors={state.errors} name="themeHex" id="article-theme-hex-error" />
              </div>

              <fieldset>
                <legend className="mb-1.5 text-[11px] text-muted">Accent</legend>
                <div className="flex flex-wrap gap-1.5">
                  {ARTICLE_ACCENT_OPTIONS.map((option) => {
                    const swatch =
                      option.value === "auto"
                        ? coverColor || skinPreview.accentColor
                        : option.value === "custom"
                          ? normaliseHex(accentHex) ?? skinPreview.accentColor
                          : option.hex;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={accent === option.value}
                        onClick={() => {
                          setAccent(option.value);
                          if (option.value === "custom" && !accentHex) {
                            setAccentHex(skinPreview.accentColor);
                          }
                          setDirty(true);
                        }}
                        className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[11px] transition-colors ${
                          accent === option.value
                            ? "border-lime/50 bg-lime/10 text-paper"
                            : "border-line bg-ink/50 text-muted hover:text-paper"
                        }`}
                      >
                        <span
                          aria-hidden
                          className="size-2.5 rounded-full border border-line"
                          style={{ backgroundColor: swatch }}
                        />
                        {option.label}
                      </button>
                    );
                  })}
                </div>
                {accent === "custom" ? (
                  <div className="mt-2 flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="Custom link colour"
                      value={normaliseHex(accentHex) ?? "#c8f169"}
                      onChange={(e) => {
                        setAccentHex(e.target.value);
                        setDirty(true);
                      }}
                      className="h-8 w-10 shrink-0 cursor-pointer rounded border border-line bg-ink p-0.5"
                    />
                    <input
                      id="article-accent-hex"
                      name="accentHex"
                      type="text"
                      maxLength={7}
                      value={accentHex}
                      onChange={(e) => setAccentHex(e.target.value)}
                      onBlur={() => {
                        const normalised = normaliseHex(accentHex);
                        if (normalised) setAccentHex(normalised);
                      }}
                      placeholder="#c8f169"
                      className="field min-h-8 font-mono text-xs"
                    />
                  </div>
                ) : null}
                <FieldError errors={state.errors} name="accentHex" id="article-accent-hex-error" />
              </fieldset>

              <div
                className="rounded-lg border border-line/70 px-3 py-2 text-[11px]"
                style={{ backgroundColor: skinPreview.background, color: "#e6e8e1" }}
              >
                Preview · <span style={{ color: skinPreview.accentColor }}>Accent link</span>
              </div>
            </section>

            {/* SEO */}
            <details className="border-t border-line/60 pt-4" open={Boolean(seoTitle || metaDescription || canonicalUrl)}>
              <summary className="cursor-pointer select-none text-xs font-medium text-paper">
                SEO &amp; canonical
              </summary>
              <div className="mt-3 space-y-2.5">
                <div>
                  <label htmlFor="article-seo-title" className="mb-1 block text-[11px] text-muted">
                    SEO title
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
                    placeholder="Defaults to article title"
                    className="field min-h-9 text-xs"
                  />
                  <FieldError errors={state.errors} name="seoTitle" id="article-seo-title-error" />
                </div>
                <div>
                  <label htmlFor="article-meta-desc" className="mb-1 block text-[11px] text-muted">
                    Meta description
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
                    placeholder="Defaults to summary"
                    className="field resize-y text-xs"
                  />
                  <FieldError errors={state.errors} name="metaDescription" id="article-meta-desc-error" />
                </div>
                <div>
                  <label htmlFor="article-canonical" className="mb-1 block text-[11px] text-muted">
                    Canonical URL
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
                    placeholder="https://…"
                    className="field min-h-9 text-xs"
                  />
                  <FieldError errors={state.errors} name="canonicalUrl" id="article-canonical-error" />
                </div>
              </div>
            </details>

            <div className="border-t border-line/60 pt-4 lg:hidden">
              <button
                type="button"
                onClick={() => setInspectorOpen(false)}
                className="w-full rounded-lg border border-line bg-card py-2 text-xs font-medium text-paper"
              >
                Done
              </button>
            </div>
          </aside>
        </div>
      </form>

      {articleId ? (
        <div className="mx-auto mt-8 flex max-w-[1380px] justify-end px-4 sm:px-6 lg:px-8">
          <form action={deleteUserArticle}>
            <input type="hidden" name="id" value={articleId} />
            <Button type="submit" variant="danger" size="sm">
              <Trash2 className="size-3.5" aria-hidden />
              Delete article
            </Button>
          </form>
        </div>
      ) : null}

      <ArticleMediaPicker
        open={mediaPickerOpen}
        onClose={() => setMediaPickerOpen(false)}
        onInsert={handleInsertSearchResult}
      />

      <ImageEditorDialog
        open={bodyEditorFile !== null}
        file={bodyEditorFile}
        title="Crop your article image"
        description="Frame it like it should appear in the published article. GIFs skip this step."
        presets={BODY_IMAGE_PRESETS}
        initialPresetId="original"
        maxWidth={1600}
        quality={0.9}
        onClose={() => setBodyEditorFile(null)}
        onSave={async (cropped) => {
          await performBodyUpload(cropped);
          setBodyEditorFile(null);
        }}
      />
    </div>
  );
}
