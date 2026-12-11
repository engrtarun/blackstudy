import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminNotice, AdminPageHeader } from "@/components/admin/admin-ui";
import { listHeroSlots, type HeroSlotRow } from "@/db/hero-slots";
import { saveHeroSlotAction } from "@/lib/actions/admin-feed-hero";
import { HERO_AUTO_KEYS, HERO_SLOT_COUNT } from "@/lib/feed-hero-slots";
import { getAdminSession } from "@/lib/security";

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

function SlotForm({ slot, position }: { slot: HeroSlotRow | undefined; position: number }) {
  const id = (name: string) => `slot-${position}-${name}`;
  return (
    <form action={saveHeroSlotAction} className="space-y-3 border border-line p-4">
      <input type="hidden" name="position" value={position} />
      <header className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold text-paper">Slot {position}</h2>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input
            type="checkbox"
            name="enabled"
            defaultChecked={slot?.enabled ?? false}
            className="accent-lime"
          />
          Enabled
        </label>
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
            Video URL (local mp4)
          </label>
          <input
            id={id("videoUrl")}
            name="videoUrl"
            maxLength={2000}
            defaultValue={slot?.videoUrl ?? ""}
            className="field"
            placeholder="/videos/hero/name.mp4"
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
            placeholder="1080p · muted loop"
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

export default async function AdminFeedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getAdminSession())) redirect("/admin/login");

  const sp = await searchParams;
  const done = typeof sp.done === "string" ? sp.done : null;
  const error = typeof sp.error === "string" ? sp.error : null;

  const slots = await listHeroSlots();
  const byPosition = new Map(slots.map((slot) => [slot.position, slot]));
  const positions = Array.from({ length: HERO_SLOT_COUNT }, (_, index) => index + 1);
  const enabledCount = slots.filter((slot) => slot.enabled).length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Feed"
        title="Hero slots"
        description={`The ${HERO_SLOT_COUNT} slots behind the /feed billboard, in display order. Auto slots resolve from the live queries; custom slots carry their own copy and an optional locally hosted video.`}
      />

      {done ? <AdminNotice tone="success">Slot {done} saved. The feed revalidated.</AdminNotice> : null}
      {error ? (
        <AdminNotice tone="danger">
          {errorMessages[error] ?? "That action could not be completed. Reload and try again."}
        </AdminNotice>
      ) : null}

      <div className="border-y border-line py-4 text-xs leading-relaxed text-muted">
        <p>
          {enabledCount} of {HERO_SLOT_COUNT} slots enabled. Empty or unresolvable slots are
          skipped on the wall, so the dot count always matches the rendered slides.
        </p>
        <p className="mt-2">
          Videos live in <code className="text-paper/80">public/videos/hero/</code>. Download one
          with <code className="text-paper/80">bun run hero:video &lt;youtube-url&gt; &lt;slug&gt;</code>,
          then paste the printed path into the slot.
        </p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        {positions.map((position) => (
          <SlotForm key={position} position={position} slot={byPosition.get(position)} />
        ))}
      </div>
    </div>
  );
}
