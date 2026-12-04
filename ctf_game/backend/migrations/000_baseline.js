// Original schema of catch_the_flag_game.sql (before any hardening).
// On an existing database every statement is a no-op.
export async function up(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS levels (
      id int(11) NOT NULL AUTO_INCREMENT,
      title varchar(50) NOT NULL,
      hint varchar(255) DEFAULT NULL,
      picture varchar(255) DEFAULT NULL,
      points int(11) NOT NULL,
      pass varchar(30) DEFAULT NULL,
      link varchar(255) DEFAULT NULL,
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id int(11) NOT NULL AUTO_INCREMENT,
      name varchar(100) NOT NULL,
      email varchar(100) NOT NULL,
      password varchar(255) NOT NULL,
      points int(11) NOT NULL DEFAULT 0,
      role varchar(10) NOT NULL DEFAULT 'player',
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`);

  await db.query(`
    CREATE TABLE IF NOT EXISTS user_levels (
      userID int(11) DEFAULT NULL,
      levelID int(11) DEFAULT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`);
}
