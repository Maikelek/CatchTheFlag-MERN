import crypto from "node:crypto";
import { query } from "../db.js";

const TTL_MINUTES = { verify_email: 24 * 60, reset_password: 30 };

const hash = (token) => crypto.createHash("sha256").update(token).digest("hex");

/** Creates a one-time token (only its hash is stored); older unused tokens of the same type die. */
export async function issueToken(userId, type) {
  const token = crypto.randomBytes(32).toString("hex");
  await query("UPDATE user_tokens SET used_at = NOW() WHERE user_id = ? AND type = ? AND used_at IS NULL", [userId, type]);
  await query("INSERT INTO user_tokens (user_id, type, token_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))", [
    userId,
    type,
    hash(token),
    TTL_MINUTES[type],
  ]);
  return token;
}

/** Marks a valid token as used and returns its user id, or null. Single use is enforced atomically. */
export async function consumeToken(token, type, tx = { query }) {
  const tokenHash = hash(token);
  const rows = await tx.query(
    "SELECT id, user_id FROM user_tokens WHERE token_hash = ? AND type = ? AND used_at IS NULL AND expires_at > NOW()",
    [tokenHash, type]
  );
  if (rows.length === 0) return null;
  const res = await tx.query("UPDATE user_tokens SET used_at = NOW() WHERE id = ? AND used_at IS NULL", [rows[0].id]);
  return res.affectedRows === 1 ? rows[0].user_id : null;
}
