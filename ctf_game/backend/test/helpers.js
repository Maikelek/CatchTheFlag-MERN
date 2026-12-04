import bcrypt from "bcryptjs";
import request from "supertest";
import { createApp } from "../app.js";
import { pool, query } from "../db.js";
import { outbox } from "../lib/mailer.js";

export const app = createApp();
export { pool, query, outbox };

let counter = 0;
export const unique = (prefix) => `${prefix}${Date.now().toString(36)}${(counter++).toString(36)}`;

/** supertest agent that keeps cookies and sends the CSRF header like the real frontend. */
export const client = (target = app) => request.agent(target).set("X-Requested-With", "XMLHttpRequest");

export async function createUser({ role = "player", password = "password123", bonus = 0, verified = true } = {}) {
  const name = unique("u").slice(0, 25);
  const email = `${unique("mail")}@example.com`;
  const hash = await bcrypt.hash(password, 4);
  const res = await query(
    `INSERT INTO users (name, email, password, role, bonus_points, email_verified_at) VALUES (?, ?, ?, ?, ?, ${verified ? "NOW()" : "NULL"})`,
    [name, email, hash, role, bonus]
  );
  return { id: res.insertId, name, email, password, role };
}

export async function createLevel(overrides = {}) {
  const level = {
    title: unique("Level "),
    hint: "hint",
    flag: "/l1-flag\\",
    points: 10,
    category: "web",
    difficulty: "easy",
    is_published: 1,
    ...overrides,
  };
  const cols = Object.keys(level);
  const res = await query(
    `INSERT INTO levels (${cols.join(", ")}) VALUES (${cols.map(() => "?").join(", ")})`,
    cols.map((c) => level[c])
  );
  return { id: res.insertId, ...level };
}

export async function login(user, target = app) {
  const agent = client(target);
  const res = await agent.post("/api/v1/auth/login").send({ email: user.email, password: user.password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}

export const scoreOf = async (userId) => {
  const [row] = await query("SELECT score FROM v_user_scores WHERE user_id = ?", [userId]);
  return Number(row.score);
};

export const lastMailTo = (email) => [...outbox].reverse().find((m) => m.to === email);
export const tokenFrom = (mail) => mail.text.match(/token=([a-f0-9]{64})/)[1];

export const solve = (agent, level, answer = level.flag) => agent.post(`/api/v1/levels/${level.id}/answer`).send({ answer });
