import { describe, expect, test } from "bun:test";
import { extensionForMime, rotatedBoundingBox } from "../../src/lib/image-crop";

describe("rotatedBoundingBox", () => {
  test("keeps dimensions at 0 and 180 degrees", () => {
    expect(rotatedBoundingBox(1200, 800, 0)).toEqual({ width: 1200, height: 800 });
    const turned = rotatedBoundingBox(1200, 800, 180);
    expect(turned.width).toBeCloseTo(1200, 5);
    expect(turned.height).toBeCloseTo(800, 5);
  });

  test("swaps dimensions at 90 and 270 degrees", () => {
    const right = rotatedBoundingBox(1200, 800, 90);
    expect(right.width).toBeCloseTo(800, 5);
    expect(right.height).toBeCloseTo(1200, 5);
    const left = rotatedBoundingBox(1200, 800, -90);
    expect(left.width).toBeCloseTo(800, 5);
    expect(left.height).toBeCloseTo(1200, 5);
  });

  test("covers the diagonal at 45 degrees", () => {
    const box = rotatedBoundingBox(100, 100, 45);
    expect(box.width).toBeCloseTo(141.421, 3);
    expect(box.height).toBeCloseTo(141.421, 3);
  });
});

describe("extensionForMime", () => {
  test("maps encoder output to a safe file extension", () => {
    expect(extensionForMime("image/webp")).toBe("webp");
    expect(extensionForMime("image/jpeg")).toBe("jpg");
    expect(extensionForMime("image/png")).toBe("png");
    expect(extensionForMime("image/gif")).toBe("gif");
    expect(extensionForMime("application/octet-stream")).toBe("webp");
  });
});
