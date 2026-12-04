/*
 * Minimal migration runner.
 *  - migrations/NNN_name.js export `up(db, helpers)`; applied ones are recorded in `schema_migrations`.
 *  - every migration is idempotent (MariaDB DDL auto-commits, so migrations cannot be transactional);
 *    after a crash in the middle the runner simply re-runs it.
 *  - GET_LOCK makes concurrent starts of several backend instances safe.
 *  - seeds/dev.sql is loaded when SEED_DEMO_DATA=true and the database has no levels yet.
 *
 * Usage: `npm run migrate` (it also runs automatically on server start unless RUN_MIGRATIONS=false).
 * Back up a production database before upgrading (see README).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import mysql from "mysql2/promise";

const here = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.join(here, "migrations");
const SEED_FILE = path.join(here, "seeds", "dev.sql");
const LOCK_NAME = "ctf_schema_migrations";

const defaultLog = { info: console.log, warn: console.warn };

const helpersFor = (db, log) => ({
  log,
  async tableExists(table) {
    return (
      (await db.query("SELECT 1 FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?", [table])).length > 0
    );
  },
  async columnExists(table, column) {
    return (
      (
        await db.query("SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?", [
          table,
          column,
        ])
      ).length > 0
    );
  },
  async indexExists(table, index) {
    return (
      (
        await db.query(
          "SELECT 1 FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?",
          [table, index]
        )
      ).length > 0
    );
  },
  async foreignKeyExists(table, name) {
    return (
      (
        await db.query(
          `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
         WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
          [table, name]
        )
      ).length > 0
    );
  },
});

const listMigrations = () =>
  fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => /^\d{3}_[\w-]+\.js$/.test(f))
    .sort()
    .map((file) => ({ name: file.replace(/\.js$/, ""), file: path.join(MIGRATIONS_DIR, file) }));

export async function migrate({ dbConfig, log = defaultLog, seed = false } = {}) {
  const conn = await mysql.createConnection({ ...dbConfig, multipleStatements: true });
  const db = {
    query: async (sql, params = []) => (await conn.query(sql, params))[0],
  };
  const applied = [];
  try {
    await db.query("SET time_zone = '+00:00'");
    const [{ locked }] = await db.query("SELECT GET_LOCK(?, 60) AS locked", [LOCK_NAME]);
    if (Number(locked) !== 1) throw new Error("Could not acquire the migration lock");

    await db.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
      name varchar(191) NOT NULL PRIMARY KEY,
      applied_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

    const done = new Set((await db.query("SELECT name FROM schema_migrations")).map((r) => r.name));
    const helpers = helpersFor(db, log);

    for (const migration of listMigrations()) {
      if (done.has(migration.name)) continue;
      log.info(`[migrate] applying ${migration.name}`);
      const mod = await import(pathToFileURL(migration.file).href);
      await mod.up(db, helpers);
      await db.query("INSERT INTO schema_migrations (name) VALUES (?)", [migration.name]);
      applied.push(migration.name);
    }

    if (seed) {
      const [{ n }] = await db.query("SELECT COUNT(*) AS n FROM levels");
      if (Number(n) === 0 && fs.existsSync(SEED_FILE)) {
        log.info("[migrate] empty database – loading seeds/dev.sql");
        await db.query(fs.readFileSync(SEED_FILE, "utf8"));
      }
    }

    await db.query("SELECT RELEASE_LOCK(?)", [LOCK_NAME]);
    return applied;
  } finally {
    await conn.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { env, dbConfig } = await import("./config/env.js");
  try {
    const applied = await migrate({ dbConfig: dbConfig(), seed: env.SEED_DEMO_DATA });
    console.log(applied.length ? `[migrate] applied: ${applied.join(", ")}` : "[migrate] database is up to date");
    process.exit(0);
  } catch (err) {
    console.error("[migrate] failed:", err);
    process.exit(1);
  }
}
