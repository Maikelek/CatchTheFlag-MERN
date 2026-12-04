import { dbConfig, env } from "./config/env.js";
import { createApp } from "./app.js";
import { pool } from "./db.js";
import { logger } from "./lib/logger.js";
import { runStartupChecks } from "./lib/startupChecks.js";
import { migrate } from "./migrate.js";

process.on("unhandledRejection", (reason) => logger.error({ err: reason }, "Unhandled rejection"));

async function main() {
  if (env.RUN_MIGRATIONS) {
    const log = { info: (m) => logger.info(m), warn: (m) => logger.warn(m) };
    await migrate({ dbConfig: dbConfig(), log, seed: env.SEED_DEMO_DATA });
  }

  const app = createApp();
  const server = app.listen(env.PORT, () => logger.info(`Backend listening on port ${env.PORT}`));
  await runStartupChecks();

  let stopping = false;
  const shutdown = (signal) => {
    if (stopping) return;
    stopping = true;
    logger.info(`${signal} received, shutting down`);
    const force = setTimeout(() => process.exit(1), 10_000).unref();
    server.close(async () => {
      try {
        await app.locals.sessionStore.close().catch(() => {});
        await pool.end();
      } finally {
        clearTimeout(force);
        process.exit(0);
      }
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

main().catch((err) => {
  logger.fatal({ err }, "Startup failed");
  process.exit(1);
});
