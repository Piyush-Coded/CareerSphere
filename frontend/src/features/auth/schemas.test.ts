import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "./schemas";

describe("auth schemas", () => {
  it("rejects malformed login input", () => {
    const result = loginSchema.safeParse({ email: "not-an-email", password: "" });
    expect(result.success).toBe(false);
  });

  it("enforces the backend password policy", () => {
    const weak = registerSchema.safeParse({
      full_name: "Test User",
      email: "test@example.com",
      password: "weakpass",
      confirm_password: "weakpass",
    });
    expect(weak.success).toBe(false);

    const strong = registerSchema.safeParse({
      full_name: "Test User",
      email: "test@example.com",
      password: "StrongPass1",
      confirm_password: "StrongPass1",
    });
    expect(strong.success).toBe(true);
  });

  it("rejects mismatched confirmation", () => {
    const result = registerSchema.safeParse({
      full_name: "Test User",
      email: "test@example.com",
      password: "StrongPass1",
      confirm_password: "StrongPass2",
    });
    expect(result.success).toBe(false);
  });
});
