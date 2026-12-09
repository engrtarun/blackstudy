import { describe, expect, test } from "bun:test";
import {
  authMethodLabel,
  countryName,
  describeSession,
  locationLabel,
  parseUserAgent,
} from "../../src/lib/session-display";

describe("parseUserAgent", () => {
  test("labels a desktop Chrome browser", () => {
    const result = parseUserAgent(
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
    );
    expect(result.browser).toBe("Chrome");
    expect(result.os).toBe("Windows");
    expect(result.device).toBe("desktop");
    expect(result.label).toBe("Chrome on Windows");
  });

  test("spots phones and tablets", () => {
    expect(
      parseUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      ).device,
    ).toBe("mobile");
    expect(
      parseUserAgent(
        "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
      ).device,
    ).toBe("tablet");
  });

  test("falls back cleanly for an empty user agent", () => {
    expect(parseUserAgent(null)).toMatchObject({
      browser: "Unknown browser",
      device: "desktop",
      label: "Unknown device",
    });
  });
});

describe("location labels", () => {
  test("joins city, region and country without duplicates", () => {
    expect(locationLabel("Delhi", "Delhi", "IN")).toBe("Delhi, India");
  });

  test("hides unknown and Tor markers", () => {
    expect(countryName("XX")).toBeNull();
    expect(countryName("T1")).toBe("Tor network");
    expect(locationLabel(null, null, null)).toBeNull();
  });
});

describe("authMethodLabel", () => {
  test("maps every known method and an unknown one", () => {
    expect(authMethodLabel("password")).toBe("Password sign-in");
    expect(authMethodLabel("google")).toBe("Google sign-in");
    expect(authMethodLabel("signup")).toBe("New account");
    expect(authMethodLabel("password_reset")).toBe("Password reset");
    expect(authMethodLabel(null)).toBe("Sign-in method unknown");
  });
});

describe("describeSession", () => {
  test("combines device, method and coarse location", () => {
    expect(
      describeSession({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36",
        authMethod: "google",
        city: "Mumbai",
        region: "Maharashtra",
        country: "IN",
      }),
    ).toEqual({
      device: "desktop",
      deviceLabel: "Chrome on Windows",
      authLabel: "Google sign-in",
      locationLabel: "Mumbai, Maharashtra, India",
    });
  });
});
