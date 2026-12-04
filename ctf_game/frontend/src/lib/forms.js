import i18n from "../i18n";

/** Translates a field error code (zod code or API error code). */
export const fieldMessage = (t, code) => {
  if (!code) return undefined;
  if (i18n.exists(`validation.${code}`)) return t(`validation.${code}`);
  if (i18n.exists(`errors.${code}`)) return t(`errors.${code}`);
  return t("validation.invalid");
};

/** Puts per-field API errors onto react-hook-form fields. Returns true when at least one was applied. */
export function applyServerErrors(error, setError, knownFields) {
  let applied = false;
  const fields = { ...(error?.fields || {}) };
  if (error?.field && !fields[error.field]) fields[error.field] = error.code;
  for (const [field, code] of Object.entries(fields)) {
    if (knownFields && !knownFields.includes(field)) continue;
    // A conflict like EMAIL_TAKEN carries the API code, a 422 carries a zod code.
    setError(field, { type: "server", message: field === error.field && error.code !== "VALIDATION_ERROR" ? error.code : code });
    applied = true;
  }
  return applied;
}
