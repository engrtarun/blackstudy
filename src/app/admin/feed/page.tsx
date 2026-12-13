import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";
import { FeedVideoLibrary } from "@/components/admin/feed-video-library";
import { listFeedPromos, type FeedPromoRow } from "@/db/feed-promos";
import { listHeroSlots, type HeroSlotRow } from "@/db/hero-slots";
import { getFeedRowOrder } from "@/db/site-queries";
import { listVideoAssets, videoConfigStatus } from "@/lib/github-videos";
import {
  moveHeroSlotAction,
  saveHeroSlotAction,
} from "@/lib/actions/admin-feed-hero";
import {
  deleteFeedPromoAction,
  moveFeedPromoAction,
  saveFeedPromoAction,
} from "@/lib/actions/admin-feed-promos";
import { moveFeedRowAction } from "@/lib/actions/admin-feed-rows";
import { HERO_AUTO_KEYS, HERO_SLOT_COUNT } from "@/lib/feed-hero-slots";
import { FEED_ROW_LABELS } from "@/lib/feed-rows";
import { getAdminSession } from "@/lib/security";
import { VIDEO_MAX_BYTES } from "@/lib/video-assets";
import { VIDEO_ERROR_MESSAGES } from "@/lib/video-errors";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Feed hero",
  robots: { index: false, follow: false },
};

const errorMessages: Record<string, string> = {
  origin: "That request could not be verified. Reload and try again.",
  position: "Slot positions run 1 to 9.",
  auto: "An auto slot needs one of the listed sources.",
  custom: "A custom slot needs at least a title and an href.",
  promo: "A promo needs a label, title, pitch, link and CTA.",
  "video-delete": "That video could not be deleted from GitHub. Try again.",
};

const autoLabels: Record<string, string> = {
  featured: "Editor's pick article",
  exam: "Next exam session",
  fresh: "Newest article",
  subject: "Subject spotlight",
  resource: "Newest library item",
  programme: "Programme spotlight",
  review: "Latest student review",
  subjectNext: "Second subject spotlight",
};

// Shared chrome for the tiny reorder controls sprinkled through the page.
const moveButton =
  "grid size-7 place-items-center rounded-sm border border-line text-xs leading-none text-paper/80 transition hover:border-paper/40 hover:text-paper disabled:cursor-not-allowed disabled:opacity-30";

