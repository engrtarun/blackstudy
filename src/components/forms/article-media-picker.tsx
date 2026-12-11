"use client";

import { useEffect, useRef, useState } from "react";
import { AlertCircle, ImagePlus, Search, X } from "lucide-react";
import type { MediaSearchItem, MediaSearchKind } from "@/lib/media-search";
import { giphyConfigured, searchGiphy } from "@/lib/giphy-search";
import { cachedFetchJson } from "@/lib/cache/cached-fetch";
import { Button } from "@/components/ui/button";

type Props = {
  open: boolean;
  onClose: () => void;
  onInsert: (item: MediaSearchItem) => void;
};

type SearchRequest = {
  q: string;
  kind: MediaSearchKind;
  nonce: number;
};

type SearchResult = {
  key: string;
  items: MediaSearchItem[];
  error: string;
};

const DEFAULT_QUERY = "study";

const requestKey = (request: SearchRequest) =>
  `${request.kind}:${request.q}:${request.nonce}`;

/**
 * Search-first replacement for "paste a Giphy link": writers type what the
 * article is about, see licensed photos/GIFs, and insert one with the credit
 * already attached. The direct-URL field stays as an advanced fallback.
 */
export function ArticleMediaPicker({ open, onClose, onInsert }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
      aria-label="Search images and GIFs"
      className="m-auto max-h-[90dvh] w-[min(94vw,56rem)] overflow-hidden rounded-lg border border-line bg-forest p-0 text-paper shadow-2xl backdrop:bg-ink/80 backdrop:backdrop-blur-sm"
    >
      {/* Mounting the panel only while open resets the search each time and
          keeps the fetch effect out of the closed dialog. */}
      {open ? <MediaPickerPanel onClose={onClose} onInsert={onInsert} /> : null}
    </dialog>
  );
}

