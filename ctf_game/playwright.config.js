import { defineConfig, devices } from "@playwright/test";

// E2E runs against a real backend + Vite dev server on their own ports and a throw-away database.
const BACKEND_PORT = 1246;
const FRONTEND_PORT = 3100;

export const ADMIN = { email: "admin@e2e.test", password: "e2e-admin-password" };

const db = {
  DB_HOST: process.env.DB_HOST || "localhost",
  DB_PORT: process.env.DB_PORT || "3306",
  DB_USER: process.env.DB_USER || "root",
  DB_PASSWORD: process.env.DB_PASSWORD || "",
  DB_NAME: process.env.E2E_DB_NAME || "ctf_e2e_test",
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    locale: "en-US",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: "node e2e/start-backend.mjs",
      url: `http://localhost:${BACKEND_PORT}/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ...db,
        NODE_ENV: "test",
        SESSION_SECRET: "e2e-session-secret-e2e-session-secret",
        PORT: String(BACKEND_PORT),
        SEED_DEMO_DATA: "true",
        RUN_MIGRATIONS: "true",
        EMAIL_VERIFICATION: "false",
        MAIL_DISABLED: "true",
        ADMIN_EMAIL: ADMIN.email,
        ADMIN_PASSWORD: ADMIN.password,
        APP_URL: `http://localhost:${FRONTEND_PORT}`,
        UPLOAD_DIR: "../.e2e-uploads",
        LOG_LEVEL: "warn",
      },
    },
    {
      command: `npm run dev -w frontend -- --port ${FRONTEND_PORT} --strictPort`,
      url: `http://localhost:${FRONTEND_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: { VITE_API_PROXY_TARGET: `http://localhost:${BACKEND_PORT}` },
    },
  ],
});
