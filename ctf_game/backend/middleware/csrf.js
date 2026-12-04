import { AppError } from "../lib/errors.js";

const SAFE = new Set(["GET", "HEAD", "OPTIONS"]);

/*
 * CSRF defence in depth (SameSite=Lax cookies already block most of it): every state-changing
 * request must carry `X-Requested-With: XMLHttpRequest`. Browsers cannot add a custom header to a
 * cross-site request without a CORS preflight, which this API does not allow.
 */
export function requireAjaxHeader(req, res, next) {
  if (SAFE.has(req.method) || req.get("X-Requested-With") === "XMLHttpRequest") return next();
  return next(new AppError(403, "CSRF_HEADER_MISSING", "Missing X-Requested-With header"));
}
