import crypto from "node:crypto";

/** Normalises a submitted answer or stored flag before comparison. */
export const normalizeFlag = (value, caseSensitive = true) => {
  const s = String(value ?? "").trim();
  return caseSensitive ? s : s.toLowerCase();
};

/** Constant-time comparison (hashing first makes both sides the same length). */
export function flagMatches(answer, flag, caseSensitive = true) {
  const expected = normalizeFlag(flag, caseSensitive);
  if (!expected) return false;
  const a = crypto.createHash("sha256").update(normalizeFlag(answer, caseSensitive)).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}