function SlotForm({ slot, position }: { slot: HeroSlotRow | undefined; position: number }) {
  const id = (name: string) => `slot-${position}-${name}`;
  return (
    <form action={saveHeroSlotAction} className="space-y-3 border border-line p-4">
      <input type="hidden" name="position" value={position} />
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-paper">Slot {position}</h2>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1">
            <button
              type="submit"
              formAction={moveHeroSlotAction.bind(null, "up")}
              disabled={position === 1}
              aria-label={`Move slot ${position} up`}
              className={moveButton}
            >
              ↑
            </button>
            <button
              type="submit"
              formAction={moveHeroSlotAction.bind(null, "down")}
              disabled={position === HERO_SLOT_COUNT}
              aria-label={`Move slot ${position} down`}
              className={moveButton}
            >
              ↓
            </button>
          </div>
          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              name="enabled"
              defaultChecked={slot?.enabled ?? false}
              className="accent-lime"
            />
            Enabled
          </label>
        </div>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("source")} className="label mb-1.5 block text-muted">
            Source
          </label>
          <select
            id={id("source")}
            name="source"
            defaultValue={slot?.source ?? "auto"}
            className="field"
          >
            <option value="auto">Auto (from queries)</option>
            <option value="custom">Custom (hand-written)</option>
          </select>
        </div>
        <div>
          <label htmlFor={id("autoKey")} className="label mb-1.5 block text-muted">
            Auto source
          </label>
          <select
            id={id("autoKey")}
            name="autoKey"
            defaultValue={slot?.autoKey ?? ""}
            className="field"
          >
            <option value="">—</option>
            {HERO_AUTO_KEYS.map((key) => (
              <option key={key} value={key}>
                {autoLabels[key] ?? key}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-muted">
        Auto slots ignore the custom fields. A custom slot needs title + href; the rest is optional.
      </p>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("eyebrow")} className="label mb-1.5 block text-muted">
            Eyebrow
          </label>
          <input
            id={id("eyebrow")}
            name="eyebrow"
            maxLength={80}
            defaultValue={slot?.eyebrow ?? ""}
            className="field"
            placeholder="Just dropped"
          />
        </div>
        <div>
          <label htmlFor={id("title")} className="label mb-1.5 block text-muted">
            Title
          </label>
          <input
            id={id("title")}
            name="title"
            maxLength={160}
            defaultValue={slot?.title ?? ""}
            className="field"
            placeholder="CC Python — official trailer"
          />
        </div>
      </div>

      <div>
        <label htmlFor={id("dek")} className="label mb-1.5 block text-muted">
          Description
        </label>
        <textarea
          id={id("dek")}
          name="dek"
          rows={2}
          maxLength={400}
          defaultValue={slot?.dek ?? ""}
          className="field"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("href")} className="label mb-1.5 block text-muted">
            Link (href)
          </label>
          <input
            id={id("href")}
            name="href"
            maxLength={2000}
            defaultValue={slot?.href ?? ""}
            className="field"
            placeholder="/subjects/python-programming"
          />
        </div>
        <div>
          <label htmlFor={id("cta")} className="label mb-1.5 block text-muted">
            Button label
          </label>
          <input
            id={id("cta")}
            name="cta"
            maxLength={40}
            defaultValue={slot?.cta ?? ""}
            className="field"
            placeholder="Open subject"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("imageUrl")} className="label mb-1.5 block text-muted">
            Poster image URL
          </label>
          <input
            id={id("imageUrl")}
            name="imageUrl"
            maxLength={2000}
            defaultValue={slot?.imageUrl ?? ""}
            className="field"
            placeholder="https://… or /images/…"
          />
        </div>
        <div>
          <label htmlFor={id("videoUrl")} className="label mb-1.5 block text-muted">
            Video URL (trailer)
          </label>
          <input
            id={id("videoUrl")}
            name="videoUrl"
            maxLength={2000}
            defaultValue={slot?.videoUrl ?? ""}
            className="field"
            placeholder="/api/videos/asset/name.mp4"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("chip")} className="label mb-1.5 block text-muted">
            Corner chip
          </label>
          <input
            id={id("chip")}
            name="chip"
            maxLength={40}
            defaultValue={slot?.chip ?? ""}
            className="field"
            placeholder="TRAILER"
          />
        </div>
        <div>
          <label htmlFor={id("meta")} className="label mb-1.5 block text-muted">
            Meta line
          </label>
          <input
            id={id("meta")}
            name="meta"
            maxLength={120}
            defaultValue={slot?.meta ?? ""}
            className="field"
            placeholder="1080p · muted"
          />
        </div>
      </div>

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-sm bg-lime px-4 py-2 text-xs font-semibold text-ink transition hover:brightness-110"
      >
        Save slot {position}
      </button>
    </form>
  );
}

