import { expect, test } from "@playwright/test";
import { ADMIN } from "../playwright.config.js";
import { login, logout, unique } from "./helpers.js";

test("an admin creates and publishes a level that players can solve", async ({ page }) => {
  const title = unique("E2E level ");
  const flag = "/e2e-flag\\";

  await login(page, ADMIN.email, ADMIN.password);
  await page.goto("/admin/levels/new");
  await page.getByLabel("Title", { exact: true }).fill(title);
  await page.getByLabel("Points", { exact: true }).fill("25");
  await page.getByLabel("Category", { exact: true }).selectOption("crypto");
  await page.getByLabel(/Assignment \(Markdown\)/).fill("Find the **flag**.");
  await page.getByLabel("Flag", { exact: true }).fill(flag);
  await page.getByLabel("Published (visible to players)").check();
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(/\/admin\/levels\/\d+$/);
  await expect(page.getByRole("heading", { name: "Edit level" })).toBeVisible();

  // The action is in the audit log.
  await page.getByRole("link", { name: "Audit log" }).click();
  await expect(page.getByRole("cell", { name: "level.create" }).first()).toBeVisible();
  await logout(page);

  // A player sees and solves it.
  const name = unique("q");
  await page.goto("/register");
  await page.getByLabel("Nick").fill(name);
  await page.getByLabel("E-mail").fill(`${name}@e2e.test`);
  await page.getByLabel("Password", { exact: true }).fill("player-password-2");
  await page.getByLabel("Repeat password").fill("player-password-2");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/levels$/);

  await page.getByRole("link", { name: new RegExp(title) }).click();
  await expect(page.getByText("Find the")).toBeVisible();
  await page.getByLabel("Flag").fill(flag);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("+25 points")).toBeVisible();
  await expect(page.getByText(/First blood/).first()).toBeVisible();
});

test("players cannot open the administration", async ({ page }) => {
  const name = unique("r");
  await page.goto("/register");
  await page.getByLabel("Nick").fill(name);
  await page.getByLabel("E-mail").fill(`${name}@e2e.test`);
  await page.getByLabel("Password", { exact: true }).fill("player-password-3");
  await page.getByLabel("Repeat password").fill("player-password-3");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/levels$/);

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/levels$/);
  await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
});
