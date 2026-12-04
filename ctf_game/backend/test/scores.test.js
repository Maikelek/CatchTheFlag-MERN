import { pool, createUser, createLevel, login, scoreOf, query, solve } from "./helpers.js";

afterAll(() => pool.end());

describe("score is computed from solved levels", () => {
  it("a correct flag adds the level's points exactly once", async () => {
    const user = await createUser();
    const level = await createLevel({ points: 15 });
    const agent = await login(user);

    const ok = await solve(agent, level).expect(200);
    expect(ok.body).toMatchObject({ correct: true, points: 15, score: 15 });
    const again = await solve(agent, level).expect(409);
    expect(again.body.error.code).toBe("ALREADY_SOLVED");
    expect(await scoreOf(user.id)).toBe(15);
  });

  it("parallel submissions of the same flag award points only once", async () => {
    const user = await createUser();
    const level = await createLevel({ points: 7 });
    const agent = await login(user);

    const results = await Promise.all(Array.from({ length: 8 }, () => solve(agent, level)));
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await scoreOf(user.id)).toBe(7);
  });

  it("a wrong flag adds nothing and is logged as an attempt", async () => {
    const user = await createUser();
    const level = await createLevel();
    const agent = await login(user);
    const res = await solve(agent, level, "nope").expect(200);
    expect(res.body).toEqual({ correct: false });
    expect(await scoreOf(user.id)).toBe(0);
    const attempts = await query("SELECT correct FROM attempts WHERE user_id = ?", [user.id]);
    expect(attempts).toEqual([{ correct: 0 }]);
  });

  it("answers are trimmed; case-insensitive flags ignore case", async () => {
    const user = await createUser();
    const strict = await createLevel({ flag: "CTF{Abc}" });
    const loose = await createLevel({ flag: "CTF{Abc}", flag_case_sensitive: 0 });
    const agent = await login(user);
    expect((await solve(agent, strict, "ctf{abc}")).body.correct).toBe(false);
    expect((await solve(agent, strict, "  CTF{Abc}  ")).body.correct).toBe(true);
    expect((await solve(agent, loose, "ctf{abc}")).body.correct).toBe(true);
  });

  it("deleting a level removes its points from everybody (cascade)", async () => {
    const admin = await createUser({ role: "admin" });
    const user = await createUser();
    const keep = await createLevel({ points: 5 });
    const remove = await createLevel({ points: 20 });
    const agent = await login(user);
    await solve(agent, keep);
    await solve(agent, remove);
    expect(await scoreOf(user.id)).toBe(25);

    await (await login(admin)).delete(`/api/v1/admin/levels/${remove.id}`).expect(204);
    expect(await scoreOf(user.id)).toBe(5);
  });

  it("changing a level's points changes the score of everybody who solved it", async () => {
    const admin = await createUser({ role: "admin" });
    const user = await createUser();
    const level = await createLevel({ points: 10 });
    await solve(await login(user), level);

    const adminAgent = await login(admin);
    const { body: full } = await adminAgent.get(`/api/v1/admin/levels/${level.id}`).expect(200);
    await adminAgent
      .put(`/api/v1/admin/levels/${level.id}`)
      .send({ ...full, points: 50 })
      .expect(200);
    expect(await scoreOf(user.id)).toBe(50);
  });

  it("bonus points are added on top of solves", async () => {
    const user = await createUser({ bonus: 3 });
    const level = await createLevel({ points: 10 });
    const agent = await login(user);
    await solve(agent, level);
    expect(await scoreOf(user.id)).toBe(13);
    const profile = await agent.get("/api/v1/profile").expect(200);
    expect(profile.body.score).toBe(13);
  });

  it("deleting a user removes their solves (cascade)", async () => {
    const admin = await createUser({ role: "admin" });
    const user = await createUser();
    const level = await createLevel();
    await solve(await login(user), level);

    await (await login(admin)).delete(`/api/v1/admin/users/${user.id}`).expect(204);
    expect(await query("SELECT 1 FROM user_levels WHERE userID = ?", [user.id])).toHaveLength(0);
  });

  it("unpublished levels are hidden and cannot be solved", async () => {
    const user = await createUser();
    const hidden = await createLevel({ is_published: 0 });
    const agent = await login(user);
    const list = await agent.get("/api/v1/levels").expect(200);
    expect(list.body.items.map((l) => l.id)).not.toContain(hidden.id);
    await agent.get(`/api/v1/levels/${hidden.id}`).expect(404);
    await solve(agent, hidden).expect(404);
  });

  it("the leaderboard breaks ties by the time of the last solve", async () => {
    const level = await createLevel({ points: 999 });
    const first = await createUser();
    const second = await createUser();
    await query("INSERT INTO user_levels (userID, levelID, solved_at) VALUES (?, ?, '2020-01-01 10:00:00')", [second.id, level.id]);
    await query("INSERT INTO user_levels (userID, levelID, solved_at) VALUES (?, ?, '2020-01-01 09:00:00')", [first.id, level.id]);

    const { body } = await (await login(first)).get("/api/v1/leaderboard?pageSize=100").expect(200);
    const ids = body.items.map((u) => u.id);
    expect(ids.indexOf(first.id)).toBeLessThan(ids.indexOf(second.id));
    expect(body.items[0].rank).toBe(1);
  });
});
