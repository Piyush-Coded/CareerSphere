import { expect, test } from "@playwright/test";
import { loginAsStudent } from "./helpers/auth";
import { readE2EData } from "./helpers/data";

test.describe("Student workflow", () => {
  test("dashboard, recommendations and skill gap use live backend data", async ({ page }) => {
    const data = readE2EData();
    await loginAsStudent(page);
    await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();

    await page.getByRole("link", { name: "Recommended", exact: true }).first().click();
    await expect(page.getByRole("heading", { name: "Recommended for you" })).toBeVisible();
    await expect(page.getByText(data.recruiter.secondJobTitle).first()).toBeVisible();

    const card = page.locator("article", { hasText: data.recruiter.secondJobTitle }).first();
    await expect(card).toContainText(/%/);
    await expect(card.getByText(/You already match/i)).toBeVisible();
    await card.getByRole("link", { name: "Skill gap" }).click();

    await expect(page.getByRole("heading", { name: /Skill gap ·/ })).toBeVisible();
    await expect(page.getByText("Learning plan")).toBeVisible();
    await expect(page.getByText(/readiness for this role/i)).toBeVisible();
    await expect(page.getByText(/matched/i).first()).toBeVisible();
  });

  test("uploads a resume and applies to a published job", async ({ page }) => {
    const data = readE2EData();
    await loginAsStudent(page);

    await page.goto("/student/resumes");
    await expect(page.getByRole("heading", { name: "Resumes" })).toBeVisible();
    await page.locator("#resume-file").setInputFiles({
      name: `e2e-upload-${data.runId}.txt`,
      mimeType: "text/plain",
      buffer: Buffer.from(
        "E2E Alpha\nFrontend Engineer\n\nSKILLS\nReact, TypeScript\n\nEXPERIENCE\nFrontend Engineer - Example Labs - 2022 - Present",
      ),
    });
    await page.getByRole("button", { name: "Upload resume" }).click();
    await expect(page.getByText(new RegExp(`e2e-upload-${data.runId}\\.txt`)).first()).toBeVisible({
      timeout: 20_000,
    });

    await page.goto(`/student/jobs/${data.recruiter.secondJobId}`);
    await expect(page.getByRole("heading", { name: data.recruiter.secondJobTitle })).toBeVisible();
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    await expect(
      page.getByRole("dialog").getByRole("heading", {
        name: `Apply to ${data.recruiter.secondJobTitle}`,
      }),
    ).toBeVisible();
    await page.getByLabel("Cover letter (optional)").fill("E2E application cover letter.");
    await page.getByRole("button", { name: "Submit application" }).click();

    await expect(page).toHaveURL(/\/student\/applications\/[0-9a-f-]+/);
    await expect(page.getByRole("heading", { name: data.recruiter.secondJobTitle })).toBeVisible();
    await expect(page.getByText("E2E application cover letter.")).toBeVisible();

    await page.goto("/student/applications");
    await expect(page.getByRole("heading", { name: "Applications" })).toBeVisible();
    await expect(page.getByText(data.recruiter.secondJobTitle).first()).toBeVisible();
  });

  test("application detail shows the real status timeline and recruiter action", async ({
    page,
  }) => {
    const data = readE2EData();
    await loginAsStudent(page);
    await page.goto(`/student/applications/${data.seededApplicationId}`);
    await expect(page.getByRole("heading", { name: data.recruiter.jobTitle })).toBeVisible();
    await expect(page.getByText("E2E cover letter", { exact: false })).toBeVisible();
    await expect(page.getByText("Status history")).toBeVisible();
    await expect(page.getByText("submitted", { exact: true })).toBeVisible();
  });
});
