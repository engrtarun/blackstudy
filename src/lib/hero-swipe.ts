/**
 * Pure swipe math for the phone hero deck. Kept environment-free so the
 * nesting/velocity rules can be unit-tested without a DOM.
 */

/** Share of a card the finger must travel before the deck commits a page. */
export const SWIPE_DISTANCE_RATIO = 0.22;

/** A quick flick wins even when the finger barely moved (px per ms). */
export const SWIPE_VELOCITY = 0.35;

export type SwipeRelease = {
  /** Card currently at rest. */
  index: number;
  count: number;
  /** Total drag distance in px; negative means the finger moved left. */
  offsetX: number;
  /** Card width plus gap in px. */
  step: number;
  /** Recent horizontal velocity in px/ms; negative is a left flick. */
  velocityX: number;
};

/**
 * Card the deck should settle on after a drag. Cards do not wrap here: the
 * first and last cards resist a swipe past the edge and spring back.
 */
export function resolveSwipeIndex({
  index,
  count,
  offsetX,
  step,
  velocityX,
}: SwipeRelease): number {
  if (count <= 1) return 0;

  const flickLeft = velocityX <= -SWIPE_VELOCITY;
  const flickRight = velocityX >= SWIPE_VELOCITY;
  const dragLeft = offsetX <= -step * SWIPE_DISTANCE_RATIO;
  const dragRight = offsetX >= step * SWIPE_DISTANCE_RATIO;

  let next = index;
  if (flickLeft || dragLeft) next = index + 1;
  else if (flickRight || dragRight) next = index - 1;

  return Math.min(count - 1, Math.max(0, next));
}
