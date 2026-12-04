import { createApp } from "../app.js";
import request from "supertest";
import { app, client, createUser, lastMailTo, login, pool, query, tokenFrom, unique } from "./helpers.js";

afterAll(() => pool.end());

const register = (agent, body) => agent.post("/api/v1/auth/register").send(body);
const validBody = () => ({
  name: unique("n").slice(0, 20),
  email: `${unique("reg")}@example.com`,
  password: "password123",
  passwordRep: "password123",
});

describe("registration", () => {
  it("rejects invalid input with 422 and per-field codes", async () => {
    const res = await register(client(), { name: "", email: "nope", password: "short", passwordRep: "x" }).expect(422);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
    expect(res.body.error.fields).toMatchObject({
      name: "required",
      email: "invalid_email",
      password: "too_short",
      passwordRep: "passwords_mismatch",
    });
  });

  it("rejects a duplicate e-mail with 409", async () => {
    const body = validBody();
    await register(client(), body).expect(201);
    const res = await register(client(), body).expect(409);
    expect(res.body.error).toMatchObject({ code: "EMAIL_TAKEN", field: "email" });
  });

  it("requires e-mail verification before login, then lets the user in", async () => {
    const body = validBody();
    const res = await register(client(), body).expect(201);
    expect(res.body.verificationRequired).toBe(true);

    const blocked = await client().post("/api/v1/auth/login").send(body).expect(403);
    expect(blocked.body.error.code).toBe("EMAIL_NOT_VERIFIED");

    const token = tokenFrom(lastMailTo(body.email));
    await client().post("/api/v1/auth/verify-email").send({ token }).expect(200);
    await client().post("/api/v1/auth/verify-email").send({ token }).expect(400); // single use
    await client().post("/api/v1/auth/login").send(body).expect(200);
  });
});

