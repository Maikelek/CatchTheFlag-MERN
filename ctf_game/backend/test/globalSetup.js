import mysql from "mysql2/promise";
import { migrate } from "../migrate.js";

export default async function setup() {
  const cfg = {
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  };
  const name = process.env.DB_NAME;
  if (!/^\w*test\w*$/.test(name)) throw new Error(`Refusing to recreate database "${name}" – its name must contain "test"`);

  const conn = await mysql.createConnection(cfg);
  await conn.query(`DROP DATABASE IF EXISTS \`${name}\``);
  await conn.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci`);
  await conn.end();

  await migrate({ dbConfig: { ...cfg, database: name }, log: { info() {}, warn() {} }, seed: false });
}
