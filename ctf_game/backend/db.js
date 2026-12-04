import mysql from "mysql2/promise";
import { dbConfig, env } from "./config/env.js";

export const pool = mysql.createPool({
  ...dbConfig(),
  connectionLimit: env.DB_CONNECTION_LIMIT,
  waitForConnections: true,
  supportBigNumbers: true,
  decimalNumbers: true,
});

// Store and read DATETIMEs as UTC, whatever the server's own time zone is.
pool.pool.on("connection", (conn) => conn.query("SET time_zone = '+00:00'"));

/** Prepared statement; returns rows (SELECT) or the result header (INSERT/UPDATE/DELETE). */
export async function query(sql, params = [], conn = pool) {
  const [rows] = await conn.execute(sql, params);
  return rows;
}

/** Runs `fn(conn)` in a transaction; commits on success, rolls back on any error. */
export async function withTransaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const tx = { query: (sql, params) => query(sql, params, conn), conn };
    const result = await fn(tx);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback().catch(() => {});
    throw err;
  } finally {
    conn.release();
  }
}

export async function ping() {
  await pool.query("SELECT 1");
}

export default { pool, query, withTransaction, ping };
