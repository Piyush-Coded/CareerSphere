import { describe, expect, it } from "vitest";
import { canWithdraw, primaryResumeId, studentNotificationLink } from "./utils";

describe("canWithdraw", () => {
  it("allows withdrawal only while the application is active", () => {
    expect(canWithdraw("applied")).toBe(true);
    expect(canWithdraw("screening")).toBe(true);
    expect(canWithdraw("interview")).toBe(true);
    expect(canWithdraw("offer")).toBe(true);
    expect(canWithdraw("hired")).toBe(false);
    expect(canWithdraw("rejected")).toBe(false);
    expect(canWithdraw("withdrawn")).toBe(false);
  });
});

describe("studentNotificationLink", () => {
  it("rewrites backend application links to the student route", () => {
    expect(studentNotificationLink("/applications")).toBe("/student/applications");
    expect(studentNotificationLink("/applications/abc")).toBe("/student/applications/abc");
  });

  it("keeps student links and drops recruiter destinations", () => {
    expect(studentNotificationLink("/student/jobs/xyz")).toBe("/student/jobs/xyz");
    expect(studentNotificationLink("/recruiter/applicants?job=1")).toBeNull();
    expect(studentNotificationLink(null)).toBeNull();
  });
});

describe("primaryResumeId", () => {
  it("prefers the primary resume", () => {
    expect(
      primaryResumeId([
        { id: "one", is_primary: false },
        { id: "two", is_primary: true },
      ]),
    ).toBe("two");
  });

  it("falls back to the first resume or an empty string", () => {
    expect(primaryResumeId([{ id: "one", is_primary: false }])).toBe("one");
    expect(primaryResumeId([])).toBe("");
  });
});
