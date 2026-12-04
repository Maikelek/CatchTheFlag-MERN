import bcrypt from "bcryptjs";
import { forgotPasswordSchema, loginSchema, registerSchema, resetPasswordSchema, tokenSchema } from "@ctf/shared";
import { env } from "../config/env.js";
import { query, withTransaction } from "../db.js";
import { AppError, badRequest, conflict, parse, wrap } from "../lib/errors.js";
import { appLink, sendMail } from "../lib/mailer.js";
import { consumeToken, issueToken } from "../lib/tokens.js";
import { currentUser, startSession } from "../middleware/auth.js";

export const BCRYPT_ROUNDS = 12;
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", BCRYPT_ROUNDS);

export const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  mustChangePassword: Boolean(u.must_change_password ?? u.mustChangePassword),
});

async function sendVerification(user) {
  const token = await issueToken(user.id, "verify_email");
  sendMail(user.email, "verify-email", { name: user.name, link: appLink("/verify-email", { token }) });
}

export const login = wrap(async (req, res) => {
  const { email, password } = parse(loginSchema, req.body);
  const [found] = await query(
    "SELECT id, name, email, role, password, session_version, email_verified_at, must_change_password FROM users WHERE email = ? LIMIT 1",
    [email]
  );
  const ok = await bcrypt.compare(password, found ? found.password : DUMMY_HASH);
  if (!found || !ok) throw new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password");
  if (env.EMAIL_VERIFICATION && !found.email_verified_at) {
    throw new AppError(403, "EMAIL_NOT_VERIFIED", "Confirm your e-mail address first");
  }

  if (bcrypt.getRounds(found.password) < BCRYPT_ROUNDS) {
    const upgraded = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await query("UPDATE users SET password = ? WHERE id = ?", [upgraded, found.id]);
  }

  await startSession(req, found);
  await query("UPDATE users SET last_login_at = NOW() WHERE id = ?", [found.id]);
  res.locals.loginOk = true;
  res.json({ user: publicUser(found) });
});

export const me = wrap(async (req, res) => {
  const user = await currentUser(req);
  res.json({ user: user ? publicUser(user) : null });
});

export const logout = (req, res, next) => {
  if (!req.session) return res.status(204).end();
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie("ctf.sid");
    res.status(204).end();
  });
};

export const register = wrap(async (req, res) => {
  const { name, email, password } = parse(registerSchema, req.body);
  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  let id;
  try {
    const result = await query(
      `INSERT INTO users (name, email, password, role, email_verified_at)
       VALUES (?, ?, ?, 'player', ${env.EMAIL_VERIFICATION ? "NULL" : "NOW()"})`,
      [name, email, hash]
    );
    id = result.insertId;
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") throw conflict("EMAIL_TAKEN", "This e-mail is already used", { field: "email" });
    throw err;
  }

  const user = { id, name, email, role: "player", session_version: 0, must_change_password: 0 };
  if (env.EMAIL_VERIFICATION) {
    await sendVerification(user);
    return res.status(201).json({ verificationRequired: true });
  }

  sendMail(email, "welcome", { name });
  await startSession(req, user);
  res.status(201).json({ verificationRequired: false, user: publicUser(user) });
});

export const verifyEmail = wrap(async (req, res) => {
  const { token } = parse(tokenSchema, req.body);
  const userId = await consumeToken(token, "verify_email");
  if (!userId) throw badRequest("INVALID_TOKEN", "The link is invalid or has expired");
  await query("UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?", [userId]);
  res.json({ verified: true });
});

/** Always answers 202 so the endpoint cannot be used to find out which e-mails are registered. */
export const resendVerification = wrap(async (req, res) => {
  const { email } = parse(forgotPasswordSchema, req.body);
  const [user] = await query("SELECT id, name, email, email_verified_at FROM users WHERE email = ?", [email]);
  if (user && !user.email_verified_at) await sendVerification(user);
  res.status(202).json({ accepted: true });
});

export const forgotPassword = wrap(async (req, res) => {
  const { email } = parse(forgotPasswordSchema, req.body);
  const [user] = await query("SELECT id, name, email FROM users WHERE email = ?", [email]);
  if (user) {
    const token = await issueToken(user.id, "reset_password");
    sendMail(user.email, "password-reset", { name: user.name, link: appLink("/reset-password", { token }) });
  }
  res.status(202).json({ accepted: true });
});

export const resetPassword = wrap(async (req, res) => {
  const { token, password } = parse(resetPasswordSchema, req.body);
  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await withTransaction(async (tx) => {
    const userId = await consumeToken(token, "reset_password", tx);
    if (!userId) throw badRequest("INVALID_TOKEN", "The link is invalid or has expired");
    // Opening the link proves the mailbox belongs to the user, so the e-mail counts as verified.
    await tx.query(
      `UPDATE users SET password = ?, session_version = session_version + 1, must_change_password = 0,
         email_verified_at = COALESCE(email_verified_at, NOW()) WHERE id = ?`,
      [hash, userId]
    );
    const [row] = await tx.query("SELECT name, email FROM users WHERE id = ?", [userId]);
    return row;
  });
  sendMail(user.email, "password-changed", { name: user.name });
  res.json({ reset: true });
});
