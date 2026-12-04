// Phase 2: persistent sessions, session invalidation, e-mail verification / password reset tokens,
// logging of flag attempts.
export async function up(db, h) {
  // Same layout express-mysql-session would create itself.
  await db.query(`CREATE TABLE IF NOT EXISTS sessions (
    session_id varchar(128) COLLATE utf8mb4_bin NOT NULL,
    expires int(11) unsigned NOT NULL,
    data mediumtext COLLATE utf8mb4_bin,
    PRIMARY KEY (session_id),
    KEY idx_sessions_expires (expires)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  // Bumped on every password change; sessions carrying an older value are rejected.
  if (!(await h.columnExists("users", "session_version"))) {
    await db.query("ALTER TABLE users ADD COLUMN session_version int(11) NOT NULL DEFAULT 0");
  }
  // Set for accounts with a generated/default password; the UI forces a change after login.
  if (!(await h.columnExists("users", "must_change_password"))) {
    await db.query("ALTER TABLE users ADD COLUMN must_change_password TINYINT(1) NOT NULL DEFAULT 0");
  }
  if (!(await h.columnExists("users", "email_verified_at"))) {
    await db.query("ALTER TABLE users ADD COLUMN email_verified_at DATETIME NULL DEFAULT NULL");
    // Accounts that existed before verification was introduced are trusted.
    await db.query("UPDATE users SET email_verified_at = created_at");
  }

  await db.query(`CREATE TABLE IF NOT EXISTS user_tokens (
    id int(11) NOT NULL AUTO_INCREMENT,
    user_id int(11) NOT NULL,
    type ENUM('verify_email','reset_password') NOT NULL,
    token_hash char(64) NOT NULL,
    expires_at DATETIME NOT NULL,
    used_at DATETIME NULL DEFAULT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uniq_user_tokens_hash (token_hash),
    KEY idx_user_tokens_user (user_id, type),
    CONSTRAINT fk_user_tokens_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await db.query(`CREATE TABLE IF NOT EXISTS attempts (
    id bigint(20) NOT NULL AUTO_INCREMENT,
    user_id int(11) NOT NULL,
    level_id int(11) NOT NULL,
    correct TINYINT(1) NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_attempts_level (level_id, correct),
    KEY idx_attempts_user (user_id, created_at),
    CONSTRAINT fk_attempts_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_attempts_level FOREIGN KEY (level_id) REFERENCES levels (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}
