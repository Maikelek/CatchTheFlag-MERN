import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { env } from "../config/env.js";
import { AppError } from "./errors.js";

// A relative UPLOAD_DIR is relative to the backend folder, whatever the working directory is.
const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const uploadDir = path.resolve(backendDir, env.UPLOAD_DIR);
fs.mkdirSync(uploadDir, { recursive: true });

// Files are stored under random names; the original name only lives in the database.
export const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, crypto.randomUUID()),
  }),
  limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024, files: 1 },
});

export const fileUpload = (field) => (req, res, next) =>
  upload.single(field)(req, res, (err) => {
    if (!err) return next();
    if (err.code === "LIMIT_FILE_SIZE") return next(new AppError(413, "PAYLOAD_TOO_LARGE", `File is larger than ${env.UPLOAD_MAX_MB} MB`));
    return next(new AppError(400, "VALIDATION_ERROR", err.message, { field }));
  });

export const storedPath = (storedName) => path.join(uploadDir, path.basename(storedName));

export const removeStored = (storedName) => fs.promises.unlink(storedPath(storedName)).catch(() => {});

/** A safe file name for Content-Disposition. */
export const safeName = (name) =>
  String(name)
    .replace(/[^\w.\- ()]+/g, "_")
    .slice(0, 200) || "file";
