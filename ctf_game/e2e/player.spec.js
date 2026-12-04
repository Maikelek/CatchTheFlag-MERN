import { expect, test } from "@playwright/test";
import { login, logout, unique } from "./helpers.js";

test("a new player registers, solves a level and shows up on the leaderboard", async ({ page }) => {
  const name = unique("p");
  const email = `${name}@e2e.test`;
  const password = "player-password-1";

  await page.goto("/register");
  await page.getByLabel("Nick").fill(name);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Repeat password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/levels$/);

  // Log out and back in to cover the login form too.
  await logout(page);
  await login(page, email, password);

  await page.getByRole("link", { name: /Beginning/ }).click();
  await expect(page.getByRole("heading", { name: "Beginning" })).toBeVisible();

  const flag = page.getByLabel("Flag");
  await flag.fill("/l1-wrong\\");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("alert")).toBeVisible();

  await flag.fill("/l1-hello\\");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByText("Flag captured!")).toBeVisible();
  await expect(page.getByText("+5 points")).toBeVisible();

  await page.getByRole("link", { name: "Leaderboard" }).click();
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toBeVisible();
  await expect(row).toContainText("5");
});
