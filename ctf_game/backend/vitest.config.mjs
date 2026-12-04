import { defineConfig } from "vitest/config";

// Integration tests need a MariaDB/MySQL server. The test database (TEST_DB_NAME, default ctf_test)
// is dropped and recreated by test/globalSetup.js – never point it at real data.
const env = {
  NODE_ENV: "test",
  DB_HOST: process.env.TEST_DB_HOST || "localhost",
  DB_PORT: process.env.TEST_DB_PORT || "3306",
  DB_USER: process.env.TEST_DB_USER || "root",
  DB_PASSWORD: process.env.TEST_DB_PASSWORD || "",
  DB_NAME: process.env.TEST_DB_NAME || "ctf_test",
  SESSION_SECRET: "test-secret-test-secret-test-secret-123",
  MAIL_DISABLED: "true",
  EMAIL_VERIFICATION: "true",
  SEED_DEMO_DATA: "false",
  APP_URL: "http://localhost:3000",
  UPLOAD_DIR: process.env.TEST_UPLOAD_DIR || "../.test-uploads",
};

// Also applied to this process, so globalSetup (and dotenv, which never overrides) sees the test values.
Object.assign(process.env, env);

export default defineConfig({
  test: {
    env,
    globals: true,
    globalSetup: "./test/globalSetup.js",
    fileParallelism: false,
    testTimeout: 20000,
    hookTimeout: 60000,
  },
});
