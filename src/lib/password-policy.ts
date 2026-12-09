/**
 * Password policy shared by signup, password change and admin user creation.
 * PBKDF2 is capped at 100,000 iterations on Cloudflare Workers, so a longer
 * minimum and a common-password blocklist carry more weight than hash cost.
 */
export const PASSWORD_MIN_LENGTH = 10;

const COMMON_PASSWORDS = new Set([
  "1234567890",
  "123456789",
  "12345678",
  "abc12345",
  "admin123",
  "admin1234",
  "blackstudy",
  "blackstudy123",
  "changeme",
  "cricket123",
  "football1",
  "helloworld",
  "iloveyou",
  "iloveyou1",
  "india123",
  "letmein",
  "letmein12",
  "letmein123",
  "mypassword",
  "password",
  "password1",
  "password12",
  "password123",
  "password1234",
  "qwerty123",
  "qwerty1234",
  "qwertyuiop",
  "student123",
  "welcome",
  "welcome1",
  "welcome12",
  "welcome123",
]);

export function passwordPolicyIssue(value: string): string | null {
  if (value.length < PASSWORD_MIN_LENGTH) {
    return `Password needs at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  const normalized = value.toLowerCase().replace(/\s+/g, "");
  if (COMMON_PASSWORDS.has(normalized)) {
    return "That password is too common. Pick something less guessable.";
  }
  if (/^(.)\1{5,}$/.test(normalized)) {
    return "That password repeats one character. Pick something stronger.";
  }
  if (/^\d+$/.test(normalized)) {
    return "Use letters as well as numbers.";
  }
  return null;
}
