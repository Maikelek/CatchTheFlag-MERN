import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { query } from "../db.js";
import { logger } from "./logger.js";

const BCRYPT_ROUNDS = 12;

/**
 * Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD when the database has no admin yet.
 * Existing accounts are never touched (an existing player with that e-mail is promoted).
 */
export async function bootstrapAdmin() {
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM users WHERE role = 'admin'");
  if (Number(n) > 0) return false;
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    logger.warn("There is no admin account. Set ADMIN_EMAIL and ADMIN_PASSWORD and restart to create one.");
    return false;
  }
  if (env.ADMIN_PASSWORD.length < 12) {
    logger.error("ADMIN_PASSWORD must have at least 12 characters – admin was not created");
    return false;
  }
  const [existing] = await query("SELECT id FROM users WHERE email = ?", [env.ADMIN_EMAIL]);
  if (existing) {
    await query("UPDATE users SET role = 'admin' WHERE id = ?", [existing.id]);
    logger.info(`Existing user ${env.ADMIN_EMAIL} was promoted to admin`);
    return true;
  }
  const hash = await bcrypt.hash(env.ADMIN_PASSWORD, BCRYPT_ROUNDS);
  await query("INSERT INTO users (name, email, password, role, email_verified_at) VALUES (?, ?, ?, 'admin', NOW())", [
    env.ADMIN_NAME.slice(0, 25),
    env.ADMIN_EMAIL,
    hash,
  ]);
  logger.info(`Admin account ${env.ADMIN_EMAIL} was created`);
  return true;
}

/** Non-fatal checks after start; problems are logged, never swallowed silently. */
export async function runStartupChecks() {
  try {
    await bootstrapAdmin();
    // Accounts that still use their e-mail as password (the old SQL seed did that) must change it.
    const admins = await query("SELECT id, email, password FROM users WHERE role = 'admin' AND must_change_password = 0");
    for (const admin of admins) {
      if (await bcrypt.compare(admin.email, admin.password)) {
        await query("UPDATE users SET must_change_password = 1 WHERE id = ?", [admin.id]);
        logger.warn(`[SECURITY] Admin "${admin.email}" uses the default seed password – a change is forced at next login`);
      }
    }
  } catch (err) {
    logger.error({ err }, "Startup checks failed");
  }
}
