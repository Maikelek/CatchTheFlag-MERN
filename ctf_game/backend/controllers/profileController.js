import bcrypt from "bcryptjs";
import { profileSchema } from "@ctf/shared";
import { env } from "../config/env.js";
import { query } from "../db.js";
import { AppError, conflict, parse, wrap } from "../lib/errors.js";
import { appLink, sendMail } from "../lib/mailer.js";
import { issueToken } from "../lib/tokens.js";
import { BCRYPT_ROUNDS, publicUser } from "./authController.js";

export const getProfile = wrap(async (req, res) => {
  const [s] = await query("SELECT score, solved_count FROM v_user_scores WHERE user_id = ?", [req.user.id]);
  res.json({ user: publicUser(req.user), score: s.score, solvedCount: s.solved_count });
});

export const updateProfile = wrap(async (req, res) => {
  const id = req.user.id;
  const { name, email, pass, currentPass } = parse(profileSchema, req.body);
  const [current] = await query("SELECT email, password, session_version FROM users WHERE id = ?", [id]);

  const changingPassword = Boolean(pass);
  const emailChanged = email.toLowerCase() !== String(current.email).toLowerCase();

  if (changingPassword || emailChanged) {
    if (!currentPass) {
      throw new AppError(422, "CURRENT_PASSWORD_REQUIRED", "Enter your current password to change e-mail or password", {
        field: "currentPass",
      });
    }
    if (!(await bcrypt.compare(currentPass, current.password))) {
      throw new AppError(422, "CURRENT_PASSWORD_WRONG", "Current password is not correct", { field: "currentPass" });
    }
  }

  const sets = ["name = ?", "email = ?"];
  const params = [name, email];
  if (changingPassword) {
    sets.push("password = ?", "session_version = session_version + 1", "must_change_password = 0");
    params.push(await bcrypt.hash(pass, BCRYPT_ROUNDS));
  }
  if (emailChanged && env.EMAIL_VERIFICATION) sets.push("email_verified_at = NULL");

  try {
    await query(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") throw conflict("EMAIL_TAKEN", "This e-mail is already used", { field: "email" });
    throw err;
  }

  // A password change signs out every other session; this one stays valid.
  if (changingPassword) {
    req.session.user = { id, sv: current.session_version + 1 };
    sendMail(email, "password-changed", { name });
  }
  if (emailChanged) {
    sendMail(current.email, "email-changed", { name, newEmail: email });
    if (env.EMAIL_VERIFICATION) {
      const token = await issueToken(id, "verify_email");
      sendMail(email, "verify-email", { name, link: appLink("/verify-email", { token }) });
    }
  }

  res.json({ user: publicUser({ ...req.user, name, email, mustChangePassword: changingPassword ? false : req.user.mustChangePassword }) });
});
