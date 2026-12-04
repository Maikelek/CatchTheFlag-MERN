// OpenAPI 3.1 description of /api/v1, served at /api/docs (Swagger UI) and /api/docs/openapi.json.
// Request bodies are generated from the shared zod schemas, so they always match the validation.
import {
  adminUserCreateSchema,
  adminUserUpdateSchema,
  answerSchema,
  forgotPasswordSchema,
  levelOrderSchema,
  levelSchema,
  loginSchema,
  profileSchema,
  publishSchema,
  registerSchema,
  resetPasswordSchema,
  tokenSchema,
} from "@ctf/shared";
import { z } from "zod";

const json = (schema) => {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, { io: "input", unrepresentable: "any", target: "draft-2020-12" });
  return rest;
};
const body = (schema, required = true) => ({ required, content: { "application/json": { schema: json(schema) } } });
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const ok = (description, schema) => ({ description, ...(schema ? { content: { "application/json": { schema } } } : {}) });
const errors = (...codes) => Object.fromEntries(codes.map((c) => [String(c), { $ref: `#/components/responses/${ERROR_RESPONSES[c]}` }]));
const ERROR_RESPONSES = {
  400: "BadRequest",
  401: "Unauthenticated",
  403: "Forbidden",
  404: "NotFound",
  409: "Conflict",
  413: "PayloadTooLarge",
  422: "ValidationError",
  429: "RateLimited",
};
const idParam = (name = "id") => ({ name, in: "path", required: true, schema: { type: "integer", minimum: 1 } });
const pageParams = [
  { name: "page", in: "query", schema: { type: "integer", minimum: 1, default: 1 } },
  { name: "pageSize", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
];
const PUBLIC = { security: [] };
const PLAYER = { security: [{ session: [], ajax: [] }] };
const ADMIN = { ...PLAYER, tags: ["admin"] };

const errorResponse = (description, example) => ({
  description,
  content: { "application/json": { schema: ref("Error"), example: { error: example } } },
});

export function buildOpenApi({ appName = "Catch The Flag" } = {}) {
  return {
    openapi: "3.1.0",
    info: {
      title: `${appName} API`,
      version: "1.0.0",
      description: [
        "Session-cookie API of the CTF game.",
        "",
        "* Log in with `POST /auth/login`; the browser keeps the `ctf.sid` cookie.",
        "* Every non-GET request must carry `X-Requested-With: XMLHttpRequest` (CSRF protection).",
        '* Errors always look like `{ "error": { "code", "message", "field?", "fields?" } }`; `code` is stable, `message` is for developers.',
      ].join("\n"),
    },
    servers: [{ url: "/api/v1" }],
    security: [{ session: [], ajax: [] }],
    tags: [{ name: "auth" }, { name: "game" }, { name: "profile" }, { name: "admin" }],
    paths: {
      "/health": {
        get: { ...PUBLIC, tags: ["auth"], summary: "Liveness and DB check", responses: { 200: ok("Healthy"), 503: ok("DB down") } },
      },

      "/auth/login": {
        post: {
          ...PUBLIC,
          tags: ["auth"],
          summary: "Log in",
          requestBody: body(loginSchema),
          responses: { 200: ok("Logged in", { type: "object", properties: { user: ref("User") } }), ...errors(401, 403, 422, 429) },
        },
      },
      "/auth/logout": { post: { ...PUBLIC, tags: ["auth"], summary: "Log out", responses: { 204: ok("Logged out") } } },
      "/auth/me": {
        get: {
          ...PUBLIC,
          tags: ["auth"],
          summary: "Current user (null when logged out)",
          responses: { 200: ok("Current user", { type: "object", properties: { user: { oneOf: [ref("User"), { type: "null" }] } } }) },
        },
      },
      "/auth/register": {
        post: {
          ...PUBLIC,
          tags: ["auth"],
          summary: "Create a player account",
          description: "With EMAIL_VERIFICATION on, a confirmation e-mail is sent and the user is not logged in.",
          requestBody: body(registerSchema),
          responses: {
            201: ok("Created", {
              type: "object",
              properties: { verificationRequired: { type: "boolean" }, user: ref("User") },
            }),
            ...errors(409, 422, 429),
          },
        },
      },
      "/auth/verify-email": {
        post: {
          ...PUBLIC,
          tags: ["auth"],
          summary: "Confirm e-mail with the token from the e-mail",
          requestBody: body(tokenSchema),
          responses: { 200: ok("Confirmed"), ...errors(400, 422, 429) },
        },
      },
      "/auth/resend-verification": {
        post: {
          ...PUBLIC,
          tags: ["auth"],
          summary: "Send the confirmation e-mail again",
          requestBody: body(forgotPasswordSchema),
          responses: { 202: ok("Accepted (always, to avoid account enumeration)"), ...errors(422, 429) },
        },
      },
      "/auth/forgot-password": {
        post: {
          ...PUBLIC,
          tags: ["auth"],
          summary: "Send a password reset link (valid 30 minutes)",
          requestBody: body(forgotPasswordSchema),
          responses: { 202: ok("Accepted (always)"), ...errors(422, 429) },
        },
      },
      "/auth/reset-password": {
        post: {
          ...PUBLIC,
          tags: ["auth"],
          summary: "Set a new password with a reset token",
          requestBody: body(resetPasswordSchema),
          responses: { 200: ok("Password changed, other sessions logged out"), ...errors(400, 422, 429) },
        },
      },

      "/levels": {
        get: {
          ...PLAYER,
          tags: ["game"],
          summary: "Published levels in order",
          responses: {
            200: ok("Levels", { type: "object", properties: { items: { type: "array", items: ref("LevelSummary") } } }),
            ...errors(401),
          },
        },
      },
      "/levels/{id}": {
        get: {
          ...PLAYER,
          tags: ["game"],
          summary: "Level detail (admins also see unpublished levels)",
          parameters: [idParam()],
          responses: { 200: ok("Level", ref("Level")), ...errors(401, 404) },
        },
      },
      "/levels/{id}/answer": {
        post: {
          ...PLAYER,
          tags: ["game"],
          summary: "Submit a flag",
          description: "A wrong flag is not an error: the response is `200 { correct: false }`.",
          parameters: [idParam()],
          requestBody: body(answerSchema),
          responses: { 200: ok("Result", ref("AnswerResult")), ...errors(401, 404, 409, 422, 429) },
        },
      },
      "/levels/{id}/hint": {
        post: {
          ...PLAYER,
          tags: ["game"],
          summary: "Unlock the hint (costs hint_penalty points of this level)",
          parameters: [idParam()],
          responses: { 200: ok("Hint", { type: "object", properties: { hint: { type: "string" } } }), ...errors(401, 404) },
        },
      },
      "/levels/{id}/files/{fileId}": {
        get: {
          ...PLAYER,
          tags: ["game"],
          summary: "Download a level file",
          parameters: [idParam(), idParam("fileId")],
          responses: {
            200: { description: "File", content: { "application/octet-stream": { schema: { type: "string", format: "binary" } } } },
            ...errors(401, 404),
          },
        },
      },
      "/leaderboard": {
        get: {
          ...PLAYER,
          tags: ["game"],
          summary: "Ranking (ties: earlier last solve wins)",
          parameters: pageParams,
          responses: { 200: ok("Page of players", ref("LeaderboardPage")), ...errors(401) },
        },
      },
      "/players/{id}": {
        get: {
          ...PLAYER,
          tags: ["game"],
          summary: "Public player page with solves and score history",
          parameters: [idParam()],
          responses: { 200: ok("Player"), ...errors(401, 404) },
        },
      },

      "/profile": {
        get: { ...PLAYER, tags: ["profile"], summary: "Own profile", responses: { 200: ok("Profile"), ...errors(401) } },
        put: {
          ...PLAYER,
          tags: ["profile"],
          summary: "Update own profile",
          description: "Changing e-mail or password needs `currentPass`; a password change logs out all other sessions.",
          requestBody: body(profileSchema),
          responses: { 200: ok("Saved"), ...errors(401, 409, 422, 429) },
        },
      },

      "/admin/stats": { get: { ...ADMIN, summary: "Dashboard numbers", responses: { 200: ok("Stats"), ...errors(401, 403) } } },
      "/admin/export/results.csv": {
        get: {
          ...ADMIN,
          summary: "Results as CSV",
          responses: { 200: { description: "CSV", content: { "text/csv": { schema: { type: "string" } } } }, ...errors(401, 403) },
        },
      },
      "/admin/audit": {
        get: {
          ...ADMIN,
          summary: "Audit log of admin actions",
          parameters: pageParams,
          responses: { 200: ok("Page of entries"), ...errors(401, 403) },
        },
      },
      "/admin/levels": {
        get: { ...ADMIN, summary: "All levels with stats", responses: { 200: ok("Levels"), ...errors(401, 403) } },
        post: {
          ...ADMIN,
          summary: "Create a level",
          requestBody: body(levelSchema),
          responses: { 201: ok("Created"), ...errors(401, 403, 409, 422) },
        },
      },
      "/admin/levels/order": {
        put: {
          ...ADMIN,
          summary: "Reorder levels (all ids in the new order)",
          requestBody: body(levelOrderSchema),
          responses: { 204: ok("Saved"), ...errors(401, 403, 422) },
        },
      },
      "/admin/levels/{id}": {
        get: {
          ...ADMIN,
          summary: "Level incl. flag and files",
          parameters: [idParam()],
          responses: { 200: ok("Level"), ...errors(401, 403, 404) },
        },
        put: {
          ...ADMIN,
          summary: "Update a level",
          parameters: [idParam()],
          requestBody: body(levelSchema),
          responses: { 200: ok("Saved"), ...errors(401, 403, 404, 409, 422) },
        },
        delete: {
          ...ADMIN,
          summary: "Delete a level (its solves go too)",
          parameters: [idParam()],
          responses: { 204: ok("Deleted"), ...errors(401, 403, 404) },
        },
      },
      "/admin/levels/{id}/published": {
        put: {
          ...ADMIN,
          summary: "Publish / hide a level",
          parameters: [idParam()],
          requestBody: body(publishSchema),
          responses: { 200: ok("Saved"), ...errors(401, 403, 404, 422) },
        },
      },
      "/admin/levels/{id}/files": {
        post: {
          ...ADMIN,
          summary: "Upload a file for the level (multipart field `file`)",
          parameters: [idParam()],
          requestBody: {
            required: true,
            content: {
              "multipart/form-data": {
                schema: { type: "object", properties: { file: { type: "string", format: "binary" } }, required: ["file"] },
              },
            },
          },
          responses: { 201: ok("Uploaded"), ...errors(400, 401, 403, 404, 413) },
        },
      },
      "/admin/levels/{id}/files/{fileId}": {
        delete: {
          ...ADMIN,
          summary: "Delete a level file",
          parameters: [idParam(), idParam("fileId")],
          responses: { 204: ok("Deleted"), ...errors(401, 403, 404) },
        },
      },
      "/admin/users": {
        get: { ...ADMIN, summary: "All users with scores", responses: { 200: ok("Users"), ...errors(401, 403) } },
        post: {
          ...ADMIN,
          summary: "Create a user",
          requestBody: body(adminUserCreateSchema),
          responses: { 201: ok("Created"), ...errors(401, 403, 409, 422) },
        },
      },
      "/admin/users/{id}": {
        get: { ...ADMIN, summary: "User detail", parameters: [idParam()], responses: { 200: ok("User"), ...errors(401, 403, 404) } },
        put: {
          ...ADMIN,
          summary: "Update a user (empty password = keep)",
          description: "Setting a password forces the user to change it at the next login and logs out their sessions.",
          parameters: [idParam()],
          requestBody: body(adminUserUpdateSchema),
          responses: { 200: ok("Saved"), ...errors(401, 403, 404, 409, 422) },
        },
        delete: {
          ...ADMIN,
          summary: "Delete a user",
          parameters: [idParam()],
          responses: { 204: ok("Deleted"), ...errors(401, 403, 404, 409) },
        },
      },
    },
    components: {
      securitySchemes: {
        session: { type: "apiKey", in: "cookie", name: "ctf.sid", description: "Session cookie set by POST /auth/login." },
        ajax: {
          type: "apiKey",
          in: "header",
          name: "X-Requested-With",
          description: "Must be `XMLHttpRequest` on every non-GET request (CSRF protection).",
        },
      },
      schemas: {
        Error: {
          type: "object",
          required: ["error"],
          properties: {
            error: {
              type: "object",
              required: ["code", "message"],
              properties: {
                code: { type: "string", examples: ["VALIDATION_ERROR"] },
                message: { type: "string" },
                field: { type: "string" },
                fields: { type: "object", additionalProperties: { type: "string" } },
              },
            },
          },
        },
        User: {
          type: "object",
          properties: {
            id: { type: "integer" },
            name: { type: "string" },
            email: { type: "string" },
            role: { enum: ["player", "admin"] },
            mustChangePassword: { type: "boolean" },
          },
        },
        LevelSummary: {
          type: "object",
          properties: {
            id: { type: "integer" },
            title: { type: "string" },
            category: { type: "string" },
            difficulty: { type: "string" },
            points: { type: "integer" },
            solved: { type: "boolean" },
            solves: { type: "integer" },
          },
        },
        Level: {
          allOf: [
            ref("LevelSummary"),
            {
              type: "object",
              properties: {
                description: { type: ["string", "null"] },
                picture: { type: ["string", "null"] },
                link: { type: ["string", "null"] },
                hasHint: { type: "boolean" },
                hintPenalty: { type: "integer" },
                hint: { type: ["string", "null"], description: "Only after the hint was unlocked." },
                firstBlood: { type: ["object", "null"] },
                files: { type: "array", items: { type: "object" } },
              },
            },
          ],
        },
        AnswerResult: {
          type: "object",
          properties: {
            correct: { type: "boolean" },
            points: { type: "integer" },
            score: { type: "integer" },
            firstBlood: { type: "boolean" },
            nextLevelId: { type: ["integer", "null"] },
          },
        },
        LeaderboardPage: {
          type: "object",
          properties: {
            items: { type: "array", items: { type: "object" } },
            page: { type: "integer" },
            pageSize: { type: "integer" },
            total: { type: "integer" },
          },
        },
      },
      responses: {
        BadRequest: errorResponse("Bad request", { code: "INVALID_JSON", message: "Invalid JSON body" }),
        Unauthenticated: errorResponse("Not logged in", { code: "UNAUTHENTICATED", message: "Login required" }),
        Forbidden: errorResponse("Not allowed", { code: "FORBIDDEN", message: "Admins only" }),
        NotFound: errorResponse("Not found", { code: "NOT_FOUND", message: "Level not found" }),
        Conflict: errorResponse("Conflict", { code: "EMAIL_TAKEN", message: "E-mail already used", field: "email" }),
        PayloadTooLarge: errorResponse("Too large", { code: "PAYLOAD_TOO_LARGE", message: "Request too large" }),
        ValidationError: errorResponse("Invalid input", {
          code: "VALIDATION_ERROR",
          message: "Invalid input",
          field: "email",
          fields: { email: "invalid_email" },
        }),
        RateLimited: errorResponse("Too many requests", { code: "RATE_LIMITED", message: "Too many requests, try again later" }),
      },
    },
  };
}
