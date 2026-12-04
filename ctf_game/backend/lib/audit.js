import { query } from "../db.js";
import { logger } from "./logger.js";

/** Records an admin action. Never fails the request that caused it. */
export async function audit(req, action, entityType, entityId = null, details = null) {
  try {
    await query("INSERT INTO audit_log (admin_id, admin_name, action, entity_type, entity_id, details) VALUES (?, ?, ?, ?, ?, ?)", [
      req.user.id,
      req.user.name,
      action,
      entityType,
      entityId,
      details ? JSON.stringify(details) : null,
    ]);
  } catch (err) {
    (req.log || logger).error({ err, action }, "Audit log write failed");
  }
}
