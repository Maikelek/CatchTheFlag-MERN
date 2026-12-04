import { ZodError } from "zod";
import { fieldErrors } from "@ctf/shared";
import { logger } from "./logger.js";

export class AppError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export const badRequest = (code, message, extra) => new AppError(400, code, message, extra);
export const unauthenticated = (message = "You must be logged in") => new AppError(401, "UNAUTHENTICATED", message);
export const forbidden = (message = "You are not allowed to do this", code = "FORBIDDEN") => new AppError(403, code, message);
export const notFound = (what = "Resource") => new AppError(404, "NOT_FOUND", `${what} not found`);
export const conflict = (code, message, extra) => new AppError(409, code, message, extra);
export const unprocessable = (code, message, extra) => new AppError(422, code, message, extra);

const send = (res, status, code, message, extra = {}) => res.status(status).json({ error: { code, message, ...extra } });

export const notFoundHandler = (req, res) => send(res, 404, "NOT_FOUND", "Endpoint not found");

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) return send(res, err.status, err.code, err.message, err.extra);
  if (err instanceof ZodError) {
    const fields = fieldErrors(err);
    return send(res, 422, "VALIDATION_ERROR", "Some fields are invalid", { field: Object.keys(fields)[0], fields });
  }
  if (err.type === "entity.parse.failed") return send(res, 400, "INVALID_JSON", "Invalid JSON");
  if (err.type === "entity.too.large") return send(res, 413, "PAYLOAD_TOO_LARGE", "Request too large");

  (req.log || logger).error({ err }, "Unhandled error");
  return send(res, 500, "INTERNAL_ERROR", "Something went wrong, try again later");
}

/** Wraps an async handler so rejections reach the error handler. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Parses `req[source]` with a zod schema (throws ZodError -> 422). */
export const parse = (schema, data) => schema.parse(data ?? {});