function PromoForm({ promo }: { promo?: FeedPromoRow }) {
  const id = (name: string) => `promo-${promo?.id ?? "new"}-${name}`;
  return (
    <form action={saveFeedPromoAction} className="space-y-3 border border-line p-4">
      {promo ? <input type="hidden" name="id" value={promo.id} /> : null}
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-paper">
          {promo ? `Promo ${promo.position}` : "New promo"}
        </h2>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={promo?.enabled ?? true}
            className="accent-lime"
          />
          Enabled
        </label>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("eyebrow")} className="label mb-1.5 block text-muted">
            Label
          </label>
          <input
            id={id("eyebrow")}
            name="eyebrow"
            maxLength={60}
            defaultValue={promo?.eyebrow ?? ""}
            className="field"
            placeholder="Vedixa AI"
          />
        </div>
        <div>
          <label htmlFor={id("title")} className="label mb-1.5 block text-muted">
            Headline
          </label>
          <input
            id={id("title")}
            name="title"
            maxLength={120}
            defaultValue={promo?.title ?? ""}
            className="field"
            placeholder="Ask your notes anything."
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("blurb")} className="label mb-1.5 block text-muted">
            One-line pitch
          </label>
          <input
            id={id("blurb")}
            name="blurb"
            maxLength={80}
            defaultValue={promo?.blurb ?? ""}
            className="field"
            placeholder="Free to start"
          />
        </div>
        <div>
          <label htmlFor={id("cta")} className="label mb-1.5 block text-muted">
            CTA label
          </label>
          <input
            id={id("cta")}
            name="cta"
            maxLength={40}
            defaultValue={promo?.cta ?? ""}
            className="field"
            placeholder="See plans"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={id("href")} className="label mb-1.5 block text-muted">
            Link (href)
          </label>
          <input
            id={id("href")}
            name="href"
            maxLength={2000}
            defaultValue={promo?.href ?? ""}
            className="field"
            placeholder="/subscription"
          />
        </div>
        <div>
          <label htmlFor={id("caption")} className="label mb-1.5 block text-muted">
            Caption
          </label>
          <input
            id={id("caption")}
            name="caption"
            maxLength={120}
            defaultValue={promo?.caption ?? ""}
            className="field"
            placeholder="New · AI study tools"
          />
        </div>
      </div>

      <div>
        <label htmlFor={id("imageUrl")} className="label mb-1.5 block text-muted">
          16:9 artwork URL (optional)
        </label>
        <input
          id={id("imageUrl")}
          name="imageUrl"
          maxLength={2000}
          defaultValue={promo?.imageUrl ?? ""}
          className="field"
          placeholder="https://… — empty uses the typographic card"
        />
      </div>

      <button
        type="submit"
        className="inline-flex items-center gap-2 rounded-sm bg-lime px-4 py-2 text-xs font-semibold text-ink transition hover:brightness-110"
      >
        {promo ? "Save promo" : "Add promo"}
      </button>
    </form>
  );
}

