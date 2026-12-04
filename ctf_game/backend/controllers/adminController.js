import bcrypt from "bcryptjs";
import {
  adminUserCreateSchema,
  adminUserUpdateSchema,
  idParamSchema,
  levelOrderSchema,
  levelSchema,
  paginationSchema,
  publishSchema,
} from "@ctf/shared";
import { z } from "zod";
import { query, withTransaction } from "../db.js";
import { audit } from "../lib/audit.js";
import { badRequest, conflict, notFound, parse, wrap } from "../lib/errors.js";
import { sendMail } from "../lib/mailer.js";
import { removeStored } from "../lib/uploads.js";
import { BCRYPT_ROUNDS } from "./authController.js";

/* ---------------- levels ---------------- */

const LEVEL_COLUMNS = [
  "title",
  "description",
  "hint",
  "flag",
  "points",
  "link",
  "picture",
  "category",
  "difficulty",
  "hint_penalty",
  "is_published",
  "flag_case_sensitive",
];
const levelValues = (level) => LEVEL_COLUMNS.map((c) => (typeof level[c] === "boolean" ? (level[c] ? 1 : 0) : level[c]));

const asLevel = (row) => ({ ...row, is_published: Boolean(row.is_published), flag_case_sensitive: Boolean(row.flag_case_sensitive) });

const titleTaken = (err) => {
  if (err.code === "ER_DUP_ENTRY") return conflict("TITLE_TAKEN", "A level with this title already exists", { field: "title" });
  return err;
};

export const listLevels = wrap(async (req, res) => {
  const rows = await query(
    `SELECT l.id, l.title, l.points, l.category, l.difficulty, l.sort_order, l.is_published, l.created_at, l.updated_at,
            (SELECT COUNT(*) FROM user_levels ul WHERE ul.levelID = l.id) AS solves
     FROM levels l ORDER BY l.sort_order, l.id`
  );
  res.json({ items: rows.map(asLevel) });
});

export const getLevel = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const [row] = await query(`SELECT id, ${LEVEL_COLUMNS.join(", ")}, sort_order, created_at, updated_at FROM levels WHERE id = ?`, [id]);
  if (!row) throw notFound("Level");
  const files = await query(
    "SELECT id, original_name AS name, mime_type, size_bytes AS size, created_at FROM level_files WHERE level_id = ? ORDER BY id",
    [id]
  );
  res.json({ ...asLevel(row), files });
});

export const createLevel = wrap(async (req, res) => {
  const level = parse(levelSchema, req.body);
  const [{ next }] = await query("SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM levels");
  const columns = [...LEVEL_COLUMNS, "sort_order"];
  try {
    const result = await query(`INSERT INTO levels (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`, [
      ...levelValues(level),
      next,
    ]);
    await audit(req, "level.create", "level", result.insertId, { title: level.title });
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    throw titleTaken(err);
  }
});

export const updateLevel = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const level = parse(levelSchema, req.body);
  let result;
  try {
    result = await query(`UPDATE levels SET ${LEVEL_COLUMNS.map((c) => `${c} = ?`).join(", ")} WHERE id = ?`, [...levelValues(level), id]);
  } catch (err) {
    throw titleTaken(err);
  }
  if (result.affectedRows === 0) throw notFound("Level");
  await audit(req, "level.update", "level", id, { title: level.title, points: level.points, published: level.is_published });
  res.json({ id });
});

export const deleteLevel = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  // Solves disappear through ON DELETE CASCADE, so the leaderboard updates immediately.
  const [level] = await query("SELECT title FROM levels WHERE id = ?", [id]);
  if (!level) throw notFound("Level");
  const files = await query("SELECT stored_name FROM level_files WHERE level_id = ?", [id]);
  await query("DELETE FROM levels WHERE id = ?", [id]);
  await Promise.all(files.map((f) => removeStored(f.stored_name)));
  await audit(req, "level.delete", "level", id, { title: level.title });
  res.status(204).end();
});

/* ---------------- users ---------------- */

const USERS_SELECT = `SELECT u.id, u.name, u.email, u.role, u.bonus_points, s.score, s.solved_count,
    u.created_at, u.last_login_at, u.email_verified_at
  FROM users u JOIN v_user_scores s ON s.user_id = u.id`;

const emailTaken = (err) => {
  if (err.code === "ER_DUP_ENTRY") return conflict("EMAIL_TAKEN", "This e-mail is already used", { field: "email" });
  return err;
};

export const listUsers = wrap(async (req, res) => {
  res.json({ items: await query(`${USERS_SELECT} ORDER BY u.id`) });
});

