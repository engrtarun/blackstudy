import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/utils";

/**
 * The closed diary as a physical object: a cloth cover, a hairline frame, the
 * page stack on the right and a lime ribbon. Purely decorative, so the whole
 * thing is hidden from assistive tech; the headings around it carry the copy.
 *
 * `state="opening"` swings the cover on its left hinge and the caller dims the
 * scene. `joltKey` restarts the wrong-PIN jolt without remounting the scene.
 */
export function DiaryBook({
  title,
  coverUrl,
  state,
  joltKey,
  className,
}: {
  title: string;
  coverUrl?: string | null;
  state: "closed" | "opening";
  joltKey: number;
  className?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("diary-book", className)}
      data-state={state}
      data-jolt={joltKey > 0 ? "" : undefined}
    >
      <div className="diary-book-glow" />

      <div key={joltKey} className="diary-book-body">
        <div className="diary-book-pages" />
        <div className="diary-book-leaf" />

        <div className="diary-book-cover overflow-hidden">
          {coverUrl ? (
            <>
              <span
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${coverUrl})` }}
              />
              <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/45" />
            </>
          ) : null}
          <span className="diary-book-spine" />
          <span className="diary-book-frame" />
          <div className="diary-book-face">
            <Wordmark decorative className="diary-book-mark" />
            <p className="diary-book-title">{title}</p>
            <span className="diary-book-meta">Private</span>
          </div>
        </div>
      </div>

      <span className="diary-book-ribbon" />
    </div>
  );
}
