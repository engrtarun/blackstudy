import { describe, expect, test } from "bun:test";
import {
  DEFAULT_FEED_ROW_ORDER,
  FEED_ROW_KEYS,
  moveFeedRow,
  resolveFeedRowOrder,
} from "../../src/lib/feed-rows";

describe("feed row order", () => {
  test("defaults cover every shelf exactly once", () => {
    expect(new Set(DEFAULT_FEED_ROW_ORDER).size).toBe(FEED_ROW_KEYS.length);
    expect(DEFAULT_FEED_ROW_ORDER.length).toBe(FEED_ROW_KEYS.length);
  });

  test("a saved order is kept as-is", () => {
    const saved = [...FEED_ROW_KEYS].reverse();
    expect(resolveFeedRowOrder(saved)).toEqual(saved);
  });

  test("unknown and duplicate keys are dropped, missing shelves appended", () => {
    const order = resolveFeedRowOrder(["promo", "nope", "promo", "latest"]);
    expect(order.slice(0, 2)).toEqual(["promo", "latest"]);
    expect(order.length).toBe(FEED_ROW_KEYS.length);
    for (const key of FEED_ROW_KEYS) expect(order).toContain(key);
  });

  test("malformed values fall back to the full default order", () => {
    expect(resolveFeedRowOrder(null)).toEqual([...DEFAULT_FEED_ROW_ORDER]);
    expect(resolveFeedRowOrder("latest")).toEqual([...DEFAULT_FEED_ROW_ORDER]);
    expect(resolveFeedRowOrder({ latest: true })).toEqual([...DEFAULT_FEED_ROW_ORDER]);
  });

  test("move swaps neighbours and no-ops at the edges", () => {
    const order = resolveFeedRowOrder(null);
    const moved = moveFeedRow(order, "latest", "up");
    expect(moved.indexOf("latest")).toBe(order.indexOf("latest") - 1);

    const first = order[0];
    expect(moveFeedRow(order, first, "up")).toEqual(order);
    const last = order[order.length - 1];
    expect(moveFeedRow(order, last, "down")).toEqual(order);
  });

  test("move of an unknown key leaves the order untouched", () => {
    const order = resolveFeedRowOrder(null);
    expect(moveFeedRow(order, "missing" as never, "up")).toEqual(order);
  });
});
