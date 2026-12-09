import { describe, expect, test } from "bun:test";
import {
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
} from "../../src/lib/validation/articles";

const challengeId = "3f2a9c1e-8b4d-4a6f-9e2c-1d5b7a9c0e3f";

describe("password reset schemas", () => {
  test("request accepts only Gmail addresses", () => {
    expect(passwordResetRequestSchema.safeParse({ email: "name@gmail.com" }).success).toBe(true);
    expect(passwordResetRequestSchema.safeParse({ email: "name@yahoo.com" }).success).toBe(false);
    expect(passwordResetRequestSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
  });

  test("confirm needs a UUID challenge, a 6-digit code and a matching strong password", () => {
    const base = {
      challengeId,
      code: "123456",
      password: "quiet-orbit-cobalt-42",
      confirmPassword: "quiet-orbit-cobalt-42",
    };
    expect(passwordResetConfirmSchema.safeParse(base).success).toBe(true);

    expect(
      passwordResetConfirmSchema.safeParse({ ...base, challengeId: "not-a-uuid" }).success,
    ).toBe(false);
    expect(passwordResetConfirmSchema.safeParse({ ...base, code: "12345" }).success).toBe(false);
    expect(passwordResetConfirmSchema.safeParse({ ...base, code: "abcdef" }).success).toBe(false);
    expect(
      passwordResetConfirmSchema.safeParse({ ...base, confirmPassword: "different-pass-42" })
        .success,
    ).toBe(false);
    expect(passwordResetConfirmSchema.safeParse({ ...base, password: "short" }).success).toBe(
      false,
    );
  });
});
