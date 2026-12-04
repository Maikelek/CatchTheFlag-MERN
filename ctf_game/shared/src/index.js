import { z } from "zod";

/* ---------------- constants ---------------- */
export const ROLES = ["player", "admin"];
export const CATEGORIES = ["web", "social", "crypto", "forensics", "malware"];
export const DIFFICULTIES = ["easy", "medium", "hard"];

export const LIMITS = {
  NAME_MAX: 25,
  EMAIL_MAX: 100,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 72, // bcrypt only uses the first 72 bytes
  TITLE_MAX: 50,
  HINT_MAX: 2000,
  DESCRIPTION_MAX: 10000,
  FLAG_MAX: 100,
  ANSWER_MAX: 200,
  URL_MAX: 255,
  POINTS_MAX: 100000,
  BONUS_MAX: 1000000,
};

/** Stable error codes returned by the API as `{ error: { code, message } }`. */
export const ERROR_CODES = [
  "VALIDATION_ERROR",
  "INVALID_JSON",
  "PAYLOAD_TOO_LARGE",
  "UNAUTHENTICATED",
  "FORBIDDEN",
  "CSRF_HEADER_MISSING",
  "NOT_FOUND",
  "INVALID_CREDENTIALS",
  "EMAIL_NOT_VERIFIED",
  "EMAIL_TAKEN",
  "TITLE_TAKEN",
  "CURRENT_PASSWORD_REQUIRED",
  "CURRENT_PASSWORD_WRONG",
  "INVALID_TOKEN",
  "ALREADY_SOLVED",
  "CANNOT_DELETE_SELF",
  "CANNOT_DEMOTE_SELF",
  "RATE_LIMITED",
  "INTERNAL_ERROR",
];

/*
 * Field error messages are short codes (`required`, `too_long`, ...). The frontend translates them,
 * the API returns them in `error.fields`.
 */
const trimmed = () => z.string({ message: "required" }).trim();
const required = (max) => trimmed().min(1, { message: "required" }).max(max, { message: "too_long" });
const optionalText = (max) =>
  z
    .string({ message: "invalid" })
    .trim()
    .max(max, { message: "too_long" })
    .nullish()
    .transform((v) => (v ? v : null));

const email = () =>
  trimmed()
    .min(1, { message: "required" })
    .max(LIMITS.EMAIL_MAX, { message: "too_long" })
    .pipe(z.email({ message: "invalid_email" }));

const password = () =>
  z
    .string({ message: "required" })
    .min(1, { message: "required" })
    .min(LIMITS.PASSWORD_MIN, { message: "too_short" })
    .max(LIMITS.PASSWORD_MAX, { message: "too_long" });

const httpUrl = (max) =>
  z
    .string({ message: "invalid" })
    .trim()
    .max(max, { message: "too_long" })
    .refine(
      (v) => {
        if (!v) return true;
        try {
          const u = new URL(v);
          return u.protocol === "http:" || u.protocol === "https:";
        } catch {
          return false;
        }
      },
      { message: "invalid_url" }
    )
    .nullish()
    .transform((v) => (v ? v : null));

const intIn = (min, max) =>
  z.coerce
    .number({ message: "invalid_number" })
    .int({ message: "invalid_number" })
    .min(min, { message: "too_small" })
    .max(max, { message: "too_big" });

const bool = (fallback) =>
  z
    .union([z.boolean(), z.literal(0), z.literal(1), z.literal("0"), z.literal("1")])
    .optional()
    .transform((v) => (v === undefined ? fallback : v === true || v === 1 || v === "1"));

/* ---------------- auth ---------------- */
export const loginSchema = z.object({
  email: trimmed().min(1, { message: "required" }).max(LIMITS.EMAIL_MAX, { message: "too_long" }),
  password: z.string({ message: "required" }).min(1, { message: "required" }).max(200, { message: "too_long" }),
});

export const registerSchema = z
  .object({
    name: required(LIMITS.NAME_MAX),
    email: email(),
    password: password(),
    passwordRep: z.string({ message: "required" }).min(1, { message: "required" }),
  })
  .refine((d) => d.password === d.passwordRep, { message: "passwords_mismatch", path: ["passwordRep"] });