function MediaPickerPanel({
  onClose,
  onInsert,
}: {
  onClose: () => void;
  onInsert: (item: MediaSearchItem) => void;
}) {
  const [query, setQuery] = useState("");
  const [request, setRequest] = useState<SearchRequest>({
    q: "",
    kind: "photo",
    nonce: 0,
  });
  const [result, setResult] = useState<SearchResult | null>(null);

  const activeKey = requestKey(request);
  const settled = result?.key === activeKey;
  const loading = !settled;
  const items = settled ? result.items : [];
  const error = settled ? result.error : "";
  // GIPHY must be called from the browser (its terms forbid a server proxy);
  // without a configured key the GIF tab keeps the licensed Openverse route.
  const useGiphy = request.kind === "gif" && giphyConfigured();
  // Gboard-style: an empty box on the GIF tab shows what is trending now.
  const trending = useGiphy && request.q.trim().length < 2;

  useEffect(() => {
    const controller = new AbortController();
    const key = requestKey(request);

    if (useGiphy) {
      searchGiphy(request.q, controller.signal)
        .then((nextItems) => {
          setResult({ key, items: nextItems, error: "" });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setResult({
            key,
            items: [],
            error: err instanceof Error ? err.message : "GIF search failed. Try again.",
          });
        });
      return () => controller.abort();
    }

    // The licensed route needs a real term; fall back to the default grid.
    const q = request.q.trim().length >= 2 ? request.q : DEFAULT_QUERY;
    // IndexedDB SWR cache: re-opening the picker or re-typing the same term
    // serves from the browser instead of re-running the Worker + upstream.
    cachedFetchJson<{ items?: MediaSearchItem[]; error?: string }>(
      `/api/media/search?q=${encodeURIComponent(q)}&kind=${request.kind}`,
      {
        signal: controller.signal,
        ttlMs: 5 * 60_000,
        staleMs: 30 * 60_000,
        fallbackError: "Image search failed. Try again.",
      },
    )
      .then((payload) => Array.isArray(payload?.items) ? payload.items : [])
      .then((nextItems) => {
        setResult({ key, items: nextItems, error: "" });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setResult({
          key,
          items: [],
          error: err instanceof Error ? err.message : "Image search failed. Try again.",
        });
      });

    return () => controller.abort();
  }, [request, useGiphy]);

  // Debounce typing so every keystroke does not hit the upstream API.
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    const timer = window.setTimeout(() => {
      setRequest((prev) =>
        prev.q === trimmed ? prev : { ...prev, q: trimmed, nonce: prev.nonce + 1 },
      );
    }, 450);
    return () => window.clearTimeout(timer);
  }, [query]);

  const submit = () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    setRequest((prev) => ({ q: trimmed, kind: prev.kind, nonce: prev.nonce + 1 }));
  };

  const chooseKind = (next: MediaSearchKind) => {
    const trimmed = query.trim();
    setRequest((prev) => ({
      q: trimmed.length >= 2 ? trimmed : prev.q,
      kind: next,
      nonce: prev.nonce + 1,
    }));
  };

  return (
    <div className="flex max-h-[90dvh] flex-col">
      <header className="flex items-start justify-between gap-4 border-b border-line px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <p className="eyebrow flex items-center gap-1.5 text-lime">
            <ImagePlus className="size-3" aria-hidden />
            Licensed media
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">Find an image or GIF</h2>
          <p className="mt-0.5 text-xs text-muted">
            Search CC-licensed photos and GIFs. Credit is added under the image automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close media search"
          className="inline-flex size-8 shrink-0 items-center justify-center rounded-sm border border-line text-muted transition-colors hover:bg-card hover:text-paper"
        >
          <X className="size-4" aria-hidden />
        </button>
      </header>

      <div className="border-b border-line px-4 py-3 sm:px-5">
        {/* No inner <form>: the editor already wraps the page in one, and
            browsers do not support nested forms. Enter is handled manually. */}
        <div className="flex items-center gap-2">
          <span className="flex min-w-0 flex-1 items-center gap-2 rounded-sm border border-line bg-ink px-3">
            <Search className="size-4 shrink-0 text-muted" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(event) => {
                const value = event.target.value;
                setQuery(value);
                // Dropping below two characters resets the query right away:
                // GIPHY returns to trending, the licensed route to its default
                // grid. Handled here (an event handler), not in an effect.
                if (value.trim().length < 2) {
                  setRequest((prev) =>
                    prev.q === "" ? prev : { ...prev, q: "", nonce: prev.nonce + 1 },
                  );
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  submit();
                }
              }}
              maxLength={60}
              placeholder="Try “classroom”, “photosynthesis”, “coding”…"
              aria-label="Search images and GIFs"
              className="h-10 min-w-0 flex-1 bg-transparent text-sm text-paper outline-none placeholder:text-muted"
            />
          </span>
          <Button
            type="button"
            size="sm"
            onClick={submit}
            disabled={query.trim().length < 2 || loading}
          >
            Search
          </Button>
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-3">
          <div className="flex rounded-sm border border-line bg-ink p-0.5" role="group" aria-label="Media type">
            <button
              type="button"
              onClick={() => chooseKind("photo")}
              aria-pressed={request.kind === "photo"}
              className={`rounded-xs px-3 py-1 text-xs transition-colors ${
                request.kind === "photo" ? "bg-card text-lime" : "text-muted hover:text-paper"
              }`}
            >
              Photos
            </button>
            <button
              type="button"
              onClick={() => chooseKind("gif")}
              aria-pressed={request.kind === "gif"}
              className={`rounded-xs px-3 py-1 text-xs transition-colors ${
                request.kind === "gif" ? "bg-card text-lime" : "text-muted hover:text-paper"
              }`}
            >
              GIFs
            </button>
          </div>
          <p className="hidden text-xs text-muted sm:block">
            {loading
              ? "Searching…"
              : trending
                ? "Trending now"
                : items.length > 0
                  ? `${items.length} results for “${request.q}”`
                  : null}
          </p>
        </div>
      </div>

      <div className="min-h-[280px] flex-1 overflow-y-auto p-3 sm:p-4">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" aria-hidden>
            {Array.from({ length: 8 }).map((_, index) => (
              <div
                key={index}
                className="aspect-[4/3] animate-pulse rounded-md border border-line bg-card"
              />
            ))}
          </div>
        ) : null}

        {!loading && error ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <AlertCircle className="size-5 text-[#e07a68]" aria-hidden />
            <p className="max-w-sm text-sm text-paper">{error}</p>
            <p className="text-xs text-muted">
              You can still paste a direct image/GIF link or upload a file from the toolbar.
            </p>
          </div>
        ) : null}

        {!loading && !error && items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-12 text-center">
            <ImagePlus className="size-5 text-muted" aria-hidden />
            <p className="text-sm text-paper">
              No {request.kind === "gif" ? "GIFs" : "photos"} found.
            </p>
            <p className="text-xs text-muted">Try a simpler word, or switch between Photos and GIFs.</p>
          </div>
        ) : null}

        {!loading && items.length > 0 ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    onInsert(item);
                    onClose();
                  }}
                  className="group block w-full overflow-hidden rounded-md border border-line bg-card text-left transition-colors hover:border-lime/50 focus-visible:border-lime"
                >
                  <span className="relative block aspect-[4/3] overflow-hidden bg-ink">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.thumbUrl}
                      alt={item.alt}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="size-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
                    />
                    <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-ink/90 to-transparent px-2 pb-1.5 pt-5 text-[0.65rem] text-paper opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <ImagePlus className="size-3" aria-hidden />
                        Use {item.kind === "gif" ? "GIF" : "photo"}
                      </span>
                      <span className="truncate text-muted">
                        {item.provider === "giphy"
                          ? "GIPHY"
                          : item.provider === "openverse"
                            ? "Openverse"
                            : "Wikimedia"}
                      </span>
                    </span>
                  </span>
                  <span className="block px-2 py-1.5">
                    <span className="block truncate text-xs text-paper">
                      {item.creator || item.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[0.65rem] text-muted">
                      {item.license}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      <footer className="border-t border-line px-4 py-2.5 text-xs text-muted sm:px-5">
        {useGiphy
          ? "GIFs are served by GIPHY under its terms of service. Click a result to insert it with its credit."
          : "Photos and GIFs are CC-licensed via Openverse and Wikimedia Commons. Click a result to insert it with its credit."}
      </footer>
    </div>
  );
}
