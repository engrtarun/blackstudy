"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";

type GoogleCredentialResponse = {
  credential?: string;
};

type GooglePromptNotification = {
  isDismissedMoment?: () => boolean;
  isSkippedMoment?: () => boolean;
};

type GoogleAccountsId = {
  initialize: (options: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_prompt?: boolean;
    context?: "signin" | "signup" | "use";
  }) => void;
  prompt: (listener?: (notification: GooglePromptNotification) => void) => void;
  cancel: () => void;
};

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

const DISMISS_KEY = "blackstudy.onetap.dismissed";
const EXCLUDED_PREFIXES = ["/login", "/signup", "/start", "/diary/unlock", "/admin"];

/**
 * Shows Google's native One Tap ("Continue as ...") prompt to signed-out
 * visitors when GOOGLE_CLIENT_ID is configured on this deployment.
 */
export function GoogleOneTap({ clientId }: { clientId: string }) {
  const pathname = usePathname();
  const initializedRef = useRef(false);

  useEffect(() => {
    if (!clientId) return;
    if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
      window.google?.accounts?.id?.cancel();
      return;
    }

    try {
      if (window.sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      // sessionStorage unavailable
    }

    let cancelled = false;

    const triggerPrompt = () => {
      if (cancelled) return;
      const gsi = window.google?.accounts?.id;
      if (!gsi) return;

      if (!initializedRef.current) {
        initializedRef.current = true;
        gsi.initialize({
          client_id: clientId,
          auto_select: false,
          cancel_on_tap_outside: true,
          use_fedcm_for_prompt: true,
          context: "signin",
          callback: async (response) => {
            const credential = response.credential;
            if (!credential) return;
            try {
              const res = await fetch("/api/auth/google/one-tap", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  credential,
                  nextPath: window.location.pathname + window.location.search,
                }),
              });
              const data = (await res.json().catch(() => null)) as {
                ok?: boolean;
                redirectTo?: string;
                error?: string;
              } | null;

              if (!res.ok || !data?.ok) {
                toast.error(data?.error ?? "Google sign-in failed.");
                return;
              }
              window.location.replace(data.redirectTo || window.location.href);
            } catch {
              toast.error("Could not complete Google sign-in.");
            }
          },
        });
      }

      gsi.prompt((notification) => {
        if (notification.isDismissedMoment?.() || notification.isSkippedMoment?.()) {
          try {
            window.sessionStorage.setItem(DISMISS_KEY, "1");
          } catch {
            // ignore
          }
        }
      });
    };

    if (window.google?.accounts?.id) {
      triggerPrompt();
    } else {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[data-google-gsi="true"]',
      );
      if (existing) {
        existing.addEventListener("load", triggerPrompt, { once: true });
      } else {
        const script = document.createElement("script");
        script.src = "https://accounts.google.com/gsi/client";
        script.async = true;
        script.defer = true;
        script.dataset.googleGsi = "true";
        script.addEventListener("load", triggerPrompt, { once: true });
        document.head.appendChild(script);
      }
    }

    return () => {
      cancelled = true;
    };
  }, [clientId, pathname]);

  return null;
}
