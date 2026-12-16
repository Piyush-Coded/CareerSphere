import { expect, test } from "@playwright/test";

test.describe("Public website", () => {
  test("renders the marketing home with real role entry points", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /From first application to final offer/i }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /For students/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /Sign in/i }).first()).toBeVisible();
  });

  test("navigates public pages without authentication", async ({ page }) => {
    for (const [path, heading] of [
      ["/features", /One cohesive platform, no disconnected tools/i],
      ["/how-it-works", /A transparent process, from start to offer/i],
      ["/for-students", /Present yourself clearly. Apply with intent/i],
      ["/for-recruiters", /Hire from a pipeline, not a pile of tabs/i],
      ["/about", /A career platform built on visible progress/i],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: heading }).first()).toBeVisible();
    }
  });

  test("exposes student and recruiter registration paths", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("link", { name: /For students/i })
      .first()
      .click();
    await expect(page).toHaveURL(/\/for-students/);
    await page.goto("/register/student");
    await expect(page.getByRole("heading", { name: /Create your student account/i })).toBeVisible();
    await page.goto("/register/recruiter");
    await expect(
      page.getByRole("heading", { name: /Create your recruiter account/i }),
    ).toBeVisible();
  });

  test("shows a useful not-found page for unknown routes", async ({ page }) => {
    await page.goto("/does-not-exist");
    await expect(page.getByRole("heading", { name: /Page not found/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Return home/i })).toBeVisible();
  });
});
