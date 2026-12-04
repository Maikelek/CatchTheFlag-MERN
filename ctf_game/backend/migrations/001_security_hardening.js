// Former migrations/001_security_hardening.sql, made idempotent:
// it can run on a fresh DB, on a DB where the SQL file was applied by hand, or on an old DB.
export async function up(db, h) {
  if (!(await h.indexExists("user_levels", "PRIMARY"))) {
    await db.query(
      "CREATE TEMPORARY TABLE tmp_user_levels AS SELECT DISTINCT userID, levelID FROM user_levels WHERE userID IS NOT NULL AND levelID IS NOT NULL"
    );
    await db.query("DELETE FROM user_levels");
    await db.query("INSERT INTO user_levels (userID, levelID) SELECT userID, levelID FROM tmp_user_levels");
    await db.query("DROP TEMPORARY TABLE tmp_user_levels");
    await db.query(`ALTER TABLE user_levels
      MODIFY userID int(11) NOT NULL,
      MODIFY levelID int(11) NOT NULL,
      ADD PRIMARY KEY (userID, levelID)`);
  }

  if (!(await h.indexExists("users", "uniq_users_email"))) {
    await db.query("ALTER TABLE users ADD UNIQUE KEY uniq_users_email (email)");
  }

  if (await h.columnExists("users", "points")) {
    await db.query("UPDATE users SET points = 0 WHERE points IS NULL");
  }
}
