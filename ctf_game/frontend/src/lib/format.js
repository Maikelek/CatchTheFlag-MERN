import i18n from "../i18n";

export const formatDate = (value) => {
  if (!value) return "";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString(i18n.resolvedLanguage || "sk", { dateStyle: "medium", timeStyle: "short" });
};

/** Translates an ApiError (or any error) into a user-facing message. */
export const errorText = (t, error) => {
  const code = error?.code;
  return code && i18n.exists(`errors.${code}`) ? t(`errors.${code}`) : t("errors.generic");
};

export const fieldErrorText = (t, code) => (code ? t(`validation.${code}`, { defaultValue: t("validation.invalid") }) : undefined);

export const randomItem = (items) => (Array.isArray(items) ? items[Math.floor(Math.random() * items.length)] : items);
