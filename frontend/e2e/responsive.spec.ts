import { expect, test } from "@playwright/test";
import {
  expectNoHorizontalOverflow,
  loginAsAdmin,
  loginAsRecruiter,
  loginAsStudent,
} from "./helpers/auth";

const MOBILE = { width: 390, height: 844 };
const TABLET = { width: 768, height: 1024 };

async function visit(page: import("@playwright/test").Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("main")).toBeVisible();
  await expectNoHorizontalOverflow(page);
}

test.describe("Responsive layout and polish", () => {
  test("public pages fit the mobile and tablet viewports", async ({ page }) => {
    for (const viewport of [MOBILE, TABLET]) {
      await page.setViewportSize(viewport);
      for (const path of ["/", "/features", "/for-students", "/for-recruiters"]) {
        await visit(page, path);
      }
    }
  });

  test("student workspace fits mobile and tablet with the sidebar collapsed", async ({ page }) => {
    await loginAsStudent(page);
    for (const viewport of [MOBILE, TABLET]) {
      await page.setViewportSize(viewport);
      for (const path of [
        "/student",
        "/student/recommendations",
        "/student/skill-gap",
        "/student/jobs",
        "/student/applications",
        "/student/resumes",
      ]) {
        await visit(page, path);
      }
      await expect(page.getByRole("button", { name: /open sidebar/i }).first()).toBeVisible();
    }
  });

  test("recruiter workspace fits mobile and tablet", async ({ page }) => {
    await loginAsRecruiter(page);
    for (const viewport of [MOBILE, TABLET]) {
      await page.setViewportSize(viewport);
      for (const path of [
        "/recruiter",
        "/recruiter/jobs",
        "/recruiter/applicants",
        "/recruiter/interviews",
        "/recruiter/profile",
      ]) {
        await visit(page, path);
      }
    }
  });

  test("admin workspace fits mobile and tablet", async ({ page }) => {
    await loginAsAdmin(page);
    for (const viewport of [MOBILE, TABLET]) {
      await page.setViewportSize(viewport);
      for (const path of [
        "/admin",
        "/admin/users",
        "/admin/companies",
        "/admin/jobs",
        "/admin/applications",
        "/admin/audit",
        "/admin/analytics",
      ]) {
        await visit(page, path);
      }
    }
  });

  test("desktop keeps primary navigation and content within the viewport", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await loginAsStudent(page);
    await expect(page.getByRole("navigation", { name: "student navigation" })).toBeVisible();
    await visit(page, "/student/recommendations");
    await visit(page, "/student/jobs");
    await visit(page, "/student/skill-gap");
  });
});
