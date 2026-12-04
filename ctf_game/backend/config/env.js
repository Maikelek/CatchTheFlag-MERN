import "dotenv/config";
import { z } from "zod";

/*
 * All configuration is read and validated here once; the rest of the code imports `env`.
 * Legacy names (HOST, DEV, PASSWORD, DATABASE, EMAIL_ADDRESS, EMAIL_PASSWORD) are still accepted
 * with a deprecation warning.
 */
const LEGACY = {
  DB_HOST: "HOST",
  DB_USER: "DEV",
  DB_PASSWORD: "PASSWORD",
  DB_NAME: "DATABASE",
  SMTP_USER: "EMAIL_ADDRESS",
  SMTP_PASS: "EMAIL_PASSWORD",
};

const bool = (fallback) =>
  z
    .enum(["true", "false", "1", "0", ""])
    .optional()
    .transform((v) => (v === undefined || v === "" ? fallback : v === "true" || v === "1"));

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().int().min(1).max(65535).default(1245),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).optional(),

    DB_HOST: z.string().min(1).default("localhost"),
    DB_PORT: z.coerce.number().int().default(3306),
    DB_USER: z.string().min(1, "DB_USER is required"),
    DB_PASSWORD: z.string().default(""),
    DB_NAME: z.string().min(1, "DB_NAME is required"),
    DB_CONNECTION_LIMIT: z.coerce.number().int().min(1).default(10),

    SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters long"),
    COOKIE_SECURE: bool(undefined),
    TRUST_PROXY: z.string().optional().default(""),
    CORS_ORIGIN: z.string().optional().default(""),

    APP_NAME: z.string().min(1).default("Catch The Flag"),
    APP_URL: z.string().url().default("http://localhost:3000"),

    MAIL_DISABLED: bool(false),
    SMTP_HOST: z.string().optional().default(""),
    SMTP_PORT: z.coerce.number().int().optional(),
    SMTP_SECURE: bool(undefined),
    SMTP_USER: z.string().optional().default(""),
    SMTP_PASS: z.string().optional().default(""),
    MAIL_FROM: z.string().optional().default(""),

    EMAIL_VERIFICATION: bool(true),
    SEED_DEMO_DATA: bool(false),
    RUN_MIGRATIONS: bool(true),

    ADMIN_EMAIL: z.string().optional().default(""),
    ADMIN_PASSWORD: z.string().optional().default(""),
    ADMIN_NAME: z.string().optional().default("Admin"),

    API_DOCS: bool(true),

    UPLOAD_DIR: z.string().optional().default("uploads"),
    UPLOAD_MAX_MB: z.coerce.number().positive().default(20),
  })
  .transform((e) => ({
    ...e,
    isProduction: e.NODE_ENV === "production",
    isTest: e.NODE_ENV === "test",
    COOKIE_SECURE: e.COOKIE_SECURE ?? e.NODE_ENV === "production",
  }));

const deprecated = [];
const raw = { ...process.env };
for (const [name, legacy] of Object.entries(LEGACY)) {
  if (raw[name] === undefined && raw[legacy] !== undefined) {
    raw[name] = raw[legacy];
    deprecated.push(`${legacy} -> ${name}`);
  }
}
// Old setup used Gmail through EMAIL_ADDRESS/EMAIL_PASSWORD.
if (!raw.SMTP_HOST && raw.EMAIL_ADDRESS && raw.SMTP_USER === raw.EMAIL_ADDRESS) raw.SMTP_HOST = "smtp.gmail.com";

const parsed = schema.safeParse(raw);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
  console.error(`Invalid configuration (check your .env):\n${lines}`);
  process.exit(1);
}

export const env = parsed.data;
export const deprecatedEnv = deprecated;

export const dbConfig = () => ({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  charset: "utf8mb4",
  timezone: "Z",
  dateStrings: false,
});