export default async function AdminFeedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const [slots, promos, rowOrder, videoConfig, videoResult] = await Promise.all([
    listHeroSlots(),
    listFeedPromos(),
    getFeedRowOrder(),
    videoConfigStatus(),
    listVideoAssets(),
  ]);
  const byPosition = new Map(slots.map((slot) => [slot.position, slot]));
  const positions = Array.from({ length: HERO_SLOT_COUNT }, (_, index) => index + 1);
  const enabledCount = slots.filter((slot) => slot.enabled).length;

  const doneMessage =
    done === "order"
      ? "Hero order saved. The feed revalidated."
      : done === "promo"
        ? "Promos updated. The feed revalidated."
        : done === "rows"
          ? "Shelf order saved. The feed revalidated."
          : done === "video-deleted"
            ? "Video deleted from GitHub."
            : done
              ? `Slot ${done} saved. The feed revalidated.`
              : null;

  const videoError = videoResult.ok ? null : VIDEO_ERROR_MESSAGES[videoResult.error];
  const videoAssets = videoResult.ok ? videoResult.assets : [];

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Feed"
        title="Hero, shelves & promos"
        description={`The ${HERO_SLOT_COUNT} slots behind the /feed billboard, the shelf order below it, and the promo units that drop between rows. Every save revalidates the wall.`}
      />

      {doneMessage ? <AdminNotice tone="success">{doneMessage}</AdminNotice> : null}
      {error ? (
        <AdminNotice tone="danger">
          {errorMessages[error] ?? "That action could not be completed. Reload and try again."}
        </AdminNotice>
      ) : null}

      <div className="border-y border-line py-4 text-xs leading-relaxed text-muted">
        <p>
          {enabledCount} of {HERO_SLOT_COUNT} slots enabled. Use ↑/↓ on a slot to swap its
          contents with its neighbour. Empty or unresolvable slots are skipped on the wall, so the
          dot count always matches the rendered slides.
        </p>
        <p className="mt-2">
          Videos live on the GitHub release below, not in the repo. Upload a trailer, use{" "}
          <strong className="text-paper/80">Fill slot</strong> to drop its path into a hero form,
          then save that slot. A locally bundled file under{" "}
          <code className="text-paper/80">public/videos/hero/</code> still works when pasted
          directly. A video slot is held until the trailer ends, then the carousel advances.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {positions.map((position) => (
          <SlotForm key={position} position={position} slot={byPosition.get(position)} />
        ))}
      </div>

      <section className="space-y-4">
        <div className="border-y border-line py-4">
          <h2 className="text-sm font-semibold text-paper">Video library</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            GitHub Releases is the video store: upload/delete here, play from this site, and let
            visitors keep a copy in IndexedDB. The repo stays small and every upload gets an
            immutable name.
          </p>
        </div>
        <FeedVideoLibrary
          assets={videoAssets}
          maxBytes={VIDEO_MAX_BYTES}
          configured={videoConfig.configured}
          repo={videoConfig.repo}
          tag={videoConfig.tag}
          error={videoError}
        />
      </section>

      <section className="space-y-3">
        <div className="border-y border-line py-4">
          <h2 className="text-sm font-semibold text-paper">Shelf order</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Top to bottom order of the rows under the billboard. Empty rows skip themselves, so the
            wall stays clean when a shelf has nothing new.
          </p>
        </div>
        <ol className="divide-y divide-line border border-line">
          {rowOrder.map((key, index) => (
            <li key={key} className="flex items-center justify-between gap-3 px-4 py-2.5">
              <span className="text-sm text-paper">
                <span className="mr-2 inline-block w-5 text-right text-xs text-muted">
                  {index + 1}.
                </span>
                {FEED_ROW_LABELS[key]}
              </span>
              <div className="flex items-center gap-1.5">
                <form action={moveFeedRowAction}>
                  <input type="hidden" name="row" value={key} />
                  <button
                    type="submit"
                    name="direction"
                    value="up"
                    disabled={index === 0}
                    aria-label={`Move ${FEED_ROW_LABELS[key]} up`}
                    className={moveButton}
                  >
                    ↑
                  </button>
                </form>
                <form action={moveFeedRowAction}>
                  <input type="hidden" name="row" value={key} />
                  <button
                    type="submit"
                    name="direction"
                    value="down"
                    disabled={index === rowOrder.length - 1}
                    aria-label={`Move ${FEED_ROW_LABELS[key]} down`}
                    className={moveButton}
                  >
                    ↓
                  </button>
                </form>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="space-y-4">
        <div className="border-y border-line py-4">
          <h2 className="text-sm font-semibold text-paper">Promotions</h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            Full-width cards on the feed. The wall shows every enabled promo in this order (up to
            four) at the Promotions slot. Add a 16:9 image for a campaign, or leave it empty for the
            typographic card.
          </p>
        </div>

        {promos.map((promo, index) => (
          <article key={promo.id} className="space-y-3 border border-line p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">
                Promo {index + 1}
                {promo.enabled ? "" : " · off"}
              </h3>
              <div className="flex items-center gap-1.5">
                <form action={moveFeedPromoAction}>
                  <input type="hidden" name="id" value={promo.id} />
                  <button
                    type="submit"
                    name="direction"
                    value="up"
                    disabled={index === 0}
                    aria-label={`Move promo ${index + 1} up`}
                    className={moveButton}
                  >
                    ↑
                  </button>
                </form>
                <form action={moveFeedPromoAction}>
                  <input type="hidden" name="id" value={promo.id} />
                  <button
                    type="submit"
                    name="direction"
                    value="down"
                    disabled={index === promos.length - 1}
                    aria-label={`Move promo ${index + 1} down`}
                    className={moveButton}
                  >
                    ↓
                  </button>
                </form>
                <form action={deleteFeedPromoAction}>
                  <input type="hidden" name="id" value={promo.id} />
                  <button
                    type="submit"
                    className="rounded-sm border border-red-400/30 px-2 py-1 text-[11px] font-semibold text-red-300 transition hover:border-red-400/60"
                  >
                    Delete
                  </button>
                </form>
              </div>
            </div>
            <PromoForm promo={promo} />
          </article>
        ))}

        <PromoForm />
      </section>
    </div>
  );
}
