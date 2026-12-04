import { client, createLevel, createUser, login, pool, query, scoreOf, solve } from "./helpers.js";

afterAll(() => pool.end());

const adminAgent = async () => login(await createUser({ role: "admin" }));

describe("hints", () => {
  it("are hidden until unlocked and opening one before solving costs the penalty", async () => {
    const user = await createUser();
    const level = await createLevel({ points: 20, hint: "look closer", hint_penalty: 5 });
    const agent = await login(user);

    const before = await agent.get(`/api/v1/levels/${level.id}`).expect(200);
    expect(before.body).toMatchObject({ hasHint: true, hint: null, hintPenalty: 5 });

    const unlocked = await agent.post(`/api/v1/levels/${level.id}/hint`).expect(200);
    expect(unlocked.body).toEqual({ hint: "look closer", penalty: 5 });
    expect((await agent.get(`/api/v1/levels/${level.id}`)).body.hint).toBe("look closer");

    const res = await solve(agent, level).expect(200);
    expect(res.body.points).toBe(15);
    expect(await scoreOf(user.id)).toBe(15);
  });

  it("are free after solving", async () => {
    const user = await createUser();
    const level = await createLevel({ points: 20, hint: "h", hint_penalty: 5 });
    const agent = await login(user);
    await solve(agent, level);
    const res = await agent.post(`/api/v1/levels/${level.id}/hint`).expect(200);
    expect(res.body.penalty).toBe(0);
    expect(await scoreOf(user.id)).toBe(20);
  });
});

describe("solving", () => {
  it("reports first blood and the next unsolved level", async () => {
    const a = await createLevel({ sort_order: 9001 });
    const b = await createLevel({ sort_order: 9002 });
    const first = await login(await createUser());
    const second = await login(await createUser());
    const res = await solve(first, a).expect(200);
    expect(res.body.firstBlood).toBe(true);
    expect(res.body.nextLevelId).toBe(b.id);
    expect((await solve(second, a)).body.firstBlood).toBe(false);
  });
});

describe("players and leaderboard", () => {
  it("shows a player's solves, first bloods, history and rank", async () => {
    const user = await createUser();
    const l1 = await createLevel({ points: 3 });
    const l2 = await createLevel({ points: 4 });
    const agent = await login(user);
    await solve(agent, l1);
    await solve(agent, l2);

    const { body } = await agent.get(`/api/v1/players/${user.id}`).expect(200);
    expect(body.score).toBe(7);
    expect(body.solves.map((s) => s.id)).toEqual([l1.id, l2.id]);
    expect(body.solves[0].first_blood).toBe(true);
    expect(body.history.at(-1).score).toBe(7);
    expect(body.rank).toBeGreaterThan(0);
    expect(body.email).toBeUndefined();

    await agent.get("/api/v1/players/99999999").expect(404);
  });

  it("paginates", async () => {
    const agent = await login(await createUser());
    const { body } = await agent.get("/api/v1/leaderboard?page=1&pageSize=1").expect(200);
    expect(body.items.length).toBeLessThanOrEqual(1);
    expect(body).toMatchObject({ page: 1, pageSize: 1 });
    await agent.get("/api/v1/leaderboard?pageSize=1000").expect(422);
  });
});

describe("admin tools", () => {
  it("previews unpublished levels and toggles publishing", async () => {
    const admin = await adminAgent();
    const player = await login(await createUser());
    const level = await createLevel({ is_published: 0 });

    await admin.get(`/api/v1/levels/${level.id}`).expect(200);
    await player.get(`/api/v1/levels/${level.id}`).expect(404);
    await admin.put(`/api/v1/admin/levels/${level.id}/published`).send({ is_published: true }).expect(200);
    await player.get(`/api/v1/levels/${level.id}`).expect(200);
  });

  it("reorders levels", async () => {
    const admin = await adminAgent();
    const a = await createLevel();
    const b = await createLevel();
    await admin
      .put("/api/v1/admin/levels/order")
      .send({ ids: [b.id, a.id] })
      .expect(200);
    const rows = await query("SELECT id, sort_order FROM levels WHERE id IN (?, ?) ORDER BY sort_order", [a.id, b.id]);
    expect(rows.map((r) => r.id)).toEqual([b.id, a.id]);
  });

  it("uploads, serves and deletes level files", async () => {
    const admin = await adminAgent();
    const player = await login(await createUser());
    const level = await createLevel();

    const up = await admin
      .post(`/api/v1/admin/levels/${level.id}/files`)
      .attach("file", Buffer.from("secret evidence"), "evidence.txt")
      .expect(201);
    const detail = await player.get(`/api/v1/levels/${level.id}`).expect(200);
    expect(detail.body.files).toEqual([{ id: up.body.id, name: "evidence.txt", size: 15 }]);

    const dl = await player.get(`/api/v1/levels/${level.id}/files/${up.body.id}`).buffer(true).expect(200);
    expect(dl.headers["content-type"]).toContain("application/octet-stream");
    expect(dl.headers["content-disposition"]).toContain("evidence.txt");

    await admin.delete(`/api/v1/admin/levels/${level.id}/files/${up.body.id}`).expect(204);
    await player.get(`/api/v1/levels/${level.id}/files/${up.body.id}`).expect(404);
    await client().get(`/api/v1/levels/${level.id}/files/1`).expect(401);
  });

  it("dashboard stats, CSV export and the audit log", async () => {
    const admin = await adminAgent();
    const created = await admin
      .post("/api/v1/admin/levels")
      .send({ title: `Audit ${Date.now()}`, flag: "f", points: 1, category: "web", difficulty: "easy" })
      .expect(201);

    const stats = await admin.get("/api/v1/admin/stats").expect(200);
    expect(stats.body.totals.levels).toBeGreaterThan(0);
    expect(stats.body.levels.find((l) => l.id === created.body.id)).toBeTruthy();

    const csv = await admin.get("/api/v1/admin/export/results.csv").expect(200);
    expect(csv.headers["content-type"]).toContain("text/csv");
    expect(csv.text).toContain("id,name,email,role,score");

    const auditRes = await admin.get("/api/v1/admin/audit").expect(200);
    expect(auditRes.body.items.some((e) => e.action === "level.create" && e.entity_id === created.body.id)).toBe(true);
  });
});
