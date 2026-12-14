/** Shared by the server lock and the client PIN pad; no secrets live here. */
export const DIARY_PIN_LENGTH = 4;

/**
 * Shapes an attacker tries first, and the ones a tired person picks at 1 am.
 * Returns a human sentence, or null when the PIN is acceptable.
 */
export function pinIssue(pin: string): string | null {
  if (pin.length !== DIARY_PIN_LENGTH || !/^\d+$/.test(pin)) return null;

  const digits = pin.split("").map(Number);
  if (digits.every((digit) => digit === digits[0])) {
    return "All four digits are the same. Anyone would try that first.";
  }

  const steps = digits.slice(1).map((digit, index) => digit - digits[index]);
  if (steps.every((step) => step === 1)) {
    return "That is a straight line up. Pick something only you know.";
  }
  if (steps.every((step) => step === -1)) {
    return "That is a straight line down. Pick something only you know.";
  }

  const columns = ["2580", "0852", "1470", "0741", "3690", "0963"];
  const corners = ["1397", "7931", "1793", "3971"];
  if (columns.includes(pin) || corners.includes(pin)) {
    return "That is a straight line on the keypad. Try a shape, not a line.";
  }

  const year = Number(pin);
  if (year >= 1940 && year <= new Date().getFullYear()) {
    return "That looks like a birth year. Someone who knows you would guess it.";
  }

  return null;
}

export const DIARY_FREE_TRIES = 5;
const COOLDOWN_STEPS_SECONDS = [30, 120, 600];

/** Seconds to wait after the Nth wrong try. Five free tries, then three steps. */
export function cooldownForFailures(failures: number): number {
  if (failures < DIARY_FREE_TRIES) return 0;
  const index = Math.min(failures - DIARY_FREE_TRIES, COOLDOWN_STEPS_SECONDS.length - 1);
  return COOLDOWN_STEPS_SECONDS[index] ?? 600;
}

export function secondsUntil(iso: string | null | undefined, now = Date.now()): number {
  if (!iso) return 0;
  const time = Date.parse(iso);
  if (!Number.isFinite(time)) return 0;
  return Math.max(0, Math.ceil((time - now) / 1000));
}

export function lockClock(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.max(0, seconds % 60);
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}
