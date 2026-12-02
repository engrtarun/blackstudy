"use client";

import { useEffect } from "react";

/**
 * Cloudflare Turnstile, loaded only when a site key is configured. The widget
 * injects a hidden `cf-turnstile-response` field into the surrounding form,
 * which the matching Server Action verifies against the fixed Cloudflare
 * endpoint. No other third-party script is allowed by the CSP.
 */
export function TurnstileField({ siteKey }: { siteKey: string | null }) {
  useEffect(() => {
    if (!siteKey) return;
    if (document.querySelector("script[data-blackstudy-turnstile]")) return;
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
    script.async = true;
    script.defer = true;
    script.dataset.blackstudyTurnstile = "true";
    document.head.appendChild(script);
  }, [siteKey]);

  if (!siteKey) return null;

  return (
    <div className="cf-turnstile" data-sitekey={siteKey} data-theme="dark" data-size="flexible" />
  );
}
