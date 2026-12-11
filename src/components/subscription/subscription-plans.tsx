"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import gsap from "gsap";
import { BadgeCheck, Check, X } from "lucide-react";
import { Wordmark } from "@/components/wordmark";
import { AiButton } from "@/components/ai-button";

type Billing = "monthly" | "yearly";

type UsageLimit = {
  label: string;
  value: string;
};

type Plan = {
  id: string;
  name: string;
  tagline: string;
  /** Price in INR per month, billed monthly. */
  monthly: number;
  /** Price in INR per month, billed yearly (30% off, rounded). */
  yearlyMonthly: number;
  /** Total INR charged once a year. */
  yearlyTotal: number;
  limits: UsageLimit[];
  features: string[];
  cta: string;
  tone: "free" | "paid" | "brand";
  badge?: string;
  /** Verified check colour, as on the plans themselves. */
  verified?: "yellow" | "blue";
};

const SUPPORT_EMAIL = "engr.tarundilwal@gmail.com";

/**
 * Statutory smoking warning: plain text, three lines pinned to the window's
 * bottom-right corner. One line shows at a time and they crossfade in a
 * loop; reduced motion keeps all three stacked and static. Tamil uses a
 * full stop; the Devanagari danda belongs to the Hindi line only.
 */
const healthWarnings = [
  { lang: "en", text: "Smoking is injurious to health." },
  { lang: "hi", text: "धूम्रपान जानलेवा है।" },
  { lang: "ta", text: "புகைபிடித்தல் உயிருக்கு ஆபத்தானது." },
] as const;

/**
 * Price ladder checked against India AI plans in December 2026:
 * ChatGPT Go ₹399, Plus ₹1,999; Google AI Plus ₹399, Pro ₹1,950;
 * Claude Pro ₹2,399.
 *
 * Ultra is half of Go, the no-thinking entry point. Pro adds study tools just
 * above Go. Max lands at half of Plus. Vedixa matches Plus and bundles the
 * library and study tools, so it reads as one AI subscription that also runs
 * the rest of the site. Yearly is 30% off each monthly rate.
 */
const plans: Plan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "For browsing and reading.",
    monthly: 0,
    yearlyMonthly: 0,
    yearlyTotal: 0,
    limits: [
      { label: "Articles / 24h", value: "2" },
      { label: "Vedixa msgs", value: "100 / mo" },
      { label: "Images", value: "10 / mo" },
      { label: "Video", value: "5 × 8s / day" },
    ],
    features: [
      "Full library, notes and papers",
      "Search with filters",
      "Reviews and comments",
      "Standard AI queue",
    ],
    cta: "Start free",
    tone: "free",
  },
  {
    id: "ultra",
    name: "Ultra",
    tagline: "For regular study sessions.",
    monthly: 199,
    yearlyMonthly: 139,
    yearlyTotal: 1668,
    limits: [
      { label: "Articles / 24h", value: "20" },
      { label: "Vedixa msgs", value: "1,000 / mo" },
      { label: "Images", value: "100 / mo" },
      { label: "Video", value: "50 × 15s / mo" },
    ],
    features: [
      "Everything in Free",
      "Yellow verified badge",
      "Ad-free reading",
      "Exam alerts and reminders",
    ],
    cta: "Choose Ultra",
    tone: "paid",
    verified: "yellow",
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For exam-season focus.",
    monthly: 499,
    yearlyMonthly: 349,
    yearlyTotal: 4188,
    limits: [
      { label: "Articles / 24h", value: "200" },
      { label: "Vedixa msgs", value: "Unlimited" },
      { label: "Images", value: "Unlimited" },
      { label: "Video", value: "5,000 × 5m / mo" },
      { label: "T9 cloud", value: "2 GB" },
    ],
    features: [
      "Everything in Ultra",
      "Creator MCP access",
      "Flashcards and notes export",
      "Previous-year paper solver",
      "Priority support",
    ],
    cta: "Choose Pro",
    tone: "paid",
    badge: "Most popular",
    verified: "yellow",
  },
  {
    id: "max",
    name: "Max",
    tagline: "For full academic firepower.",
    monthly: 999,
    yearlyMonthly: 699,
    yearlyTotal: 8388,
    limits: [
      { label: "Articles / 24h", value: "Unlimited" },
      { label: "Vedixa msgs", value: "Unlimited" },
      { label: "Images", value: "Unlimited" },
      { label: "Video", value: "Unlimited" },
      { label: "T9 cloud", value: "20 GB" },
      { label: "T9 RAM", value: "2 GB" },
    ],
    features: [
      "Everything in Pro",
      "Vedixa Basic in the T9 apps",
      "Creator + Developer MCP",
      "Early access to new tools",
      "2x faster AI queue",
    ],
    cta: "Choose Max",
    tone: "paid",
    verified: "blue",
  },
  {
    id: "vedixa",
    name: "Vedixa Unlock",
    tagline: "Everything in Max, with Vedixa AI.",
    monthly: 1999,
    yearlyMonthly: 1399,
    yearlyTotal: 16788,
    limits: [
      { label: "Articles / 24h", value: "Unlimited" },
      { label: "Vedixa msgs", value: "Unlimited" },
      { label: "Images", value: "Unlimited" },
      { label: "Video", value: "1B tokens" },
      { label: "T9 cloud", value: "2000 GB" },
      { label: "T9 RAM", value: "20 GB" },
    ],
    features: [
      "Everything in Max",
      "T9 Basic in the T9 apps",
      "Creator + Developer MCP, top limits",
      "Commercial-safe outputs",
      "Onboarding call for your batch",
    ],
    cta: "Get Vedixa",
    tone: "brand",
    badge: "Best value",
    verified: "blue",
  },
];

