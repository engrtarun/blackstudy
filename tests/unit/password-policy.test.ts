import { describe, expect, test } from "bun:test";
import { PASSWORD_MIN_LENGTH, passwordPolicyIssue } from "../../src/lib/password-policy";

describe("password policy", () => {
  test("rejects short passwords", () => {
    expect(passwordPolicyIssue("short")).toContain(String(PASSWORD_MIN_LENGTH));
    expect(passwordPolicyIssue("a".repeat(PASSWORD_MIN_LENGTH - 1))).not.toBeNull();
  });

  test("accepts a long passphrase", () => {
    expect(passwordPolicyIssue("quiet-orbit-cobalt-42")).toBeNull();
  });

  test("rejects common passwords regardless of case or spaces", () => {
    expect(passwordPolicyIssue("Password123")).not.toBeNull();
    expect(passwordPolicyIssue(" pass word 123 ")).not.toBeNull();
  });

  test("rejects repeated characters and all-digit passwords", () => {
    expect(passwordPolicyIssue("aaaaaaaaaaaa")).not.toBeNull();
    expect(passwordPolicyIssue("8392017465")).not.toBeNull();
  });

  test("accepts digits mixed with letters", () => {
    expect(passwordPolicyIssue("8392017465ab")).toBeNull();
  });
});
