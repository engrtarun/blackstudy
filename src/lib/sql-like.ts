/**
 * D1 caps a LIKE pattern at 50 bytes. Truncate by UTF-8 bytes (not by UTF-16
 * code units) so a Hindi or emoji query cannot turn a 40-character slice into a
 * 120-byte pattern and fail the query.
 */
const MAX_LIKE_PATTERN_BYTES = 50;
const WILDCARD_BYTES = 2; // the surrounding %

export function likePattern(value: string, maxBytes = MAX_LIKE_PATTERN_BYTES - WILDCARD_BYTES): string {
  const encoder = new TextEncoder();
  let inner = "";
  let bytes = 0;
  for (const character of value) {
    const size = encoder.encode(character).length;
    if (bytes + size > maxBytes) break;
    inner += character;
    bytes += size;
  }
  return `%${inner}%`;
}