const inr = new Intl.NumberFormat("en-IN");

function planHref(plan: Plan) {
  if (plan.tone === "free") return "/signup";
  const subject = encodeURIComponent(`Subscription: ${plan.name}`);
  return `mailto:${SUPPORT_EMAIL}?subject=${subject}`;
}

function ctaClass(tone: Plan["tone"]) {
  const base =
    "inline-flex h-10 w-full items-center justify-center rounded-full px-3 text-center text-[11px] font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime sm:text-xs md:h-11 md:text-sm";
  if (tone === "free")
    return `${base} border border-white/15 bg-transparent text-paper hover:border-paper/40 hover:text-lime`;
  return `${base} border border-white/10 bg-white/[0.06] text-paper hover:bg-white/[0.1]`;
}

type NavEntry = { url: string };
type NavigationLike = {
  currentEntry?: { index: number };
  entries: () => NavEntry[];
};

export function SubscriptionPlans() {
  const [billing, setBilling] = useState<Billing>("monthly");
  const rootRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(false);
  const router = useRouter();

  // Back to the page the visitor came from. A direct visit has no referrer and
  // no earlier in-app history entry, so it falls through to home.
  function closePlans() {
    const navigation = (
      window as unknown as { navigation?: NavigationLike }
    ).navigation;
    const index = navigation?.currentEntry?.index ?? -1;
    const previous = index > 0 ? navigation?.entries()[index - 1] : undefined;
    let previousIsSameOrigin = false;
    if (previous) {
      try {
        previousIsSameOrigin =
          new URL(previous.url).origin === window.location.origin;
      } catch {
        previousIsSameOrigin = false;
      }
    }

    const canGoBack = window.history.length > 1;
    if (canGoBack && (document.referrer || previousIsSameOrigin)) {
      router.back();
      return;
    }
    router.push("/");
  }

  // Entrance choreography: 600ms rise, 14px travel, soft ease, off under
  // reduced motion. The portrait itself never animates.
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const mm = gsap.matchMedia(root);
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const ctx = gsap.context(() => {
        // Title in three moves, each a different gesture: the lead phrase
        // rises, the wordmark focuses in from blur, the closing word wipes
        // up under a mask. Same duration family and ease family throughout
        // so it reads as one composed entrance, not three effects.
        gsap.from('[data-h1-part="lead"]', {
          y: 16,
          opacity: 0,
          duration: 0.6,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
        gsap.fromTo(
          '[data-h1-part="mark"]',
          { opacity: 0, filter: "blur(8px)", scale: 0.97 },
          {
            opacity: 1,
            filter: "blur(0px)",
            scale: 1,
            duration: 0.7,
            delay: 0.1,
            ease: "power2.out",
            clearProps: "filter,transform,opacity",
          },
        );
        gsap.fromTo(
          '[data-h1-part="tail"]',
          { clipPath: "inset(0 0 100% 0)", opacity: 0 },
          {
            clipPath: "inset(0 0 0% 0)",
            opacity: 1,
            duration: 0.65,
            delay: 0.2,
            ease: "power3.out",
            clearProps: "clipPath,opacity",
          },
        );

        gsap.from("[data-plan-el]", {
          y: 14,
          opacity: 0,
          duration: 0.6,
          stagger: 0.07,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        gsap.from("[data-plan-card]", {
          y: 18,
          opacity: 0,
          scale: 0.985,
          duration: 0.6,
          stagger: 0.08,
          delay: 0.12,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });

        // The scroll chevrons breathe downward with a phase offset. Both stay
        // visible for the whole loop, so the cue never blinks out.
        gsap.from("[data-scroll-hint]", {
          opacity: 0,
          duration: 0.6,
          delay: 0.55,
          ease: "power2.out",
          clearProps: "opacity",
        });
        const hintChevrons = root.querySelectorAll("[data-hint-chevron]");
        if (hintChevrons.length) {
          gsap.fromTo(
            hintChevrons,
            { y: -4, opacity: 0.4 },
            {
              y: 4,
              opacity: 1,
              duration: 0.75,
              stagger: 0.18,
              repeat: -1,
              yoyo: true,
              ease: "sine.inOut",
              delay: 0.9,
            },
          );
        }

        // Statutory warning: one line at a time. Each line holds, then
        // crossfades into the next; the last wraps back to the first.
        const warnLines = root.querySelectorAll("[data-warn-line]");
        if (warnLines.length > 1) {
          gsap.set(warnLines, { autoAlpha: 0 });
          gsap.set(warnLines[0], { autoAlpha: 1 });
          const warnTl = gsap.timeline({ repeat: -1, delay: 0.6 });
          warnLines.forEach((line, index) => {
            const next = warnLines[(index + 1) % warnLines.length];
            warnTl
              .to(line, { autoAlpha: 0, duration: 0.4, ease: "power1.in" }, "+=1.9")
              .fromTo(
                next,
                { autoAlpha: 0, y: 3 },
                { autoAlpha: 1, y: 0, duration: 0.4, ease: "power1.out", immediateRender: false },
                "<0.1",
              );
          });
        }

      }, root);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  // Price swap when the billing period changes. Skipped on first paint so the
  // entrance stagger owns the opening frame.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      return;
    }
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    gsap.fromTo(
      root.querySelectorAll("[data-price]"),
      { y: 7, opacity: 0.35 },
      {
        y: 0,
        opacity: 1,
        duration: 0.32,
        stagger: 0.035,
        ease: "power2.out",
        overwrite: true,
        clearProps: "transform,opacity",
      },
    );
  }, [billing]);

  return (
    <section className="relative isolate min-h-dvh overflow-x-clip bg-ink">
      {/* 01's blurred backdrop: only the thin strip around the window shows,
          and it is deliberately out of focus. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        {/* Mobile strip art: the tall portrait crop. */}
        <div
          data-bg="mobile"
          className="absolute inset-0 scale-110 bg-cover bg-[position:50%_16%] opacity-70 blur-[18px] grayscale-[0.2] sepia-[0.14] saturate-[0.8] brightness-[0.66] [@media(min-aspect-ratio:1/1)]:hidden"
          style={{
            backgroundImage:
              "url('/subscription/moody-vintage-mobile.webp')",
          }}
        />
        {/* PC strip art: the wide 16:9 crop. */}
        <div
          data-bg="pc"
          className="absolute inset-0 hidden scale-110 bg-cover bg-[position:50%_22%] opacity-70 blur-[18px] grayscale-[0.2] sepia-[0.14] saturate-[0.8] brightness-[0.66] [@media(min-aspect-ratio:1/1)]:block"
          style={{
            backgroundImage: "url('/subscription/moody-vintage-pc.webp')",
          }}
        />
        <div className="absolute inset-0 bg-ink/30" />
      </div>

      {/* The window: 01's side/top gap and top-only rounding, the bottom
          running off-screen. The PC or mobile crop is fixed inside it (T9's
          background pattern) while the plan sheet scrolls up over the face. */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-2 top-2 bottom-0 z-0 overflow-hidden rounded-t-2xl border border-b-0 border-white/10 bg-ink shadow-[0_30px_90px_-30px_rgba(0,0,0,0.9)] sm:inset-x-3 sm:top-3 md:inset-x-4 md:top-4"
      >
        {/* Mobile art: fills the window edge to edge, cropped only as much
            as the aspect demands, with the head kept in frame. */}
        <div
          data-bg="mobile"
          className="absolute inset-0 bg-cover bg-[position:50%_12%] grayscale-[0.1] sepia-[0.08] saturate-[0.92] brightness-[0.88] contrast-[1.04] [@media(min-aspect-ratio:1/1)]:hidden"
          style={{
            backgroundImage:
              "url('/subscription/moody-vintage-mobile.webp')",
          }}
        />

        {/* PC art: at 16:9 the whole frame is the screen, edge to edge. On
            wider or taller windows it fills by cropping from the bottom, so
            the head, face and lighter stay in view. */}
        <div
          data-bg="pc"
          className="absolute inset-0 hidden bg-cover bg-top grayscale-[0.1] sepia-[0.08] saturate-[0.92] brightness-[0.88] contrast-[1.04] [@media(min-aspect-ratio:1/1)]:block"
          style={{
            backgroundImage: "url('/subscription/moody-vintage-pc.webp')",
          }}
        />

        {/* Light enough that the face stays clear; the frosted cards below do
            the readability work instead of a heavy black wash. */}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,10,10,0.08)_0%,rgba(10,10,10,0.02)_30%,rgba(10,10,10,0.32)_58%,rgba(10,10,10,0.62)_84%,rgba(10,10,10,0.78)_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_18%,transparent_0%,rgba(10,10,10,0.22)_80%)]" />
      </div>

      {/* 01's close button: fixed in the window, so it never scrolls away. */}
      <button
        type="button"
        onClick={closePlans}
        aria-label="Close plans"
        className="fixed right-4 top-4 z-50 inline-flex size-9 items-center justify-center rounded-full border border-white/20 bg-black/35 text-muted backdrop-blur-md transition-colors duration-150 hover:border-paper/40 hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime md:right-7 md:top-7"
      >
        <X className="size-4" aria-hidden />
      </button>

      <div
        ref={rootRef}
        className="relative z-10 mx-2 mt-2 sm:mx-3 sm:mt-3 md:mx-4 md:mt-4"
      >
        {/* The portrait owns the first screen. The copy sits at its bottom
            edge with the scroll cue and the statutory warning stacked under
            it, so all three land in the same centred column on every screen.
            The cards wait below the fold. */}
        <header className="relative flex min-h-[calc(100dvh-0.5rem)] flex-col items-center justify-end px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-6 text-center sm:min-h-[calc(100dvh-0.75rem)] sm:px-6 md:min-h-[calc(100dvh-1rem)] md:px-10">
          <div
            className="mx-auto flex w-full max-w-3xl flex-col items-center [text-shadow:0_1px_24px_rgba(0,0,0,0.62)]"
          >
            <h1 className="text-balance font-serif text-[38px] leading-[1.02] tracking-[-0.02em] text-paper sm:text-5xl md:text-6xl [@media(min-width:768px)_and_(max-height:900px)]:text-[44px]">
              <span data-h1-part="lead" className="inline-block">
                Select a
              </span>{" "}
              <span className="sr-only">BlackStudy</span>
              <span data-h1-part="mark" className="inline-block">
                <Wordmark
                  decorative
                  className="inline-block h-[0.96em] w-auto align-[-0.29em] text-paper"
                />
              </span>{" "}
              <span data-h1-part="tail" className="inline-block">
                plan.
              </span>
            </h1>
            <p
              data-plan-el
              className="mt-2.5 max-w-[44ch] text-pretty text-[12px] leading-[1.5] tracking-[0.01em] text-paper/70 sm:text-[12.5px] md:max-w-none md:text-[13px]"
            >
              More AI hours, priority processing and exam tools. Start free.
            </p>

            <div
              data-plan-el
              role="group"
              aria-label="Billing period"
              className="mt-2.5 inline-flex items-center gap-1 rounded-full border border-white/15 bg-black/45 p-1 backdrop-blur-md"
            >
              <button
                type="button"
                aria-pressed={billing === "yearly"}
                onClick={() => setBilling("yearly")}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime sm:px-4 ${
                  billing === "yearly"
                    ? "bg-paper text-ink"
                    : "text-muted hover:text-paper"
                }`}
              >
                Yearly
                <span
                  className={
                    billing === "yearly" ? "text-ink/60" : "text-lime/90"
                  }
                >
                  30% off
                </span>
              </button>
              <button
                type="button"
                aria-pressed={billing === "monthly"}
                onClick={() => setBilling("monthly")}
                className={`inline-flex h-8 items-center rounded-full px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lime sm:px-4 ${
                  billing === "monthly"
                    ? "bg-paper text-ink"
                    : "text-muted hover:text-paper"
                }`}
              >
                Monthly
              </button>
            </div>
          </div>

          {/* Scroll cue: two chevrons drawn in code, breathing downward with
              a phase offset so one is always visible. It sits in the flow,
              right under the billing switch, so it stays centred wherever the
              copy lands. */}
          <div
            aria-hidden="true"
            data-scroll-hint
            className="pointer-events-none mt-2 text-paper/95 drop-shadow-[0_2px_14px_rgba(0,0,0,0.9)] [@media(max-height:560px)]:hidden"
          >
            <svg
              viewBox="0 0 28 26"
              className="h-6 w-auto"
              fill="none"
              aria-hidden="true"
            >
              <path
                data-hint-chevron
                d="M5 4l9 7 9-7"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                data-hint-chevron
                d="M5 13l9 7 9-7"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity="0.38"
              />
            </svg>
          </div>

        </header>

        {/* Statutory smoking warning: pinned to the window's bottom-right
            corner, right-aligned, clear of the edges. One line shows at a
            time on a slow crossfade loop; reduced motion stacks all three
            and leaves them still. Size tracks the viewport but stays small —
            it is a casual notice, not a headline. */}
        <aside
          data-plan-el
          aria-label="Smoking health warning"
          className="pointer-events-none fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] right-[max(0.75rem,env(safe-area-inset-right))] z-30 grid justify-items-end text-right text-[clamp(8.5px,1.05vw,11px)] font-medium leading-[1.3] tracking-[0.01em] text-amber-200 [text-shadow:0_1px_2px_rgba(0,0,0,0.95),0_2px_12px_rgba(0,0,0,0.85)] motion-reduce:flex motion-reduce:flex-col"
        >
          {healthWarnings.map((line, index) => (
            <span
              key={line.lang}
              lang={line.lang}
              data-warn-line
              className={`col-start-1 row-start-1 ${
                index === 0 ? "" : "opacity-0 motion-reduce:opacity-100"
              }`}
            >
              {line.text}
            </span>
          ))}
        </aside>

        {/* Like 01, the cards sit directly on the portrait: there is no inner
            sheet, so the photo shows between and through them as they scroll
            up. The photo itself never moves. */}
        <div className="relative z-10 mx-auto w-full max-w-[1800px] px-4 pt-2 pb-10 sm:px-5 md:px-8 md:pb-12 lg:px-10">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-6 sm:gap-4">
          {plans.map((plan, index) => {
            const featured = plan.tone === "brand";
            const price =
              billing === "yearly" ? plan.yearlyMonthly : plan.monthly;
            const note =
              plan.monthly === 0
                ? "Free forever. No card."
                : billing === "yearly"
                  ? `Billed ₹${inr.format(plan.yearlyTotal)} a year.`
                  : "Billed monthly. Cancel any time.";

            // 3 cards on the first row, the last 2 centred on the second row
            // from 640px up. On phones the last card spans both columns.
            const span =
              index === 4 ? "col-span-2" : "col-span-1 sm:col-span-2";
            const position =
              index === 3
                ? "sm:col-start-2"
                : index === 4
                  ? "sm:col-start-4"
                  : "";

            return (
              <article
                key={plan.id}
                data-plan-card
                className={`relative flex h-full flex-col rounded-[10px] border p-3.5 backdrop-blur-md sm:p-4 md:p-6 ${span} ${position} ${
                  featured
                    ? "border-lime/50 bg-[linear-gradient(180deg,rgba(17,26,16,0.72)_0%,rgba(13,13,13,0.58)_48%,rgba(22,36,15,0.68)_100%)] shadow-[0_0_0_1px_rgba(200,241,105,0.08),0_24px_60px_-32px_rgba(200,241,105,0.28)]"
                    : "border-white/10 bg-[#0d0d0d]/58 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]"
                }`}
              >
                <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                  <div className="min-w-0">
                    <h2 className="flex flex-wrap items-center gap-1 text-[15px] font-semibold leading-tight tracking-[-0.01em] text-paper sm:gap-1.5 sm:text-base md:text-lg">
                      {plan.name}
                      {plan.verified ? (
                        <BadgeCheck
                          role="img"
                          aria-label={`${
                            plan.verified === "blue" ? "Blue" : "Yellow"
                          } verified`}
                          className={`size-3.5 shrink-0 sm:size-4 ${
                            plan.verified === "blue"
                              ? "text-sky-400"
                              : "text-amber-300"
                          }`}
                        />
                      ) : null}
                    </h2>
                    <p className="mt-1 min-h-[2.6em] text-[11px] leading-snug text-muted sm:text-[12px] md:text-[13px]">
                      {plan.tagline}
                    </p>
                  </div>
                  {plan.badge ? (
                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-medium leading-tight sm:px-2.5 sm:py-1 sm:text-[10px] md:text-[11px] ${
                        featured
                          ? "bg-lime text-ink"
                          : "border border-white/15 text-muted"
                      }`}
                    >
                      {plan.badge}
                    </span>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-baseline gap-x-1 md:mt-5">
                  <span
                    data-price
                    className="text-[26px] font-semibold leading-none tracking-[-0.02em] text-paper tabular-nums sm:text-[30px] md:text-[34px]"
                  >
                    ₹{inr.format(price)}
                  </span>
                  <span className="text-[10px] text-muted md:text-xs">
                    /month
                  </span>
                </div>
                <p className="mt-1.5 min-h-8 text-[10px] leading-snug text-muted md:min-h-4 md:text-[11px]">
                  {note}
                </p>

                {/* Hard quotas first: the thing people compare between tiers. */}
                <dl className="mt-3 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-white/10 bg-white/10 text-[10px] sm:text-[10.5px] md:text-[11.5px]">
                  {plan.limits.map((limit, limitIndex) => {
                    const oddLast =
                      plan.limits.length % 2 === 1 &&
                      limitIndex === plan.limits.length - 1;
                    return (
                      <div
                        key={limit.label}
                        className={`min-w-0 px-2 py-1.5 ${
                          featured ? "bg-[#0c120b]/55" : "bg-[#0b0b0b]/45"
                        } ${oddLast ? "col-span-2" : ""}`}
                      >
                        <dt className="text-[8px] uppercase tracking-[0.08em] text-muted/80 sm:text-[8.5px] md:text-[9.5px]">
                          {limit.label}
                        </dt>
                        <dd className="mt-0.5 font-medium leading-snug text-paper tabular-nums">
                          {limit.value}
                        </dd>
                      </div>
                    );
                  })}
                </dl>

                <ul className="mt-3 flex-1 space-y-2 md:mt-4 md:space-y-2.5">
                  {plan.features.map((feature) => (
                    <li
                      key={feature}
                      className="flex gap-1.5 text-[11px] leading-snug text-paper/90 sm:gap-2 sm:text-[11.5px] md:text-[13px] md:leading-relaxed"
                    >
                      <Check
                        className="mt-0.5 size-3 shrink-0 text-lime sm:size-3.5 md:size-4"
                        aria-hidden
                      />
                      {feature}
                    </li>
                  ))}
                </ul>

                <div className="mt-4 border-t border-white/10 pt-4 md:mt-6 md:pt-5">
                  {featured ? (
                    <AiButton
                      href={planHref(plan)}
                      label={plan.cta}
                      external={false}
                      className="plan-ai-btn w-full px-4 text-[11px] shadow-[0_10px_28px_-16px_rgba(200,241,105,0.55)] sm:text-xs md:text-sm"
                    />
                  ) : (
                    <a href={planHref(plan)} className={ctaClass(plan.tone)}>
                      {plan.cta}
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>

        <p
          data-plan-el
          className="relative z-10 mx-auto mt-8 max-w-2xl text-center text-xs leading-relaxed text-muted md:text-[13px]"
        >
          Prices in INR. Paid plans start with an email so we can set up your
          account. No card is charged on this page.
        </p>
      </div>
      </div>

      {/* Statutory smoking warning sits in the hero flow above. */}
    </section>
  );
}
