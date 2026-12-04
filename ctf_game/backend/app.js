import crypto from "node:crypto";
import cors from "cors";
import express from "express";
import MySQLStoreFactory from "express-mysql-session";
import session from "express-session";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import swaggerUi from "swagger-ui-express";
import { env } from "./config/env.js";
import { ping, pool } from "./db.js";
import { buildOpenApi } from "./docs/openapi.js";
import { errorHandler, notFoundHandler } from "./lib/errors.js";
import { logger } from "./lib/logger.js";
import { requireAjaxHeader } from "./middleware/csrf.js";
import { createApiRouter } from "./routes/api.js";

export const API_PREFIX = "/api/v1";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  if (env.TRUST_PROXY) app.set("trust proxy", Number(env.TRUST_PROXY) || env.TRUST_PROXY);

  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const incoming = req.headers["x-request-id"];
        const id = typeof incoming === "string" && /^[\w-]{1,64}$/.test(incoming) ? incoming : crypto.randomUUID();
        res.setHeader("X-Request-Id", id);
        return id;
      },
      autoLogging: { ignore: (req) => req.url === "/health" },
    })
  );
  app.use(helmet());

  // The frontend is served from the same origin (nginx / Vite proxy), so CORS is off by default.
  // CORS_ORIGIN can re-enable it for a separately hosted frontend.
  if (env.CORS_ORIGIN) {
    app.use(
      cors({
        origin: env.CORS_ORIGIN.split(",")
          .map((o) => o.trim())
          .filter(Boolean),
        methods: ["GET", "POST", "PUT", "DELETE"],
        allowedHeaders: ["Content-Type", "X-Requested-With"],
        credentials: true,
      })
    );
  }

  app.use(express.json({ limit: "64kb" }));

  const MySQLStore = MySQLStoreFactory(session);
  const store = new MySQLStore(
    {
      createDatabaseTable: false,
      clearExpired: !env.isTest,
      checkExpirationInterval: 15 * 60 * 1000,
      expiration: 24 * 60 * 60 * 1000,
    },
    pool
  );
  app.locals.sessionStore = store;

  app.use(
    session({
      name: "ctf.sid",
      secret: env.SESSION_SECRET,
      store,
      resave: false,
      saveUninitialized: false,
      rolling: true,
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: env.COOKIE_SECURE,
        maxAge: 24 * 60 * 60 * 1000,
      },
    })
  );

  const health = async (req, res) => {
    try {
      await ping();
      res.json({ status: "ok", db: "ok", uptime: Math.round(process.uptime()) });
    } catch {
      res.status(503).json({ status: "error", db: "unreachable" });
    }
  };
  app.get("/health", health);
  app.get(`${API_PREFIX}/health`, health);

  if (env.API_DOCS) {
    const spec = buildOpenApi({ appName: env.APP_NAME });
    app.get("/api/docs/openapi.json", (req, res) => res.json(spec));
    app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(spec, { customSiteTitle: `${env.APP_NAME} API` }));
  }

  app.use(API_PREFIX, requireAjaxHeader, createApiRouter());

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
