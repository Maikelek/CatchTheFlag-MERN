/** Returns the URL only when it is http(s); anything else (javascript:, data:, …) becomes null. */
export const safeUrl = (url) => {
  if (typeof url !== "string" || !url) return null;
  try {
    const parsed = new URL(url, window.location.origin);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.href : null;
  } catch {
    return null;
  }
};
