import { describe, expect, test } from "bun:test";
import {
  SWIPE_DISTANCE_RATIO,
  SWIPE_VELOCITY,
  resolveSwipeIndex,
} from "../../src/lib/hero-swipe";

const step = 300;

function release(overrides: Partial<Parameters<typeof resolveSwipeIndex>[0]> = {}) {
  return resolveSwipeIndex({
    index: 2,
    count: 5,
    offsetX: 0,
    step,
    velocityX: 0,
    ...overrides,
  });
}

describe("resolveSwipeIndex", () => {
  test("a tap with no movement stays on the card", () => {
    expect(release()).toBe(2);
  });

  test("a small slow drag snaps back", () => {
    expect(release({ offsetX: step * (SWIPE_DISTANCE_RATIO - 0.01) })).toBe(2);
    expect(release({ offsetX: -step * (SWIPE_DISTANCE_RATIO - 0.01) })).toBe(2);
  });

  test("dragging past the distance threshold advances or retreats", () => {
    expect(release({ offsetX: -step * (SWIPE_DISTANCE_RATIO + 0.05) })).toBe(3);
    expect(release({ offsetX: step * (SWIPE_DISTANCE_RATIO + 0.05) })).toBe(1);
  });

  test("a fast flick wins even when the finger barely moved", () => {
    expect(release({ offsetX: -10, velocityX: -(SWIPE_VELOCITY + 0.1) })).toBe(3);
    expect(release({ offsetX: 10, velocityX: SWIPE_VELOCITY + 0.1 })).toBe(1);
  });

  test("a slow flick under the velocity threshold does not page", () => {
    expect(release({ offsetX: -10, velocityX: -(SWIPE_VELOCITY - 0.1) })).toBe(2);
  });

  test("the deck clamps at the first and last card", () => {
    expect(release({ index: 0, offsetX: step })).toBe(0);
    expect(release({ index: 4, offsetX: -step })).toBe(4);
  });

  test("a single-card deck never pages", () => {
    expect(release({ index: 0, count: 1, offsetX: -step })).toBe(0);
  });
});
