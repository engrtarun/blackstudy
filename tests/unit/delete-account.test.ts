import { describe, expect, test } from "bun:test";
import { deleteAccountSchema } from "../../src/lib/validation/articles";

const base = {
  confirmUsername: "tanyagupta",
  password: "",
  acknowledge: "yes",
};

describe("delete account schema", () => {
  test("accepts username + explicit acknowledgement", () => {
    expect(deleteAccountSchema.safeParse(base).success).toBe(true);
  });

  test("requires an explicit acknowledgement", () => {
    const result = deleteAccountSchema.safeParse({ ...base, acknowledge: "" });
    expect(result.success).toBe(false);
  });

  test("requires a username", () => {
    const result = deleteAccountSchema.safeParse({ ...base, confirmUsername: "   " });
    expect(result.success).toBe(false);
  });

  test("treats a missing password as empty so Google-only accounts can delete", () => {
    const result = deleteAccountSchema.safeParse({
      confirmUsername: "tanyagupta",
      acknowledge: "yes",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.password).toBe("");
  });
});
