export const SIGNUP_CHALLENGE_COOKIE = "bs_signup_challenge";

export type SignupChallengeCookie = {
  challengeId: string;
  maskedEmail: string;
};

export function parseSignupChallengeCookie(
  raw: string | undefined | null,
): SignupChallengeCookie | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<SignupChallengeCookie>;
    if (
      typeof parsed.challengeId !== "string" ||
      typeof parsed.maskedEmail !== "string" ||
      !parsed.challengeId ||
      !parsed.maskedEmail
    ) {
      return null;
    }
    return { challengeId: parsed.challengeId, maskedEmail: parsed.maskedEmail };
  } catch {
    return null;
  }
}
