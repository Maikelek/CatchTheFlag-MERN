import { query } from "../db.js";
import { forbidden, unauthenticated, wrap } from "../lib/errors.js";

/** Loads the current user from the session (or null). Rejects sessions made stale by a password change. */
export async function currentUser(req) {
  const s = req.session?.user;
  if (!s?.id) return null;
  const rows = await query("SELECT id, name, email, role, session_version, must_change_password FROM users WHERE id = ?", [s.id]);
  const row = rows[0];
  if (!row || row.session_version !== (s.sv ?? 0)) {
    await new Promise((resolve) => req.session.destroy(() => resolve()));
    return null;
  }
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    mustChangePassword: Boolean(row.must_change_password),
  };
}

export const isAuthenticated = wrap(async (req, res, next) => {
  const user = await currentUser(req);
  if (!user) throw unauthenticated();
  req.user = user;
  next();
});

export const isAdmin = wrap(async (req, res, next) => {
  const user = await currentUser(req);
  if (!user) throw unauthenticated();
  if (user.role !== "admin") throw forbidden();
  req.user = user;
  next();
});

/** Starts a fresh session for `user` (prevents session fixation). */
export const startSession = (req, user) =>
  new Promise((resolve, reject) =>
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.user = { id: user.id, sv: user.session_version ?? 0 };
      req.session.save((e) => (e ? reject(e) : resolve()));
    })
  );