describe("login", () => {
  it("rejects a wrong password with 401 INVALID_CREDENTIALS", async () => {
    const user = await createUser();
    const res = await client().post("/api/v1/auth/login").send({ email: user.email, password: "wrong-password" }).expect(401);
    expect(res.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("is rate limited after 10 failed attempts", async () => {
    const limitedApp = createApp(); // fresh limiter state
    const user = await createUser();
    let last;
    for (let i = 0; i < 11; i++) {
      last = await client(limitedApp).post("/api/v1/auth/login").send({ email: user.email, password: "wrong" });
    }
    expect(last.status).toBe(429);
    expect(last.body.error.code).toBe("RATE_LIMITED");
  });

  it("returns the user from /auth/me and logs out", async () => {
    const user = await createUser();
    const agent = await login(user);
    expect((await agent.get("/api/v1/auth/me")).body.user).toMatchObject({ id: user.id, role: "player" });
    await agent.post("/api/v1/auth/logout").expect(204);
    expect((await agent.get("/api/v1/auth/me")).body.user).toBeNull();
  });

  it("sessions survive a backend restart (they live in the database)", async () => {
    const user = await createUser();
    const agent = await login(user);
    const cookie = agent.jar.getCookie("ctf.sid", { domain: "127.0.0.1", path: "/", secure: false, script: false });
    const restarted = createApp();
    const res = await client(restarted).get("/api/v1/auth/me").set("Cookie", `ctf.sid=${cookie.value}`).expect(200);
    expect(res.body.user?.id).toBe(user.id);
  });
});

describe("password reset", () => {
  it("resets the password with a one-time token and signs out other sessions", async () => {
    const user = await createUser();
    const otherSession = await login(user);

    await client().post("/api/v1/auth/forgot-password").send({ email: user.email }).expect(202);
    const token = tokenFrom(lastMailTo(user.email));
    await client()
      .post("/api/v1/auth/reset-password")
      .send({ token, password: "brand-new-pass", passwordRep: "brand-new-pass" })
      .expect(200);

    await otherSession.get("/api/v1/profile").expect(401);
    await login({ ...user, password: "brand-new-pass" });
    await client().post("/api/v1/auth/reset-password").send({ token, password: "another-pass1", passwordRep: "another-pass1" }).expect(400);
  });

  it("does not reveal whether an e-mail exists", async () => {
    await client().post("/api/v1/auth/forgot-password").send({ email: "nobody-here@example.com" }).expect(202);
  });

  it("expired tokens are rejected", async () => {
    const user = await createUser();
    await client().post("/api/v1/auth/forgot-password").send({ email: user.email }).expect(202);
    const token = tokenFrom(lastMailTo(user.email));
    await query("UPDATE user_tokens SET expires_at = DATE_SUB(NOW(), INTERVAL 1 MINUTE) WHERE user_id = ?", [user.id]);
    const res = await client()
      .post("/api/v1/auth/reset-password")
      .send({ token, password: "brand-new-pass", passwordRep: "brand-new-pass" })
      .expect(400);
    expect(res.body.error.code).toBe("INVALID_TOKEN");
  });
});

describe("profile", () => {
  it("changing e-mail or password requires the current password", async () => {
    const user = await createUser();
    const agent = await login(user);
    const base = { name: user.name, email: user.email };

    let res = await agent
      .put("/api/v1/profile")
      .send({ ...base, pass: "newpassword1", passRep: "newpassword1" })
      .expect(422);
    expect(res.body.error.code).toBe("CURRENT_PASSWORD_REQUIRED");
    res = await agent
      .put("/api/v1/profile")
      .send({ ...base, pass: "newpassword1", passRep: "newpassword1", currentPass: "bad" })
      .expect(422);
    expect(res.body.error.code).toBe("CURRENT_PASSWORD_WRONG");

    await agent
      .put("/api/v1/profile")
      .send({ ...base, name: "renamed" })
      .expect(200);
  });

  it("a password change keeps this session but ends the others", async () => {
    const user = await createUser();
    const current = await login(user);
    const other = await login(user);
    await current
      .put("/api/v1/profile")
      .send({ name: user.name, email: user.email, pass: "newpassword1", passRep: "newpassword1", currentPass: user.password })
      .expect(200);
    await current.get("/api/v1/profile").expect(200);
    await other.get("/api/v1/profile").expect(401);
  });
});

describe("API conventions", () => {
  it("protected endpoints answer 401 with the error shape", async () => {
    const res = await client().get("/api/v1/levels").expect(401);
    expect(res.body).toEqual({ error: { code: "UNAUTHENTICATED", message: expect.any(String) } });
  });

  it("players get 403 on admin endpoints", async () => {
    const agent = await login(await createUser());
    const res = await agent.get("/api/v1/admin/users").expect(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("state-changing requests without X-Requested-With are refused", async () => {
    const user = await createUser();
    const res = await request(app).post("/api/v1/auth/login").send({ email: user.email, password: user.password }).expect(403);
    expect(res.body.error.code).toBe("CSRF_HEADER_MISSING");
  });

  it("an unknown level is 404 and a bad id is 422", async () => {
    const agent = await login(await createUser());
    await agent.get("/api/v1/levels/999999").expect(404);
    await agent.get("/api/v1/levels/abc").expect(422);
  });

  it("invalid JSON is 400 INVALID_JSON", async () => {
    const res = await client().post("/api/v1/auth/login").set("Content-Type", "application/json").send("{bad").expect(400);
    expect(res.body.error.code).toBe("INVALID_JSON");
  });

  it("health reports the database", async () => {
    const res = await request(app).get("/health").expect(200);
    expect(res.body).toMatchObject({ status: "ok", db: "ok" });
  });

  it("every response carries a request id", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["x-request-id"]).toBeTruthy();
  });
});

describe("admin", () => {
  it("creates, updates and validates levels", async () => {
    const admin = await login(await createUser({ role: "admin" }));
    const body = { title: unique("Adm "), flag: "/l9-x\\", points: 10, category: "crypto", difficulty: "hard", description: "**md**" };
    const created = await admin.post("/api/v1/admin/levels").send(body).expect(201);
    const dup = await admin.post("/api/v1/admin/levels").send(body).expect(409);
    expect(dup.body.error.code).toBe("TITLE_TAKEN");

    const bad = await admin
      .post("/api/v1/admin/levels")
      .send({ ...body, title: "", link: "javascript:alert(1)" })
      .expect(422);
    expect(bad.body.error.fields).toMatchObject({ title: "required", link: "invalid_url" });

    const list = await admin.get("/api/v1/admin/levels").expect(200);
    const row = list.body.items.find((l) => l.id === created.body.id);
    expect(row).toBeTruthy();
    expect(row.flag).toBeUndefined(); // flags are only in the detail endpoint
  });

  it("cannot demote or delete itself", async () => {
    const me = await createUser({ role: "admin" });
    const admin = await login(me);
    await admin.delete(`/api/v1/admin/users/${me.id}`).expect(400);
    const res = await admin.put(`/api/v1/admin/users/${me.id}`).send({ name: me.name, email: me.email, role: "player" }).expect(400);
    expect(res.body.error.code).toBe("CANNOT_DEMOTE_SELF");
  });

  it("only e-mails users when something important changed", async () => {
    const admin = await login(await createUser({ role: "admin" }));
    const user = await createUser();
    const before = lastMailTo(user.email);
    await admin
      .put(`/api/v1/admin/users/${user.id}`)
      .send({ name: "newname", email: user.email, role: "player", bonus_points: 5 })
      .expect(200);
    expect(lastMailTo(user.email)).toBe(before);
    await admin.put(`/api/v1/admin/users/${user.id}`).send({ name: "newname", email: user.email, role: "admin" }).expect(200);
    expect(lastMailTo(user.email)?.template).toBe("account-updated");
  });

  it("an admin password reset signs the user out and forces a change", async () => {
    const admin = await login(await createUser({ role: "admin" }));
    const user = await createUser();
    const session = await login(user);
    await admin
      .put(`/api/v1/admin/users/${user.id}`)
      .send({ name: user.name, email: user.email, role: "player", password: "fresh-password" })
      .expect(200);
    await session.get("/api/v1/profile").expect(401);
    const res = await client().post("/api/v1/auth/login").send({ email: user.email, password: "fresh-password" }).expect(200);
    expect(res.body.user.mustChangePassword).toBe(true);
  });
});

describe("first admin", () => {
  it("is created from ADMIN_EMAIL / ADMIN_PASSWORD only when no admin exists", async () => {
    const { env } = await import("../config/env.js");
    const { bootstrapAdmin } = await import("../lib/startupChecks.js");
    const saved = await query("SELECT id FROM users WHERE role = 'admin'");
    await query("UPDATE users SET role = 'player' WHERE role = 'admin'");
    Object.assign(env, { ADMIN_EMAIL: `boot${Date.now()}@example.com`, ADMIN_PASSWORD: "long-enough-password" });
    try {
      expect(await bootstrapAdmin()).toBe(true);
      expect(await bootstrapAdmin()).toBe(false);
      await login({ email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD });
    } finally {
      Object.assign(env, { ADMIN_EMAIL: "", ADMIN_PASSWORD: "" });
      for (const { id } of saved) await query("UPDATE users SET role = 'admin' WHERE id = ?", [id]);
    }
  });
});

describe("API documentation", () => {
  it("serves the OpenAPI spec and Swagger UI", async () => {
    const spec = await client().get("/api/docs/openapi.json").expect(200);
    expect(spec.body.openapi).toBe("3.1.0");
    expect(spec.body.paths["/auth/login"].post.requestBody.content["application/json"].schema.properties.email).toBeDefined();
    const ui = await client().get("/api/docs/").expect(200);
    expect(ui.text).toContain("swagger-ui");
  });
});