export const forgotPasswordSchema = z.object({ email: email() });

export const tokenSchema = z.object({
  token: z.string({ message: "required" }).regex(/^[a-f0-9]{64}$/, { message: "invalid" }),
});

export const resetPasswordSchema = z
  .object({
    token: z.string({ message: "required" }).regex(/^[a-f0-9]{64}$/, { message: "invalid" }),
    password: password(),
    passwordRep: z.string({ message: "required" }).min(1, { message: "required" }),
  })
  .refine((d) => d.password === d.passwordRep, { message: "passwords_mismatch", path: ["passwordRep"] });

/* ---------------- profile ---------------- */
export const profileSchema = z
  .object({
    name: required(LIMITS.NAME_MAX),
    email: email(),
    pass: z.string().max(LIMITS.PASSWORD_MAX, { message: "too_long" }).optional().default(""),
    passRep: z.string().optional().default(""),
    currentPass: z.string().max(200).optional().default(""),
  })
  .superRefine((d, ctx) => {
    if (!d.pass && !d.passRep) return;
    if (d.pass.length < LIMITS.PASSWORD_MIN) ctx.addIssue({ code: "custom", message: "too_short", path: ["pass"] });
    if (d.pass !== d.passRep) ctx.addIssue({ code: "custom", message: "passwords_mismatch", path: ["passRep"] });
  });

/* ---------------- game ---------------- */
export const answerSchema = z.object({
  answer: z.string({ message: "required" }).min(1, { message: "required" }).max(LIMITS.ANSWER_MAX, { message: "too_long" }),
});

export const idParamSchema = z.object({
  id: z
    .string()
    .regex(/^\d{1,10}$/, { message: "invalid" })
    .transform(Number)
    .refine((n) => n > 0, { message: "invalid" }),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).max(100000).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(25),
});

/* ---------------- admin ---------------- */
export const levelSchema = z.object({
  title: required(LIMITS.TITLE_MAX),
  description: optionalText(LIMITS.DESCRIPTION_MAX),
  hint: optionalText(LIMITS.HINT_MAX),
  flag: z.string({ message: "required" }).trim().min(1, { message: "required" }).max(LIMITS.FLAG_MAX, { message: "too_long" }),
  points: intIn(1, LIMITS.POINTS_MAX),
  link: httpUrl(LIMITS.URL_MAX),
  picture: httpUrl(LIMITS.URL_MAX),
  category: z.enum(CATEGORIES, { message: "invalid_choice" }),
  difficulty: z.enum(DIFFICULTIES, { message: "invalid_choice" }),
  hint_penalty: intIn(0, LIMITS.POINTS_MAX).optional().default(0),
  is_published: bool(true),
  flag_case_sensitive: bool(true),
});

export const levelOrderSchema = z.object({
  ids: z.array(z.number().int().positive()).min(1).max(10000),
});

export const publishSchema = z.object({ is_published: z.boolean({ message: "required" }) });

const adminUserBase = {
  name: required(LIMITS.NAME_MAX),
  email: email(),
  bonus_points: intIn(-LIMITS.BONUS_MAX, LIMITS.BONUS_MAX).optional().default(0),
  role: z.enum(ROLES, { message: "invalid_choice" }),
};

export const adminUserCreateSchema = z.object({ ...adminUserBase, password: password() });

export const adminUserUpdateSchema = z.object({
  ...adminUserBase,
  password: z
    .string()
    .optional()
    .default("")
    .refine((v) => v === "" || (v.length >= LIMITS.PASSWORD_MIN && v.length <= LIMITS.PASSWORD_MAX), {
      message: "too_short",
    }),
});

/** Converts a ZodError into `{ field: code }` (first issue per field). */
export function fieldErrors(zodError) {
  const out = {};
  for (const issue of zodError.issues) {
    const field = issue.path.join(".") || "_";
    if (out[field]) continue;
    const known = /^[a-z_]+$/.test(issue.message) ? issue.message : null;
    out[field] = known || (issue.code === "invalid_type" ? "required" : "invalid");
  }
  return out;
}
