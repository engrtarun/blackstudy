export const PIN_LENGTH = 4;
export const DEMO_PIN = "4826";
export const DEMO_OTP = "123456";

/**
 * A 4-digit PIN has 10,000 combinations, so the digits matter less than the
 * shape. These are the shapes an attacker tries first, and the ones a tired
 * person picks at 1 am.
 */
export function pinIssue(pin: string): string | null {
  if (pin.length !== PIN_LENGTH || !/^\d+$/.test(pin)) return null;

  const digits = pin.split("").map(Number);

  if (digits.every((d) => d === digits[0])) {
    return "All four digits are the same. Anyone would try that first.";
  }

  const steps = digits.slice(1).map((d, i) => d - digits[i]);
  if (steps.every((s) => s === 1)) return "That's a straight line up. Pick something only you know.";
  if (steps.every((s) => s === -1)) return "That's a straight line down. Pick something only you know.";

  // keypad columns and the four corners
  const columns = ["2580", "0852", "1470", "0741", "3690", "0963"];
  const corners = ["1397", "7931", "1793", "3971"];
  if (columns.includes(pin) || corners.includes(pin)) {
    return "That's a straight line on the keypad. Try a shape, not a line.";
  }

  const year = Number(pin);
  if (year >= 1940 && year <= 2026) return "That looks like a birth year. Someone who knows you would guess it.";

  return null;
}

/** Seconds to wait after the Nth failure. Five free tries, then three steps. */
export const FREE_TRIES = 5;
const COOLDOWN_STEPS = [30, 120, 600];

export function cooldownFor(failures: number): number {
  if (failures < FREE_TRIES) return 0;
  const index = Math.min(failures - FREE_TRIES, COOLDOWN_STEPS.length - 1);
  return COOLDOWN_STEPS[index];
}

/** "tarun@gmail.com" -> "t••••@gmail.com" */
export function maskEmail(email: string): string {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  const head = name.slice(0, 1);
  return `${head}${"•".repeat(Math.max(3, name.length - 1))}@${domain}`;
}

export function clock(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.max(0, seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/** The four strength steps used by /start, reused here so the two flows match. */
export function passwordStrength(value: string): { step: number; label: string } {
  let step = 0;
  if (value.length >= 10) step++;
  if (value.length >= 14) step++;
  if (/[^A-Za-z0-9]/.test(value)) step++;
  if (/\d/.test(value) && /[A-Za-z]/.test(value)) step++;
  const label = ["Empty", "Weak", "Okay", "Good", "Strong"][step];
  return { step, label };
}
