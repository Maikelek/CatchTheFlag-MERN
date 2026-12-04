import { expect } from "@playwright/test";

export async function login(page, email, password) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page).toHaveURL(/\/levels$/);
}

export async function logout(page) {
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

export const unique = (prefix) => `${prefix}${Date.now().toString(36).slice(-6)}`;
