// Phase 1: score is computed from solves, foreign keys, richer level/user columns.
// Safe to re-run; does not lose data (old users.points total is preserved as bonus_points).
const NAME_MAX = 25;

export async function up(db, h) {
  /* ---------- users ---------- */
  if (!(await h.columnExists("users", "bonus_points"))) {
    await db.query("ALTER TABLE users ADD COLUMN bonus_points int(11) NOT NULL DEFAULT 0");
  }
  if (await h.columnExists("users", "points")) {
    // Keep every player's current total: bonus = stored total - points from solved levels.
    await db.query(`
      UPDATE users u
      SET u.bonus_points = COALESCE(u.points, 0) - COALESCE((
        SELECT SUM(l.points) FROM user_levels ul JOIN levels l ON l.id = ul.levelID WHERE ul.userID = u.id
      ), 0)`);
    await db.query("ALTER TABLE users DROP COLUMN points");
  }

  await db.query("UPDATE users SET role = 'player' WHERE role IS NULL OR role NOT IN ('player', 'admin')");
  await db.query("ALTER TABLE users MODIFY role ENUM('player','admin') NOT NULL DEFAULT 'player'");

  if (!(await h.columnExists("users", "created_at"))) {
    await db.query("ALTER TABLE users ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP");
  }
  if (!(await h.columnExists("users", "last_login_at"))) {
    await db.query("ALTER TABLE users ADD COLUMN last_login_at DATETIME NULL DEFAULT NULL");
  }

  const [{ maxLen }] = await db.query("SELECT COALESCE(MAX(CHAR_LENGTH(name)), 0) AS maxLen FROM users");
  if (Number(maxLen) <= NAME_MAX) {
    await db.query(`ALTER TABLE users MODIFY name varchar(${NAME_MAX}) NOT NULL`);
  } else {
    h.log.warn(`users.name kept at varchar(100): some names are longer than ${NAME_MAX} characters`);
  }

  /* ---------- levels ---------- */
  if (await h.columnExists("levels", "pass")) {
    await db.query("UPDATE levels SET pass = '' WHERE pass IS NULL");
    await db.query("ALTER TABLE levels CHANGE pass flag varchar(100) NOT NULL DEFAULT ''");
  }

  const levelColumns = [
    ["description", "TEXT NULL DEFAULT NULL"],
    ["category", "ENUM('web','social','crypto','forensics','malware') NOT NULL DEFAULT 'web'"],
    ["difficulty", "ENUM('easy','medium','hard') NOT NULL DEFAULT 'easy'"],
    ["sort_order", "int(11) NOT NULL DEFAULT 0"],
    ["is_published", "TINYINT(1) NOT NULL DEFAULT 1"],
    ["flag_case_sensitive", "TINYINT(1) NOT NULL DEFAULT 1"],
    ["created_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP"],
    ["updated_at", "DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP"],
  ];
  for (const [name, definition] of levelColumns) {
    if (!(await h.columnExists("levels", name))) {
      await db.query(`ALTER TABLE levels ADD COLUMN ${name} ${definition}`);
      if (name === "sort_order") await db.query("UPDATE levels SET sort_order = id");
    }
  }

  if (!(await h.indexExists("levels", "uniq_levels_title"))) {
    const dupes = await db.query("SELECT title FROM levels GROUP BY title HAVING COUNT(*) > 1");
    if (dupes.length === 0) await db.query("ALTER TABLE levels ADD UNIQUE KEY uniq_levels_title (title)");
    else h.log.warn("levels.title is not unique yet (duplicate titles exist) – unique key skipped");
  }

  /* ---------- user_levels ---------- */
  if (!(await h.columnExists("user_levels", "solved_at"))) {
    await db.query("ALTER TABLE user_levels ADD COLUMN solved_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP");
  }

  // Orphans would block the foreign keys (e.g. solves of levels deleted long ago).
  await db.query("DELETE ul FROM user_levels ul LEFT JOIN users u ON u.id = ul.userID WHERE u.id IS NULL");
  await db.query("DELETE ul FROM user_levels ul LEFT JOIN levels l ON l.id = ul.levelID WHERE l.id IS NULL");

  if (!(await h.foreignKeyExists("user_levels", "fk_user_levels_user"))) {
    await db.query(`ALTER TABLE user_levels ADD CONSTRAINT fk_user_levels_user
      FOREIGN KEY (userID) REFERENCES users (id) ON DELETE CASCADE`);
  }
  if (!(await h.foreignKeyExists("user_levels", "fk_user_levels_level"))) {
    await db.query(`ALTER TABLE user_levels ADD CONSTRAINT fk_user_levels_level
      FOREIGN KEY (levelID) REFERENCES levels (id) ON DELETE CASCADE`);
  }
  if (!(await h.indexExists("user_levels", "idx_user_levels_solved_at"))) {
    await db.query("ALTER TABLE user_levels ADD INDEX idx_user_levels_solved_at (solved_at)");
  }

  /* ---------- score view ---------- */
  await db.query(`
    CREATE OR REPLACE VIEW v_user_scores AS
    SELECT
      u.id AS user_id,
      COALESCE(SUM(l.points), 0) AS solved_points,
      u.bonus_points AS bonus_points,
      COALESCE(SUM(l.points), 0) + u.bonus_points AS score,
      COUNT(l.id) AS solved_count,
      MAX(ul.solved_at) AS last_solved_at
    FROM users u
    LEFT JOIN user_levels ul ON ul.userID = u.id
    LEFT JOIN levels l ON l.id = ul.levelID
    GROUP BY u.id, u.bonus_points`);
}
