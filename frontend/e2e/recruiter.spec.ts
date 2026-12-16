import { expect, test } from "@playwright/test";
import { loginAsRecruiter } from "./helpers/auth";
import { readE2EData } from "./helpers/data";

test.describe("Recruiter workflow", () => {
  test("dashboard and job management show the isolated E2E organisation", async ({ page }) => {
    const data = readE2EData();
    await loginAsRecruiter(page);
    await expect(page.getByRole("heading", { name: "Recruiter dashboard" })).toBeVisible();

    await page.goto("/recruiter/jobs");
    await expect(page.getByRole("heading", { name: "Job postings" })).toBeVisible();
    await page.getByLabel("Search titles").fill(data.runId);
    await page.getByRole("button", { name: "Search", exact: true }).click();
    await expect(page.getByText(data.recruiter.jobTitle).first()).toBeVisible();
    await expect(page.getByText(data.recruiter.secondJobTitle).first()).toBeVisible();
  });

  test("reviews an applicant, advances the pipeline and records the event", async ({ page }) => {
    await loginAsRecruiter(page);
    await page.goto("/recruiter/applicants");
    await expect(page.getByRole("heading", { name: "Applicants" })).toBeVisible();

    await page
      .getByRole("link", { name: /Review/ })
      .first()
      .click();
    await expect(page.getByRole("heading", { name: /E2E (Alpha|Beta)/ })).toBeVisible();
    await expect(page.getByText("Cover letter").first()).toBeVisible();

    await page.getByRole("button", { name: "Update status" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Move application forward" })).toBeVisible();
    await dialog.getByLabel("New status").selectOption("interview");
    await dialog.getByLabel("Note (optional)").fill("E2E pipeline verification note.");
    await dialog.getByRole("button", { name: "Update status" }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText("E2E pipeline verification note.")).toBeVisible();
    await expect(page.getByText("Interview", { exact: true }).first()).toBeVisible();
  });

  test("recruiter profile reflects the company created during setup", async ({ page }) => {
    const data = readE2EData();
    await loginAsRecruiter(page);
    await page.goto("/recruiter/profile");
    await expect(page.getByRole("heading", { name: "Recruiter profile" })).toBeVisible();
    await expect(page.getByText(data.recruiter.companyName).first()).toBeVisible();
  });
});
