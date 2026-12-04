import { idParamSchema, paginationSchema } from "@ctf/shared";
import { query } from "../db.js";
import { notFound, parse, wrap } from "../lib/errors.js";

// Ranked by score; ties go to whoever got there first (earlier last solve), then the older account.
const RANKED = `FROM users u JOIN v_user_scores s ON s.user_id = u.id WHERE u.role = 'player' AND s.score > 0`;
const ORDER = "s.score DESC, s.last_solved_at IS NULL, s.last_solved_at ASC, u.id ASC";

// First solver of each level among players.
const FIRST_BLOODS = `
  SELECT ul.levelID AS level_id, ul.userID AS user_id FROM user_levels ul
  JOIN users pu ON pu.id = ul.userID AND pu.role = 'player'
  WHERE NOT EXISTS (
    SELECT 1 FROM user_levels e JOIN users eu ON eu.id = e.userID AND eu.role = 'player'
    WHERE e.levelID = ul.levelID AND (e.solved_at < ul.solved_at OR (e.solved_at = ul.solved_at AND e.userID < ul.userID))
  )`;

export const leaderboard = wrap(async (req, res) => {
  const { page, pageSize } = parse(paginationSchema, req.query);
  const offset = (page - 1) * pageSize;
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${RANKED}`);
  // LIMIT/OFFSET are validated integers; inlined because prepared LIMIT parameters are unreliable across servers.
  const rows = await query(
    `SELECT u.id, u.name, s.score, s.solved_count, s.last_solved_at,
            (SELECT COUNT(*) FROM (${FIRST_BLOODS}) fb WHERE fb.user_id = u.id) AS first_bloods
     ${RANKED} ORDER BY ${ORDER} LIMIT ${pageSize} OFFSET ${offset}`
  );
  res.json({ items: rows.map((r, i) => ({ rank: offset + i + 1, ...r })), page, pageSize, total: Number(total) });
});

export const player = wrap(async (req, res) => {
  const { id } = parse(idParamSchema, req.params);
  const [user] = await query(
    `SELECT u.id, u.name, u.role, u.created_at, s.score, s.solved_count, s.last_solved_at
     FROM users u JOIN v_user_scores s ON s.user_id = u.id WHERE u.id = ?`,
    [id]
  );
  if (!user) throw notFound("Player");

  const [ranked] = await query(`SELECT t.rnk FROM (SELECT u.id, ROW_NUMBER() OVER (ORDER BY ${ORDER}) AS rnk ${RANKED}) t WHERE t.id = ?`, [
    id,
  ]);
  const rank = ranked ? Number(ranked.rnk) : null;

  const solves = await query(
    `SELECT l.id, l.title, l.category, l.difficulty, v.points, v.solved_at,
            EXISTS (SELECT 1 FROM (${FIRST_BLOODS}) fb WHERE fb.level_id = l.id AND fb.user_id = v.user_id) AS first_blood
     FROM v_solves v JOIN levels l ON l.id = v.level_id
     WHERE v.user_id = ? ORDER BY v.solved_at, l.id`,
    [id]
  );

  let running = 0;
  const history = solves.map((s) => ({ at: s.solved_at, score: (running += Number(s.points)) }));

  res.json({
    id: user.id,
    name: user.name,
    isAdmin: user.role === "admin",
    joinedAt: user.created_at,
    score: user.score,
    solvedCount: user.solved_count,
    rank,
    solves: solves.map((s) => ({ ...s, first_blood: Boolean(Number(s.first_blood)) })),
    history,
  });
});
