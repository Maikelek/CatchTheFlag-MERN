// Starts the backend for E2E tests on a freshly recreated database (its name must contain "test").
import mysql from "mysql2/promise";

const name = process.env.DB_NAME;
if (!/^\w*test\w*$/.test(name || "")) throw new Error(`Refusing to recreate database "${name}" – its name must contain "test"`);

const conn = await mysql.createConnection({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
});
await conn.query(`DROP DATABASE IF EXISTS \`${name}\``);
await conn.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
await conn.end();

// server.js runs the migrations, seeds the demo levels and creates the admin from ADMIN_EMAIL / ADMIN_PASSWORD.
await import("../backend/server.js");
