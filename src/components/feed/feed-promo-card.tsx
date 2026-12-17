import Link from "next/link";
import { Sparkles } from "lucide-react";

export type FeedPromo = {
  href: string;
  /** Tiny label (brand or campaign), shown on the art and in the bar. */
  eyebrow: string;
  /** Headline drawn on the 16:9 art. */
  title: string;
  /** One-line pitch in the bottom bar. */
  blurb: string;
  cta: string;
  caption?: string;
  image?: string;
};

/**
 * Full-width promo unit in the Prime phone-app catalogue style: 16:9 art, a
 * bottom bar with a mark, copy and a filled CTA, and a caption underneath.
 * Kept presentation-only so future partner or campaign slots can feed it data
 * without new layout work; it renders only on phones, where the reference
 * places it between rows.
 */
export function FeedPromoCard({ promo }: { promo: FeedPromo }) {
  return (
    <section aria-label="Promotion" className="px-[var(--feed-gutter)] lg:hidden">
      <Link
        href={promo.href}
        className="group block overflow-hidden rounded-xl border border-white/10 bg-[#141414] transition-colors hover:border-white/25 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
      >
        <span className="relative block aspect-video overflow-hidden bg-gradient-to-br from-[#12251b] via-[#08130d] to-black">
          {promo.image ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={promo.image}
                alt=""
                aria-hidden
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 size-full scale-110 object-cover opacity-30 blur-md"
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={promo.image}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="absolute inset-0 size-full object-contain transition-transform duration-500 ease-out group-hover:scale-[1.02]"
              />
              <span
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent"
              />
            </>
          ) : (
            <>
              <span aria-hidden className="dot-grid absolute inset-0 opacity-50" />
              <span
                aria-hidden
                className="absolute inset-0 bg-[radial-gradient(120%_100%_at_15%_0%,rgba(200,241,105,0.16),transparent_60%)]"
              />
              <span className="absolute left-3 top-3 rounded-full border border-lime/30 bg-black/45 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] text-lime backdrop-blur-sm">
                {promo.eyebrow}
              </span>
              <span className="absolute inset-x-4 bottom-3 pr-8 font-serif text-[1.3rem] leading-[1.08] text-white">
                {promo.title}
              </span>
              <Sparkles
                className="absolute bottom-4 right-3 size-5 text-lime/80"
                aria-hidden
              />
            </>
          )}
        </span>

        <span className="flex items-center gap-2.5 px-2.5 py-2">
          <span className="grid size-8 shrink-0 place-items-center rounded-[4px] bg-lime text-black">
            <Sparkles className="size-4" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[10px] uppercase tracking-[0.12em] text-white/50">
              {promo.eyebrow}
            </span>
            <span className="block truncate text-[0.8rem] font-semibold text-white">
              {promo.blurb}
            </span>
          </span>
          <span className="shrink-0 rounded-[4px] bg-lime px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.06em] text-black">
            {promo.cta}
          </span>
        </span>
      </Link>
      {promo.caption ? (
        <p className="mt-2 px-0.5 text-xs text-white/55">{promo.caption}</p>
      ) : null}
    </section>
  );
}
