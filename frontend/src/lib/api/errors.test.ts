import { describe, expect, it } from "vitest";
import { AxiosError } from "axios";
import { normalizeError, defaultMessageForStatus } from "./errors";

function axiosError(status: number, data: unknown) {
  return new AxiosError("Request failed", "ERR_BAD_RESPONSE", undefined, undefined, {
    status,
    statusText: "",
    data,
    headers: {},
    config: { headers: {} as never },
  });
}

describe("normalizeError", () => {
  it("extracts a string detail", () => {
    const result = normalizeError(axiosError(409, { detail: "Application already exists" }));
    expect(result.status).toBe(409);
    expect(result.message).toBe("Application already exists");
  });

  it("maps Pydantic validation errors to field messages", () => {
    const result = normalizeError(
      axiosError(422, {
        detail: [
          { loc: ["body", "email"], msg: "Enter a valid email address", type: "value_error" },
        ],
      }),
    );
    expect(result.status).toBe(422);
    expect(result.fieldErrors.email).toBe("Enter a valid email address");
  });

  it("falls back to a friendly message for unknown bodies", () => {
    const result = normalizeError(axiosError(500, {}));
    expect(result.message).toBe(defaultMessageForStatus(500));
  });
});
