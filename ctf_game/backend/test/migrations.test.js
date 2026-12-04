import mysql from "mysql2/promise";
import { migrate } from "../migrate.js";

describe("migrations", () => {
  it("are idempotent – re-running every migration on a migrated DB changes nothing", async () => {
    const dbConfig = {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME,
    };
    const conn = await mysql.createConnection(dbConfig);
    await conn.query("DELETE FROM schema_migrations");
    await conn.end();

    const quiet = { info() {}, warn() {} };
    const applied = await migrate({ dbConfig, log: quiet });
    expect(applied.length).toBeGreaterThanOrEqual(4);
    expect(await migrate({ dbConfig, log: quiet })).toEqual([]);
  });
});
