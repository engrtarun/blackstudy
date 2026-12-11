"use client";

import { useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import {
  AlertCircle,
  Bold,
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
  Link2,
  List,
  ListChecks,
  ListOrdered,
  ListTree,
  Loader2,
  Minus,
  PenLine,
  Quote,
  Redo2,
  Search,
  Strikethrough,
  Table2,
  Trash2,
  Undo2,
  Users,
  Video,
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
import { initials } from "@/lib/utils";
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
        className="inline-flex items-center gap-1.5 rounded-full border border-lime/40 bg-lime/10 px-2.5 py-0.5 text-xs font-medium text-lime"
      >
        <Loader2 className="size-3 animate-spin" aria-hidden />
        <span>Saving draft…</span>
      </span>
    );
  }
  if (phase === "saved") {
    return (
      <span
        data-draft-pill
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full border border-lime/50 bg-lime/12 px-2.5 py-0.5 text-xs font-medium text-lime"
      >
        <CheckCircle2 data-draft-check className="size-3.5 shrink-0" aria-hidden />
        <span>Draft saved{timeLabel ? ` · ${timeLabel}` : ""}</span>
      </span>
    );
  }
  if (phase === "error") {
    return (
      <span
        data-draft-pill
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-1.5 rounded-full border border-[#e07a68]/50 bg-[#2a1714] px-2.5 py-0.5 text-xs font-medium text-[#f0c5ba]"
      >
        <AlertCircle className="size-3.5 shrink-0" aria-hidden />
        <span>Auto-save failed · click Save draft</span>
      </span>
    );
  }
  if (phase === "unsaved") {
    return (
      <span
        data-draft-pill
        className="inline-flex items-center gap-1.5 rounded-full border border-[#E86A28]/45 bg-[#E86A28]/10 px-2.5 py-0.5 text-xs text-[#f6b189]"
      >
        <span className="size-1.5 rounded-full bg-[#E86A28]" aria-hidden />
        <span>{needsMoreText ? "Unsaved · write title + 20 chars" : "Unsaved changes"}</span>
      </span>
    );
  }
  return <span className="label text-muted">Ready</span>;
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
}: {
  subjects: SubjectOption[];
  existingSeries?: SeriesOption[];
  collaboratorCandidates?: CollaboratorCandidateOption[];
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
  // Image uploads finish asynchronously, after the writer may have typed more.
  // Keep the latest text in a ref so the upload appends to it instead of the
  // stale `content` captured when the upload started.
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

  // Reading skin and publish time are power features. They stay collapsed so
  // the editor opens on the fields a first-time writer needs, and the
  // disclosure is opened by hand when the Schedule button (or a rejected
  // schedule) has to reveal the time field.
  const optionsDetailsRef = useRef<HTMLDetailsElement>(null);
  const advancedDetailsRef = useRef<HTMLDetailsElement>(null);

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
      if (meta.group === "options" && optionsDetailsRef.current) {
        optionsDetailsRef.current.open = true;
      }
      if (meta.group === "advanced" && advancedDetailsRef.current) {
        advancedDetailsRef.current.open = true;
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

  // Surface server-side validation failures directly to the exact failing control.
  useEffect(() => {
    if (state.status !== "error") return;
    // A failed submit leaves the queued chime stranded; drop it so a later
    // unrelated navigation cannot play a success tone. `dirty` is intentionally
    // left untouched: the submit no longer clears it optimistically, so autosave
    // re-arms on its own and the last edits survive a rejected submit.
    clearQueuedPostChime();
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
  // Tracks which URL the stored colour belongs to. A new cover must not inherit
  // the previous cover's tint if the new one cannot be read.
  const coverColorSourceRef = useRef(initial?.coverImageUrl ?? "");
  const coverColorTimerRef = useRef<number | null>(null);
  const coverColorRequestRef = useRef(0);

  const contentJson = useMemo(() => {
    return JSON.stringify(markdownToTiptapDoc(content));
  }, [content]);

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

  // Warn before leaving when edits have not yet been saved.
  useEffect(() => {
    if (!dirty || pending) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty, pending]);

  // Read the cover's dominant colour with a canvas. YouTube does the same thing
  // server-side for its description panel; a browser canvas keeps this free and
  // avoids a Worker decoding an image on every article view.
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

  // The 1-3 cover manager reuses this upload path so WebP compression and the
  // media API stay in one place.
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
        seed: initial?.id ?? (title || "new-article"),
      }),
    [theme, accent, themeHex, accentHex, coverColor, initial?.id, title],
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
      toast.success("Image or GIF added to your article.");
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

    // A pasted media URL or iframe embed becomes a block embed, the same way a
    // standalone URL line does — even when the cursor sits mid-paragraph.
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
    // A standalone URL line becomes the matching embed; iframe snippets are
    // normalized to their privacy-enhanced URL.
    insertAtCursor(`\n${media.src}\n`);
    setVideoUrlInput("");
    setPanel("none");
  };

  const handleInsertSearchResult = (item: MediaSearchItem) => {
    const alt = (item.alt || item.title || "Visual")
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

  const publishLabel = pending
    ? "Saving…"
    : initial?.status === "published"
      ? "Update article"
      : initial?.status === "scheduled"
        ? "Publish now"
        : needsFirstApproval
          ? "Submit for review"
          : "Publish article";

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
      guideClientError("title", "Title needed: write at least 4 characters for your article title.");
      return;
    }

    if (content.trim().length < 20) {
      event.preventDefault();
      guideClientError(
        "content",
        "Article body is too short — write at least 20 characters before saving.",
      );
      return;
    }

    if (mentionHandles.length > MAX_ARTICLE_MENTIONS) {
      event.preventDefault();
      guideClientError(
        "content",
        `Use at most ${MAX_ARTICLE_MENTIONS} @mentions in one article (${mentionHandles.length} found).`,
      );
      return;
    }

    if (tagCount > MAX_ARTICLE_TAGS) {
      event.preventDefault();
      guideClientError(
        "tags",
        `Use at most ${MAX_ARTICLE_TAGS} hashtags per article (${tagCount} entered).`,
      );
      return;
    }

    if (selectedCollabs.length > MAX_ARTICLE_COAUTHORS) {
      event.preventDefault();
      guideClientError(
        "collaborators",
        `Choose up to ${MAX_ARTICLE_COAUTHORS} co-authors (${MAX_ARTICLE_COAUTHORS + 1} contributors total including you).`,
      );
      return;
    }

    if ((intent === "schedule" || intent === "publish") && !coverUrl.trim()) {
      event.preventDefault();
      guideClientError(
        "coverImageUrl",
        "Cover required: upload a cover image/GIF or paste an image link first.",
      );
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
    // Queue the success chime only after every client-side check has passed,
    // so a blocked submit never leaves a stranded tone behind.
    if (intent !== "draft") queuePostChime(intent);
    // `dirty` stays true on purpose: a success redirects away (component
    // unmounts), and a failure keeps autosave armed so the edits are not lost.
    // The pending flag already silences the beforeunload guard during submit.
  };

  // What the Schedule button still needs before it can submit.
  const scheduleNeeds = isLive
    ? []
    : [
        ...(!coverUrl.trim() ? ["a cover image"] : []),
        ...(!scheduledIso ? ["a go-live time"] : []),
      ];

  return (
    <div className="space-y-6">
      {initial && articleStatusMessage({
        status: initial.status,
        scheduledFor: initial.scheduledFor ?? null,
        rejectionReason: initial.rejectionReason,
      }) ? (
        <div
          className={`rounded-sm border px-4 py-3 text-sm ${
            initial.status === "scheduled"
              ? "border-lime/40 bg-lime/10 text-paper"
              : "border-[#6d3a30] bg-[#2a1714] text-[#f0c5ba]"
          }`}
        >
          {articleStatusMessage({
            status: initial.status,
            scheduledFor: initial.scheduledFor ?? null,
            rejectionReason: initial.rejectionReason,
          })}
        </div>
      ) : null}

      <form
        noValidate
        action={action}
        onSubmit={handleFormSubmit}
        className="relative space-y-6"
        aria-busy={pending}
      >
        <Honeypot />
        <input type="hidden" name="startedAt" value={startedAt} />
        <input type="hidden" name="contentJson" value={contentJson} />
        {articleId ? <input type="hidden" name="articleId" value={articleId} /> : null}

        <div id="article-form-message" className="scroll-mt-24">
          <FormMessage state={state} />
        </div>

        <div
          id="article-title-section"
          className={`scroll-mt-24 rounded-lg transition-colors ${
            hasFieldError("title")
              ? "border border-[#e07a68]/80 bg-[#2a1714]/40 p-3.5 ring-2 ring-[#e07a68]/25"
              : ""
          }`}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="article-title" className="field-label">
              Article title
            </label>
            <DraftStatusPill
              phase={pending && activeIntent === "draft" ? "saving" : draftPhase}
              timeLabel={draftTimeLabel}
              needsMoreText={dirty && (title.trim().length < 4 || content.trim().length < 20)}
            />
          </div>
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
            placeholder="Write your article title — e.g. Visual guide to DBMS Normalization (1NF to BCNF)"
            className="field font-serif text-xl"
            aria-invalid={hasFieldError("title") || undefined}
          />
          {guidedIssue?.field === "title" ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#f0c5ba]">
              <AlertCircle className="size-4 shrink-0 text-[#e07a68]" aria-hidden />
              {guidedIssue.message}
            </p>
          ) : (
            <FieldError errors={state.errors} name="title" id="article-title-error" />
          )}
        </div>

        <div
          id="article-cover-section"
          className={`scroll-mt-24 rounded-lg border p-4 transition-colors ${
            hasFieldError("coverImageUrl")
              ? "border-[#e07a68] bg-[#2a1714]/45 ring-2 ring-[#e07a68]/25"
              : "border-line bg-forest/50"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="field-label">Cover images or GIFs</p>
          </div>

          <ArticleCoverManager
            covers={covers}
            onChange={handleCoversChange}
            onUpload={uploadCoverFile}
            uploading={uploadingCover}
            onDirty={() => markDirty("coverImageUrl")}
            invalid={hasFieldError("coverImageUrl")}
          />

          <input type="hidden" name="coverImageUrl" value={coverUrl} />
          <input type="hidden" name="coverImageCredit" value={coverCredit} />
          <input type="hidden" name="coverGalleryJson" value={coverGalleryJson} />

          <p className="mt-2 text-xs text-muted">
            Drafts can be saved without one, but publishing and scheduling stay blocked until you
            add at least one image, GIF, or image link.
          </p>
          {guidedIssue?.field === "coverImageUrl" ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#f0c5ba]">
              <AlertCircle className="size-4 shrink-0 text-[#e07a68]" aria-hidden />
              {guidedIssue.message}
            </p>
          ) : (
            <FieldError errors={state.errors} name="coverImageUrl" id="article-cover-error" />
          )}
        </div>

        <div
          id="article-content-section"
          className={`scroll-mt-24 rounded-lg border transition-colors ${
            hasFieldError("content")
              ? "border-[#e07a68] bg-[#2a1714]/40 ring-2 ring-[#e07a68]/25"
              : "border-line bg-forest/40"
          }`}
        >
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
                title="Strikethrough"
                aria-label="Strikethrough text"
                onClick={() => wrapSelection("~~", "~~", "struck text")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Strikethrough className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Highlight"
                aria-label="Highlight text"
                onClick={() => wrapSelection("==", "==", "highlighted text")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Highlighter className="size-4" aria-hidden />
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
                title="Callout (Notion-style note box)"
                aria-label="Insert callout block"
                onClick={() =>
                  insertAtCursor("\n:::callout note\nKey takeaway or note\n:::\n")
                }
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <Info className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="Toggle (click-to-reveal block)"
                aria-label="Insert toggle block"
                onClick={() =>
                  insertAtCursor("\n:::toggle Click to reveal\nHidden detail\n:::\n")
                }
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <ChevronsUpDown className="size-4" aria-hidden />
              </button>
              <button
                type="button"
                title="To-do list"
                aria-label="Insert to-do list"
                onClick={() => insertAtCursor("\n- [ ] First task\n- [ ] Second task\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <ListChecks className="size-4" aria-hidden />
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
              <button
                type="button"
                title="Table of contents (auto-lists your headings)"
                aria-label="Insert table of contents"
                onClick={() => insertAtCursor("\n:::toc\n")}
                className="rounded-sm p-2 text-muted hover:bg-card hover:text-paper"
              >
                <ListTree className="size-4" aria-hidden />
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
                    void uploadBodyImage(file).finally(() => {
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
                onClick={() => setMediaPickerOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-sm border border-lime/40 bg-lime/10 px-2.5 py-1.5 text-xs font-medium text-lime hover:bg-lime/15"
              >
                <Search className="size-3.5" aria-hidden />
                Find image / GIF
              </button>

              <button
                type="button"
                onClick={() => setPanel((p) => (p === "mediaUrl" ? "none" : "mediaUrl"))}
                className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs text-muted hover:bg-card hover:text-paper"
              >
                <Film className="size-3.5" aria-hidden />
                GIF / Image URL
              </button>
              <button
                type="button"
                onClick={() => setPanel((p) => (p === "video" ? "none" : "video"))}
                className="inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1.5 text-xs text-muted hover:bg-card hover:text-paper"
              >
                <Video className="size-3.5" aria-hidden />
                Video / Audio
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
                  Image or GIF URL (Giphy, ImageKit, Wikimedia, etc.)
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

          {panel === "video" ? (
            <div className="flex flex-wrap items-end gap-3 border-b border-line bg-ink/60 p-3">
              <div className="min-w-[240px] flex-[3]">
                <label className="label mb-1 block text-muted">
                  Video, audio or embed link (YouTube, Vimeo, MP4/WebM, MP3/WAV)
                </label>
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
                  placeholder="https://www.youtube.com/watch?v=… or https://cdn.example.com/clip.mp4"
                  className="field min-h-9 py-1.5 text-sm"
                />
              </div>
              <Button size="sm" onClick={handleInsertEmbed}>
                Embed media
              </Button>
            </div>
          ) : null}

          {mode === "write" ? (
            <div className="p-3">
              <textarea
                ref={textareaRef}
                id="article-content"
                name="content"
                minLength={20}
                maxLength={40000}
                rows={16}
                value={content}
                onChange={(e) => commitContent(e.target.value)}
                onDrop={handleDrop}
                onPaste={handlePaste}
                placeholder={`Write your article...\n\n## Why this topic matters\nExplain clearly with tables, code blocks and examples.\n\n- Drag & drop or paste screenshots / GIFs directly here\n- Add links like [NPTEL Lecture](https://nptel.ac.in)\n- Paste a YouTube/Vimeo link, an MP4/WebM or MP3/WAV URL on its own line\n- Paste an image/GIF URL on its own line to embed it`}
                className="w-full resize-y bg-transparent font-sans text-base leading-relaxed text-paper outline-none placeholder:text-muted/70"
                aria-invalid={hasFieldError("content") || undefined}
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2 text-xs text-muted">
                <span>Drag & drop or paste images/GIFs directly. Stored as structured document JSON.</span>
                <div className="flex items-center gap-3 font-mono">
                  <span className={mentionHandles.length > MAX_ARTICLE_MENTIONS ? "font-semibold text-[#e07a68]" : ""}>
                    @mentions {mentionHandles.length}/{MAX_ARTICLE_MENTIONS}
                  </span>
                  <span>{content.length} / 40000</span>
                </div>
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
        {guidedIssue?.field === "content" ? (
          <p className="-mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#f0c5ba]">
            <AlertCircle className="size-4 shrink-0 text-[#e07a68]" aria-hidden />
            {guidedIssue.message}
          </p>
        ) : (
          <FieldError errors={state.errors} name="content" id="article-content-error" />
        )}

        <details
          ref={optionsDetailsRef}
          className="rounded-lg border border-line bg-forest/40 p-4"
        >
          <summary className="cursor-pointer select-none text-sm font-medium text-paper">
            Advanced options (collaborators, series, subject, hashtags &amp; SEO)
          </summary>
          <div className="mt-4 space-y-5 border-t border-line pt-4">
            <div
              id="article-collaborators-section"
              className="scroll-mt-24 space-y-3 rounded-md border border-line bg-ink/50 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="eyebrow inline-flex items-center gap-1.5 text-lime">
                    <Users className="size-3.5" aria-hidden />
                    Collaborators (optional · max {MAX_ARTICLE_COAUTHORS} co-authors)
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    Credit co-authors by username. Appears stacked like YouTube collaborations and joins their Collab tab (max {MAX_ARTICLE_COAUTHORS + 1} creators total).
                  </p>
                </div>
                <span
                  className={`font-mono text-xs ${
                    selectedCollabs.length > MAX_ARTICLE_COAUTHORS ? "text-[#e07a68]" : "text-muted"
                  }`}
                >
                  {selectedCollabs.length}/{MAX_ARTICLE_COAUTHORS} co-authors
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
                placeholder="@engrtarundilwal, @testdemo"
                className="field text-sm"
                aria-invalid={hasFieldError("collaborators") || undefined}
              />

              {collaboratorCandidates.length > 0 ? (
                <div className="flex flex-wrap gap-1.5 pt-1">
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
                        className={`inline-flex items-center gap-1.5 rounded-full border py-1 pl-1 pr-2.5 text-xs transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${
                          picked
                            ? "border-lime/60 bg-lime/12 text-lime"
                            : "border-line bg-forest/70 text-paper/85 hover:border-paper/35 hover:text-paper"
                        }`}
                      >
                        {avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={avatar}
                            alt=""
                            className="size-4 rounded-full object-cover"
                          />
                        ) : (
                          <span className="flex size-4 items-center justify-center rounded-full bg-card font-mono text-[9px] text-lime">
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
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#f0c5ba]">
                  <AlertCircle className="size-4 shrink-0 text-[#e07a68]" aria-hidden />
                  {guidedIssue.message}
                </p>
              ) : (
                <FieldError errors={state.errors} name="collaborators" id="article-collaborators-error" />
              )}
            </div>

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
                <div className="mb-2 flex items-center justify-between gap-2">
                  <label htmlFor="article-tags" className="field-label">
                    Hashtags (comma separated · max {MAX_ARTICLE_TAGS})
                  </label>
                  <span
                    className={`font-mono text-xs ${
                      tagCount > MAX_ARTICLE_TAGS ? "font-semibold text-[#e07a68]" : "text-muted"
                    }`}
                  >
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
                  className="field text-sm"
                  aria-invalid={hasFieldError("tags") || undefined}
                />
                {guidedIssue?.field === "tags" ? (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-sm font-medium text-[#f0c5ba]">
                    <AlertCircle className="size-4 shrink-0 text-[#e07a68]" aria-hidden />
                    {guidedIssue.message}
                  </p>
                ) : (
                  <FieldError errors={state.errors} name="tags" id="article-tags-error" />
                )}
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

        <details
          ref={advancedDetailsRef}
          className="rounded-lg border border-line bg-forest/40 p-4"
        >
          <summary className="cursor-pointer select-none text-sm font-medium text-paper">
            Advanced settings (reading skin &amp; publish time)
          </summary>
          <div className="mt-4 grid gap-6 border-t border-line pt-4 md:grid-cols-2">
            <div className="space-y-3">
              <div>
                <p className="eyebrow text-lime">Reading skin</p>
                <p className="mt-1 text-xs text-muted">
                  Auto takes the cover&rsquo;s dominant colour, the same trick YouTube uses for the
                  description panel. Pick a preset or enter a hex only when you want to override it.
                </p>
              </div>

              <div className="flex items-center gap-3 rounded-md border border-line bg-ink px-3 py-2">
                <span
                  aria-hidden
                  className="size-8 shrink-0 rounded-full border border-line"
                  style={{ backgroundColor: coverColor || "#2a2f28" }}
                />
                <div className="min-w-0">
                  <p className="text-xs text-paper">
                    {coverColor ? `Cover colour ${coverColor}` : "Cover colour not read yet"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {coverColorState === "reading"
                      ? "Reading the image…"
                      : coverColorState === "blocked"
                        ? "This host blocks colour reading. Auto falls back to the URL skin; presets and hex still work."
                        : coverColor
                          ? "Background and links are derived from this colour."
                          : "Add a cover image or GIF and the page will match it."}
                  </p>
                </div>
              </div>

              <div>
                <label htmlFor="article-theme" className="field-label mb-1.5 block">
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
                  className="field text-sm"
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
                      className="h-9 w-11 shrink-0 cursor-pointer rounded border border-line bg-ink p-1"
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
                      className="field text-sm font-mono"
                    />
                  </div>
                ) : null}
                <FieldError errors={state.errors} name="themeHex" id="article-theme-hex-error" />
              </div>

              <fieldset>
                <legend className="field-label">Link colour</legend>
                <div className="mt-2 flex flex-wrap gap-2">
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
                        className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs transition-colors ${
                          accent === option.value
                            ? "border-lime/50 bg-lime/10 text-paper"
                            : "border-line bg-ink text-muted hover:text-paper"
                        }`}
                      >
                        <span
                          aria-hidden
                          className={`size-3 rounded-full border border-line ${
                            option.value === "custom" ? "ring-1 ring-lime/50" : ""
                          }`}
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
                      className="h-9 w-11 shrink-0 cursor-pointer rounded border border-line bg-ink p-1"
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
                      className="field text-sm font-mono"
                    />
                  </div>
                ) : null}
                <FieldError errors={state.errors} name="accentHex" id="article-accent-hex-error" />
              </fieldset>

              <div
                className="rounded-md border border-line px-3 py-2.5"
                style={{ backgroundColor: skinPreview.background }}
              >
                <p className="text-xs" style={{ color: "#e6e8e1" }}>
                  Page preview.{" "}
                  <span style={{ color: skinPreview.accentColor }}>This is how a link looks.</span>
                </p>
              </div>

              <input type="hidden" name="theme" value={theme} />
              <input type="hidden" name="accent" value={accent} />
              <input type="hidden" name="coverColor" value={coverColor} />
            </div>

            <div className="space-y-3">
              <div>
                <p className="eyebrow text-lime">Publish time</p>
                <p className="mt-1 text-xs text-muted">
                  {isLive
                    ? "This article is live. Scheduled publishing is for drafts and submissions, so an update publishes immediately."
                    : needsFirstApproval
                      ? "Your first article needs admin approval. We keep your requested slot: if approval arrives before it, the article goes live at that time; if approval comes later, it publishes immediately."
                      : "Pick a time in IST. The scheduler checks every five minutes, so the post can go live up to five minutes after the minute you choose."}
                </p>
              </div>

              <div
                id="article-scheduled-section"
                className={`scroll-mt-24 rounded-md p-2.5 transition-colors ${
                  hasFieldError("scheduledFor")
                    ? "border border-[#e07a68] bg-[#2a1714]/45 ring-2 ring-[#e07a68]/25"
                    : ""
                }`}
              >
                <label htmlFor="article-scheduled-at" className="field-label mb-1.5 block">
                  Go live at (IST)
                </label>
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
                  className="field text-sm disabled:opacity-50"
                />
                {guidedIssue?.field === "scheduledFor" ? (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#f0c5ba]">
                    <AlertCircle className="size-4 shrink-0 text-[#e07a68]" aria-hidden />
                    {guidedIssue.message}
                  </p>
                ) : (
                  <FieldError
                    errors={state.errors}
                    name="scheduledFor"
                    id="article-scheduled-error"
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isLive}
                  onClick={setTomorrowMorning}
                >
                  Tomorrow, 7 AM IST
                </Button>
                <span className="label text-muted">
                  {scheduledLabel ?? "No time picked"}
                </span>
              </div>

              <input type="hidden" name="scheduledFor" value={isLive ? "" : scheduledIso} />
            </div>
          </div>
        </details>

        <TurnstileField siteKey={siteKey} resetKey={turnstileResetKey} />

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-5">
          <div className="space-y-1.5">
            <p className="text-sm text-muted">
              {needsFirstApproval
                ? "New author safeguard: your first submission goes live after quick admin review."
                : "Published articles appear under your public /u/ profile and in the library index."}
            </p>
            <div className="flex items-center gap-2">
              <DraftStatusPill
                phase={pending && activeIntent === "draft" ? "saving" : draftPhase}
                timeLabel={draftTimeLabel}
                needsMoreText={dirty && (title.trim().length < 4 || content.trim().length < 20)}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="submit"
              name="intent"
              value="draft"
              variant="outline"
              disabled={pending || uploadingBody || uploadingCover}
            >
              {pending && activeIntent === "draft" ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden />
                  Saving draft…
                </>
              ) : (
                "Save draft"
              )}
            </Button>
            {!isLive ? (
              <Button
                type="submit"
                name="intent"
                value="schedule"
                variant="outline"
                disabled={pending || uploadingBody || uploadingCover}
                title={
                  !coverUrl.trim()
                    ? "Add a cover image or GIF first"
                    : scheduledIso
                      ? `Publish at ${scheduledLabel ?? "the chosen time"}`
                      : "Pick a date and time first"
                }
                onClick={() => {
                  primePostAudio();
                }}
              >
                {initial?.status === "scheduled"
                  ? "Update schedule"
                  : needsFirstApproval
                    ? "Request schedule"
                    : "Schedule article"}
              </Button>
            ) : null}
            <Button
              type="submit"
              name="intent"
              value="publish"
              variant="primary"
              disabled={pending || uploadingBody || uploadingCover}
              title={!coverUrl.trim() ? "Add a cover image or GIF first" : undefined}
              onClick={() => {
                primePostAudio();
              }}
            >
              {publishLabel}
            </Button>
            {scheduleNeeds.length > 0 ? (
              <p className="basis-full text-xs text-muted">
                Schedule needs {scheduleNeeds.join(" and ")}. Click Schedule and we&apos;ll highlight it directly.
              </p>
            ) : null}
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
