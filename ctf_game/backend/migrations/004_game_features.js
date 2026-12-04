// Phase 3: hint unlocks with optional penalty, downloadable level files, admin audit log.
export async function up(db, h) {
  if (!(await h.columnExists("levels", "hint_penalty"))) {
    await db.query("ALTER TABLE levels ADD COLUMN hint_penalty int(11) NOT NULL DEFAULT 0");
  }
  // Longer hints than the original varchar(255).
  await db.query("ALTER TABLE levels MODIFY hint TEXT NULL DEFAULT NULL");

  await db.query(`CREATE TABLE IF NOT EXISTS hint_unlocks (
    user_id int(11) NOT NULL,
    level_id int(11) NOT NULL,
    unlocked_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, level_id),
    CONSTRAINT fk_hint_unlocks_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_hint_unlocks_level FOREIGN KEY (level_id) REFERENCES levels (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await db.query(`CREATE TABLE IF NOT EXISTS level_files (
    id int(11) NOT NULL AUTO_INCREMENT,
    level_id int(11) NOT NULL,
    original_name varchar(255) NOT NULL,
    stored_name char(36) NOT NULL,
    mime_type varchar(100) NOT NULL,
    size_bytes bigint(20) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_level_files_stored (stored_name),
    KEY idx_level_files_level (level_id),
    CONSTRAINT fk_level_files_level FOREIGN KEY (level_id) REFERENCES levels (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await db.query(`CREATE TABLE IF NOT EXISTS audit_log (
    id bigint(20) NOT NULL AUTO_INCREMENT,
    admin_id int(11) NULL,
    admin_name varchar(100) NOT NULL,
    action varchar(50) NOT NULL,
    entity_type varchar(20) NOT NULL,
    entity_id int(11) NULL,
    details TEXT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_audit_created (created_at),
    CONSTRAINT fk_audit_admin FOREIGN KEY (admin_id) REFERENCES users (id) ON DELETE SET NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Points of a solve are reduced by the hint penalty when the hint was opened before solving.
  await db.query(`
    CREATE OR REPLACE VIEW v_solves AS
    SELECT ul.userID AS user_id, ul.levelID AS level_id, ul.solved_at,
           GREATEST(l.points - IF(hu.user_id IS NOT NULL AND hu.unlocked_at <= ul.solved_at, l.hint_penalty, 0), 0) AS points
    FROM user_levels ul
    JOIN levels l ON l.id = ul.levelID
    LEFT JOIN hint_unlocks hu ON hu.user_id = ul.userID AND hu.level_id = ul.levelID`);

  await db.query(`
    CREATE OR REPLACE VIEW v_user_scores AS
    SELECT
      u.id AS user_id,
      COALESCE(SUM(s.points), 0) AS solved_points,
      u.bonus_points AS bonus_points,
      COALESCE(SUM(s.points), 0) + u.bonus_points AS score,
      COUNT(s.level_id) AS solved_count,
      MAX(s.solved_at) AS last_solved_at
    FROM users u
    LEFT JOIN v_solves s ON s.user_id = u.id
    GROUP BY u.id, u.bonus_points`);
}
