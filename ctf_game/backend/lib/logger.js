import pino from "pino";
import { env, deprecatedEnv } from "../config/env.js";

export const logger = pino({
  level: env.LOG_LEVEL || (env.isTest ? "silent" : env.isProduction ? "info" : "debug"),
  redact: ["req.headers.cookie", "req.headers.authorization", 'res.headers["set-cookie"]'],
});

if (deprecatedEnv.length) {
  logger.warn({ renamed: deprecatedEnv }, "Deprecated environment variable names are in use – please rename them");
}
