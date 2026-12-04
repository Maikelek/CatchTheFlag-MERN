import { answerSchema, idParamSchema } from "@ctf/shared";
import { z } from "zod";
import { query } from "../db.js";
import { conflict, notFound, parse, wrap } from "../lib/errors.js";
import { flagMatches } from "../lib/flags.js";
import { safeName, storedPath } from "../lib/uploads.js";

const toBool = (v) => Boolean(Number(v));

// Admins may open unpublished levels too ("preview as player"), but cannot score on them.
const visible = (req) => (req.user.role === "admin" ? "1 = 1" : "l.is_published = 1");

export const listLevels = wrap(async (req, res) => {
  const rows = await query(
    `SELECT l.id, l.title, l.points, l.category, l.difficulty, ul.solved_at,
            (SELECT COUNT(*) FROM user_levels x WHERE x.levelID = l.id) AS solves
     FROM levels l
     LEFT JOIN user_levels ul ON ul.levelID = l.id AND ul.userID = ?
     WHERE l.is_published = 1
     ORDER BY l.sort_order, l.id`,
    [req.user.id]
  );
  res.json({ items: rows.map((r) => ({ ...r, solved: r.solved_at !== null })) });
});

async function loadLevel(req, id) {
  const [level] = await query(
    `SELECT l.id, l.title, l.description, l.hint, l.hint_penalty, l.picture, l.points, l.link, l.category,
            l.difficulty, l.is_published, ul.solved_at, hu.unlocked_at AS hint_unlocked_at
     FROM levels l
     LEFT JOIN user_levels ul ON ul.levelID = l.id AND ul.userID = ?
     LEFT JOIN hint_unlocks hu ON hu.level_id = l.id AND hu.user_id = ?
     WHERE l.id = ? AND ${visible(req)}`,
    [req.user.id, req.user.id, id]
  );
  if (!level) throw notFound("Level");
  return level;
}

export const getLevel = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const level = await loadLevel(req, id);
  const files = await query("SELECT id, original_name AS name, size_bytes AS size FROM level_files WHERE level_id = ? ORDER BY id", [id]);
  const [first] = await query(
    `SELECT u.name FROM user_levels ul JOIN users u ON u.id = ul.userID
     WHERE ul.levelID = ? AND u.role = 'player' ORDER BY ul.solved_at, ul.userID LIMIT 1`,
    [id]
  );
  const solved = level.solved_at !== null;
  const hintVisible = Boolean(level.hint) && (solved || level.hint_unlocked_at !== null);
  res.json({
    id: level.id,
    title: level.title,
    description: level.description,
    picture: level.picture,
    link: level.link,
    points: level.points,
    category: level.category,
    difficulty: level.difficulty,
    isPublished: toBool(level.is_published),
    solved,
    solvedAt: level.solved_at,
    hasHint: Boolean(level.hint),
    hintPenalty: level.hint_penalty,
    hint: hintVisible ? level.hint : null,
    firstBlood: first?.name ?? null,
    files,
  });
});

/** Reveals the hint. Opening it before solving costs `hint_penalty` points on that level. */
export const unlockHint = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const level = await loadLevel(req, id);
  if (!level.hint) throw notFound("Hint");
  if (level.solved_at === null) {
    await query("INSERT IGNORE INTO hint_unlocks (user_id, level_id) VALUES (?, ?)", [req.user.id, id]);
  }
  res.json({ hint: level.hint, penalty: level.solved_at === null ? level.hint_penalty : 0 });
});

export const downloadFile = wrap(async (req, res) => {
  const { id, fileId } = parse(
    z.object({ id: z.coerce.number().int().positive(), fileId: z.coerce.number().int().positive() }),
    req.params
  );
  await loadLevel(req, id);
  const [file] = await query("SELECT original_name, stored_name, mime_type FROM level_files WHERE id = ? AND level_id = ?", [fileId, id]);
  if (!file) throw notFound("File");
  // Always a download, never rendered inline (files may be malware samples).
  res.set("Content-Type", "application/octet-stream");
  res.set("X-Content-Type-Options", "nosniff");
  res.download(storedPath(file.stored_name), safeName(file.original_name), (err) => {
    if (err && !res.headersSent) res.status(404).json({ error: { code: "NOT_FOUND", message: "File not found" } });
  });
});

async function nextUnsolvedLevel(userId, afterLevelId) {
  const rows = await query(
    `SELECT l.id FROM levels l
     LEFT JOIN user_levels ul ON ul.levelID = l.id AND ul.userID = ?
     WHERE l.is_published = 1 AND ul.levelID IS NULL AND l.id <> ?
     ORDER BY (l.sort_order < COALESCE((SELECT sort_order FROM levels WHERE id = ?), 0)), l.sort_order, l.id
     LIMIT 1`,
    [userId, afterLevelId, afterLevelId]
  );
  return rows[0]?.id ?? null;
}

export const submitAnswer = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const { answer } = parse(answerSchema, req.body);
  const userId = req.user.id;

  const [level] = await query("SELECT id, flag, flag_case_sensitive FROM levels WHERE id = ? AND is_published = 1", [id]);
  if (!level) throw notFound("Level");

  const correct = flagMatches(answer, level.flag, toBool(level.flag_case_sensitive));
  await query("INSERT INTO attempts (user_id, level_id, correct) VALUES (?, ?, ?)", [userId, id, correct ? 1 : 0]);
  if (!correct) return res.json({ correct: false });

  // The (userID, levelID) primary key makes this atomic, even across several backend instances.
  const inserted = await query("INSERT IGNORE INTO user_levels (userID, levelID) VALUES (?, ?)", [userId, id]);
  if (inserted.affectedRows !== 1) throw conflict("ALREADY_SOLVED", "You have already solved this level");

  const [{ points }] = await query("SELECT points FROM v_solves WHERE user_id = ? AND level_id = ?", [userId, id]);
  const [{ score }] = await query("SELECT score FROM v_user_scores WHERE user_id = ?", [userId]);
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM user_levels WHERE levelID = ?", [id]);
  res.json({ correct: true, points, score, firstBlood: Number(n) === 1, nextLevelId: await nextUnsolvedLevel(userId, id) });
});
