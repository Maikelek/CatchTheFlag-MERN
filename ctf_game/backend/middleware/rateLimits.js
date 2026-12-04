import { rateLimit, ipKeyGenerator } from "express-rate-limit";

const handler = (message) => (req, res, next, options) => res.status(options.statusCode).json({ error: { code: "RATE_LIMITED", message } });

const byUser = (req) => (req.session?.user?.id ? `u${req.session.user.id}` : ipKeyGenerator(req.ip));

const limiter = (opts, message) => rateLimit({ standardHeaders: "draft-7", legacyHeaders: false, handler: handler(message), ...opts });

/** Fresh limiter instances (each app gets its own counters). */
export function createLimiters() {
  return {
    loginLimiter: limiter(
      {
        windowMs: 15 * 60 * 1000,
        limit: 10,
        skipSuccessfulRequests: true,
        requestWasSuccessful: (req, res) => res.locals.loginOk === true,
      },
      "Too many login attempts, try again in 15 minutes"
    ),

    registerLimiter: limiter({ windowMs: 60 * 60 * 1000, limit: 10 }, "Too many registrations from this address, try again later"),

    answerLimiter: limiter({ windowMs: 60 * 1000, limit: 20, keyGenerator: byUser }, "Too many attempts, slow down a bit"),

    profileLimiter: limiter({ windowMs: 15 * 60 * 1000, limit: 10, keyGenerator: byUser }, "Too many profile changes, try again later"),

    // Per address and per target e-mail, so one attacker cannot flood a victim's mailbox.
    emailLimiter: limiter(
      {
        windowMs: 60 * 60 * 1000,
        limit: 5,
        keyGenerator: (req) =>
          `${ipKeyGenerator(req.ip)}|${String(req.body?.email || "")
            .toLowerCase()
            .slice(0, 100)}`,
      },
      "Too many e-mails requested, try again later"
    ),

    tokenLimiter: limiter({ windowMs: 15 * 60 * 1000, limit: 20 }, "Too many attempts, try again later"),
  };
}
