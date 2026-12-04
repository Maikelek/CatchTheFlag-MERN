import axios from "axios";

/** Normalised API error: `status`, stable `code`, optional `field` and per-field `fields` codes. */
export class ApiError extends Error {
  constructor({ status = 0, code = "NETWORK_ERROR", message = "", field, fields } = {}) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.field = field;
    this.fields = fields || (field ? { [field]: code } : {});
  }
}

export function toApiError(error) {
  if (error instanceof ApiError) return error;
  const res = error?.response;
  if (res?.data?.error) return new ApiError({ status: res.status, ...res.data.error });
  if (res) return new ApiError({ status: res.status, code: res.status >= 500 ? "INTERNAL_ERROR" : "UNKNOWN_ERROR" });
  return new ApiError({ code: "NETWORK_ERROR" });
}

export const api = axios.create({
  baseURL: "/api/v1",
  withCredentials: true,
  timeout: 30000,
  // Required by the backend for every state-changing request (CSRF defence).
  headers: { "X-Requested-With": "XMLHttpRequest" },
});

let onUnauthenticated = () => {};
/** Called when any request (other than /auth/*) gets 401 – the session expired. */
export const setUnauthenticatedHandler = (fn) => {
  onUnauthenticated = fn;
};

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const apiError = toApiError(error);
    const url = error?.config?.url || "";
    if (apiError.status === 401 && !url.startsWith("/auth/")) onUnauthenticated();
    return Promise.reject(apiError);
  }
);

export const data = (promise) => promise.then((r) => r.data);
