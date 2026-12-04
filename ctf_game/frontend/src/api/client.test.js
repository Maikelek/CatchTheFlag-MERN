import { ApiError, toApiError } from "./client";

describe("toApiError", () => {
  it("reads the uniform { error: { code, message, field } } body", () => {
    const err = toApiError({ response: { status: 409, data: { error: { code: "EMAIL_TAKEN", message: "x", field: "email" } } } });
    expect(err).toBeInstanceOf(ApiError);
    expect(err).toMatchObject({ status: 409, code: "EMAIL_TAKEN", field: "email", fields: { email: "EMAIL_TAKEN" } });
  });
  it("maps responses without a body by status", () => {
    expect(toApiError({ response: { status: 502 } }).code).toBe("INTERNAL_ERROR");
    expect(toApiError({ response: { status: 418 } }).code).toBe("UNKNOWN_ERROR");
  });
  it("treats a missing response as a network error", () => {
    expect(toApiError(new Error("offline"))).toMatchObject({ status: 0, code: "NETWORK_ERROR" });
  });
});
