"use client";

import { useEffect, useRef, useState } from "react";

type TurnstileOptions = {
  sitekey: string;
  theme?: "light" | "dark" | "auto";
  size?: "normal" | "compact" | "flexible";
  callback?: (token: string) => void;
  "error-callback"?: (code: string) => void;
  "expired-callback"?: () => void;
  "timeout-callback"?: () => void;
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileOptions) => string;
  remove: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
    __blackstudyTurnstile?: Promise<TurnstileApi>;
  }
}

/**
 * The Turnstile script is loaded once and rendered explicitly. Letting the
 * script auto-scan `.cf-turnstile` at load time breaks on client-side
 * navigation: the script is already cached, so a freshly mounted widget never
 * gets a token and every submission fails the spam check.
 */
function loadTurnstile(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile needs a browser."));
  }
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (window.__blackstudyTurnstile) return window.__blackstudyTurnstile;

  window.__blackstudyTurnstile = new Promise<TurnstileApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      "script[data-blackstudy-turnstile]",
    );
    const script = existing ?? document.createElement("script");
    let settled = false;

    const cleanup = () => {
      window.clearInterval(poll);
      window.clearTimeout(timeout);
      script.removeEventListener("error", onError);
    };
    const succeed = (api: TurnstileApi) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(api);
    };
    const fail = (message: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      window.__blackstudyTurnstile = undefined;
      reject(new Error(message));
    };
    const onError = () => fail("The verification script could not load.");
    const poll = window.setInterval(() => {
      if (window.turnstile) succeed(window.turnstile);
    }, 100);
    const timeout = window.setTimeout(
      () => fail("The verification script did not start."),
      15_000,
    );

    script.addEventListener("error", onError, { once: true });
    if (!existing) {
      // `render=explicit` stops the script from consuming `.cf-turnstile`
      // nodes on its own; this component owns every render and removal.
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.defer = true;
      script.dataset.blackstudyTurnstile = "true";
      document.head.appendChild(script);
    } else if (window.turnstile) {
      succeed(window.turnstile);
    }
  });

  return window.__blackstudyTurnstile;
}

/**
 * Each server-action result re-renders the form. Turnstile tokens are
 * single-use, so the widget has to be replaced instead of resubmitted with a
 * stale token. The hook only bumps on a new action state object, not on every
 * keystroke.
 */
export function useTurnstileResetKey(state: unknown) {
  const [resetKey, setResetKey] = useState(0);
  const previous = useRef(state);

  useEffect(() => {
    if (previous.current === state) return;
    previous.current = state;
    setResetKey((value) => value + 1);
  }, [state]);

  return resetKey;
}

function TurnstileWidget({
  siteKey,
  onRetry,
}: {
  siteKey: string;
  onRetry: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [status, setStatus] = useState<"loading" | "rendered" | "error">("loading");

  useEffect(() => {
    let cancelled = false;

    loadTurnstile()
      .then((turnstile) => {
        const container = containerRef.current;
        if (cancelled || !container) return;

        container.replaceChildren();
        widgetIdRef.current = turnstile.render(container, {
          sitekey: siteKey,
          theme: "dark",
          size: "flexible",
          callback: () => {
            if (!cancelled) setStatus("rendered");
          },
          "expired-callback": () => {
            if (!cancelled) {
              setStatus("loading");
              onRetry();
            }
          },
          "timeout-callback": () => {
            if (!cancelled) setStatus("error");
          },
          "error-callback": () => {
            if (!cancelled) setStatus("error");
          },
        });
        setStatus("rendered");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
      const turnstile = window.turnstile;
      if (widgetIdRef.current && turnstile) {
        try {
          turnstile.remove(widgetIdRef.current);
        } catch {
          // Nothing left to remove.
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  return (
    <div className="min-h-[64px]">
      <div ref={containerRef} className="flex min-h-[64px] items-center" />
      {status === "loading" ? (
        <p className="text-[0.6875rem] leading-relaxed text-muted/70">
          Loading verification…
        </p>
      ) : null}
      {status === "error" ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.6875rem] leading-relaxed text-muted/70">
          <p>Verification could not load. You can still submit the form.</p>
          <button
            type="button"
            onClick={onRetry}
            className="font-medium text-lime hover:underline"
          >
            Retry
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function TurnstileField({
  siteKey,
  resetKey = 0,
}: {
  siteKey: string | null;
  resetKey?: number;
}) {
  const [attempt, setAttempt] = useState(0);

  if (!siteKey) return null;

  return (
    <TurnstileWidget
      key={`${siteKey}:${resetKey}:${attempt}`}
      siteKey={siteKey}
      onRetry={() => setAttempt((value) => value + 1)}
    />
  );
}