export const getUser = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const [row] = await query(`${USERS_SELECT} WHERE u.id = ?`, [id]);
  if (!row) throw notFound("User");
  res.json(row);
});

export const createUser = wrap(async (req, res) => {
  const user = parse(adminUserCreateSchema, req.body);
  const hash = await bcrypt.hash(user.password, BCRYPT_ROUNDS);
  let result;
  try {
    // The admin chose the password, so the user is asked to replace it after the first login.
    result = await query(
      `INSERT INTO users (name, email, password, bonus_points, role, email_verified_at, must_change_password)
       VALUES (?, ?, ?, ?, ?, NOW(), 1)`,
      [user.name, user.email, hash, user.bonus_points, user.role]
    );
  } catch (err) {
    throw emailTaken(err);
  }
  sendMail(user.email, "account-created", { name: user.name });
  await audit(req, "user.create", "user", result.insertId, { email: user.email, role: user.role });
  res.status(201).json({ id: result.insertId });
});

export const updateUser = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const user = parse(adminUserUpdateSchema, req.body);
  if (id === req.user.id && user.role !== "admin") {
    throw badRequest("CANNOT_DEMOTE_SELF", "You cannot remove your own admin role", { field: "role" });
  }

  const [before] = await query("SELECT email, role FROM users WHERE id = ?", [id]);
  if (!before) throw notFound("User");

  const sets = ["name = ?", "email = ?", "bonus_points = ?", "role = ?"];
  const params = [user.name, user.email, user.bonus_points, user.role];
  if (user.password) {
    sets.push("password = ?", "session_version = session_version + 1", "must_change_password = 1");
    params.push(await bcrypt.hash(user.password, BCRYPT_ROUNDS));
  }
  try {
    await query(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`, [...params, id]);
  } catch (err) {
    throw emailTaken(err);
  }

  // Only tell the user about changes that matter to them.
  const changes = [];
  if (before.email.toLowerCase() !== user.email.toLowerCase()) changes.push(`your e-mail is now ${user.email}`);
  if (user.password) changes.push("your password was reset (you will be asked to change it after signing in)");
  if (before.role !== user.role) changes.push(`your role is now ${user.role}`);
  await audit(req, "user.update", "user", id, {
    email: user.email,
    role: user.role,
    bonus_points: user.bonus_points,
    passwordReset: Boolean(user.password),
  });
  if (changes.length) {
    const recipients = new Set([before.email, user.email]);
    for (const to of recipients) sendMail(to, "account-updated", { name: user.name, changes: changes.join("; ") });
  }

  res.json({ id });
});

export const deleteUser = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  if (id === req.user.id) throw badRequest("CANNOT_DELETE_SELF", "You cannot delete your own account");
  const [row] = await query("SELECT name, email FROM users WHERE id = ?", [id]);
  if (!row) throw notFound("User");
  await query("DELETE FROM users WHERE id = ?", [id]);
  sendMail(row.email, "account-removed", { name: row.name });
  await audit(req, "user.delete", "user", id, { email: row.email });
  res.status(204).end();
});

/* ---------------- level ordering, publishing, files ---------------- */

export const reorderLevels = wrap(async (req, res) => {
  const { ids } = parse(levelOrderSchema, req.body);
  await withTransaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      await tx.query("UPDATE levels SET sort_order = ? WHERE id = ?", [index + 1, id]);
    }
  });
  await audit(req, "level.reorder", "level", null, { ids });
  res.json({ ids });
});

export const setPublished = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const { is_published } = parse(publishSchema, req.body);
  const result = await query("UPDATE levels SET is_published = ? WHERE id = ?", [is_published ? 1 : 0, id]);
  if (result.affectedRows === 0) throw notFound("Level");
  await audit(req, is_published ? "level.publish" : "level.unpublish", "level", id);
  res.json({ id, is_published });
});

export const uploadLevelFile = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  if (!req.file) throw badRequest("VALIDATION_ERROR", "No file uploaded", { field: "file" });
  const [level] = await query("SELECT id FROM levels WHERE id = ?", [id]);
  if (!level) {
    await removeStored(req.file.filename);
    throw notFound("Level");
  }
  const name = Buffer.from(req.file.originalname, "latin1").toString("utf8").slice(0, 255);
  const result = await query(
    "INSERT INTO level_files (level_id, original_name, stored_name, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?)",
    [id, name, req.file.filename, String(req.file.mimetype).slice(0, 100), req.file.size]
  );
  await audit(req, "level.file.upload", "level", id, { file: name, size: req.file.size });
  res.status(201).json({ id: result.insertId, name, size: req.file.size });
});

export const deleteLevelFile = wrap(async (req, res) => {
  const { id, fileId } = parse(
    z.object({ id: z.coerce.number().int().positive(), fileId: z.coerce.number().int().positive() }),
    req.params
  );
  const [file] = await query("SELECT original_name, stored_name FROM level_files WHERE id = ? AND level_id = ?", [fileId, id]);
  if (!file) throw notFound("File");
  await query("DELETE FROM level_files WHERE id = ?", [fileId]);
  await removeStored(file.stored_name);
  await audit(req, "level.file.delete", "level", id, { file: file.original_name });
  res.status(204).end();
});

/* ---------------- dashboard, export, audit ---------------- */

export const stats = wrap(async (req, res) => {
  const [totals] = await query(
    `SELECT
       (SELECT COUNT(*) FROM users) AS users,
       (SELECT COUNT(*) FROM users WHERE role = 'player') AS players,
       (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
       (SELECT COUNT(*) FROM levels) AS levels,
       (SELECT COUNT(*) FROM levels WHERE is_published = 1) AS published_levels,
       (SELECT COALESCE(SUM(points), 0) FROM levels WHERE is_published = 1) AS max_points,
       (SELECT COUNT(*) FROM user_levels) AS solves,
       (SELECT COUNT(*) FROM attempts) AS attempts,
       (SELECT COUNT(*) FROM attempts WHERE correct = 1) AS correct_attempts`
  );
  const levels = await query(
    `SELECT l.id, l.title, l.category, l.difficulty, l.points, l.is_published,
            (SELECT COUNT(*) FROM user_levels ul WHERE ul.levelID = l.id) AS solves,
            (SELECT COUNT(*) FROM attempts a WHERE a.level_id = l.id) AS attempts,
            (SELECT COUNT(*) FROM attempts a WHERE a.level_id = l.id AND a.correct = 1) AS correct_attempts
     FROM levels l ORDER BY l.sort_order, l.id`
  );
  const latestPlayers = await query(
    `SELECT u.id, u.name, u.created_at, u.last_login_at, s.score
     FROM users u JOIN v_user_scores s ON s.user_id = u.id
     WHERE u.role = 'player' ORDER BY u.created_at DESC, u.id DESC LIMIT 10`
  );
  const latestSolves = await query(
    `SELECT ul.solved_at, u.id AS user_id, u.name, l.id AS level_id, l.title
     FROM user_levels ul JOIN users u ON u.id = ul.userID JOIN levels l ON l.id = ul.levelID
     ORDER BY ul.solved_at DESC LIMIT 10`
  );
  const [best] = await query(
    `SELECT u.id, u.name, s.score FROM users u JOIN v_user_scores s ON s.user_id = u.id
     WHERE u.role = 'player' AND s.score > 0 ORDER BY s.score DESC, s.last_solved_at LIMIT 1`
  );
  res.json({ totals, levels: levels.map(asLevel), latestPlayers, latestSolves, bestPlayer: best ?? null });
});

const csvCell = (v) => {
  let s = v === null || v === undefined ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; // no formula injection when opened in a spreadsheet
  return /[",\n\r;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const exportResults = wrap(async (req, res) => {
  const rows = await query(
    `SELECT u.id, u.name, u.email, u.role, s.score, s.solved_points, s.bonus_points, s.solved_count, s.last_solved_at, u.created_at
     FROM users u JOIN v_user_scores s ON s.user_id = u.id
     ORDER BY (u.role = 'player') DESC, s.score DESC, s.last_solved_at IS NULL, s.last_solved_at, u.id`
  );
  const header = ["id", "name", "email", "role", "score", "solved_points", "bonus_points", "solved_count", "last_solved_at", "created_at"];
  const csv = [header.join(","), ...rows.map((r) => header.map((h) => csvCell(r[h])).join(","))].join("\r\n");
  await audit(req, "results.export", "user", null, { rows: rows.length });
  res.set("Content-Type", "text/csv; charset=utf-8");
  res.set("Content-Disposition", `attachment; filename="ctf-results-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send("\uFEFF" + csv + "\r\n");
});

export const auditLog = wrap(async (req, res) => {
  const { page, pageSize } = parse(paginationSchema, req.query);
  const offset = (page - 1) * pageSize;
  const [{ total }] = await query("SELECT COUNT(*) AS total FROM audit_log");
  const rows = await query(
    `SELECT id, admin_id, admin_name, action, entity_type, entity_id, details, created_at
     FROM audit_log ORDER BY id DESC LIMIT ${pageSize} OFFSET ${offset}`
  );
  res.json({
    items: rows.map((r) => ({ ...r, details: r.details ? JSON.parse(r.details) : null })),
    page,
    pageSize,
    total: Number(total),
  });
});
