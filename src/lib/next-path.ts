const PATH_BASE = "https://blackstudy.invalid";
const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;

function isUnsafeRelativePath(value: string) {
  return (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\") ||
    CONTROL_CHARACTERS.test(value)
  );
}

/**
 * Only single-leading-slash relative paths are accepted for post-login
 * redirects. Raw tab/CR/LF are rejected because URL parsers strip them and
 * turn `"/\t/evil.example"` into `//evil.example`. Percent-encoded separators
 * and controls are rejected too, so a downstream `decodeURIComponent` cannot
 * reopen the same hole.
 */
export function sanitizeNextPath(value: unknown, fallback = "/articles") {
  if (typeof value !== "string") return fallback;

  const trimmed = value.trim();
  if (isUnsafeRelativePath(trimmed)) return fallback;

  try {
    const parsed = new URL(trimmed, PATH_BASE);
    if (parsed.origin !== PATH_BASE) return fallback;
  } catch {
    return fallback;
  }

  let decoded: string;
  try {
    decoded = decodeURIComponent(trimmed);
  } catch {
    return fallback;
  }
  if (decoded !== trimmed && isUnsafeRelativePath(decoded)) return fallback;

  return trimmed;
}
