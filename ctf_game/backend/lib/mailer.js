import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "./logger.js";

const TEMPLATE_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "templates");
const disabled = env.MAIL_DISABLED || !env.SMTP_HOST;

const transporter = disabled
  ? null
  : nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT || (env.SMTP_SECURE ? 465 : 587),
      secure: env.SMTP_SECURE ?? env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    });

/** Sent messages are kept here when mail is disabled (tests read them). */
export const outbox = [];

export function render(template, vars) {
  const raw = fs.readFileSync(path.join(TEMPLATE_DIR, `${template}.txt`), "utf8");
  const filled = raw.replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars[k] ?? ""));
  const [first, ...rest] = filled.split(/\r?\n/);
  const subject = first.replace(/^Subject:\s*/, "");
  return { subject, text: rest.join("\n").trim() + "\n" };
}

/** Fire-and-forget e-mail from a template in templates/. Never throws. */
export function sendMail(to, template, vars = {}) {
  const message = render(template, { appName: env.APP_NAME, appUrl: env.APP_URL, ...vars });
  if (disabled) {
    outbox.push({ to, template, ...message });
    if (outbox.length > 100) outbox.shift();
    logger.info({ template }, "[mail disabled] e-mail not sent");
    return;
  }
  transporter
    .sendMail({ from: env.MAIL_FROM || env.SMTP_USER, to, ...message })
    .catch((err) => logger.error({ err: err.message, template }, "E-mail could not be sent"));
}

export const appLink = (pathname, params) => {
  const url = new URL(pathname, env.APP_URL);
  for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, v);
  return url.toString();
};
