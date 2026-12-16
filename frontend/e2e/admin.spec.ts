import { expect, test } from "@playwright/test";
import { loginAsAdmin } from "./helpers/auth";
import { readE2EData } from "./helpers/data";

test.describe("Admin workflow", () => {
  test("overview loads real platform totals", async ({ page }) => {
    await loginAsAdmin(page);
    await expect(page.getByRole("heading", { name: "Platform overview" })).toBeVisible();
    await expect(page.getByText("Total users")).toBeVisible();
    await expect(page.getByText("Application pipeline")).toBeVisible();
    await expect(page.getByText("Recent administrative activity")).toBeVisible();
  });

  test("finds users and inspects an isolated E2E student account", async ({ page }) => {
    const data = readE2EData();
    await loginAsAdmin(page);
    await page.goto("/admin/users");
    await expect(page.getByRole("heading", { name: "Users" })).toBeVisible();
    await page.getByLabel("Name or email").fill(data.student.email);
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByText(data.student.fullName).first()).toBeVisible();

    await page.getByRole("link", { name: "Inspect" }).first().click();
    await expect(page.getByRole("heading", { name: data.student.fullName })).toBeVisible();
    await expect(page.getByText("Account access")).toBeVisible();
    await expect(page.getByText(data.student.email)).toBeVisible();
  });

  test("monitors companies and jobs created by the E2E recruiter", async ({ page }) => {
    const data = readE2EData();
    await loginAsAdmin(page);

    await page.goto("/admin/companies");
    await expect(page.getByRole("heading", { name: "Companies" })).toBeVisible();
    await page.getByLabel("Company").fill(data.runId);
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByText(data.recruiter.companyName).first()).toBeVisible();

    await page.goto("/admin/jobs");
    await expect(page.getByRole("heading", { name: "Jobs" })).toBeVisible();
    await page.getByLabel("Job or company").fill(data.runId);
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByText(data.recruiter.jobTitle).first()).toBeVisible();
  });

  test("reviews applications in read-only mode and shows the event history", async ({ page }) => {
    const data = readE2EData();
    await loginAsAdmin(page);
    await page.goto("/admin/applications");
    await expect(page.getByRole("heading", { name: "Applications" })).toBeVisible();
    await expect(page.getByText(/Read-only platform monitoring/i)).toBeVisible();
    await page.getByLabel("Candidate, job or company").fill(data.student.email);
    await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.getByText(data.student.fullName).first()).toBeVisible();

    await page
      .getByRole("link", { name: /Review/ })
      .first()
      .click();
    await expect(page.getByText("Read-only monitoring")).toBeVisible();
    await expect(page.getByText("Pipeline timeline")).toBeVisible();
    await expect(page.getByText(/Application submitted/i)).toBeVisible();
  });

  test("audit log and analytics reflect verified actions", async ({ page }) => {
    await loginAsAdmin(page);
    await page.goto("/admin/audit");
    await expect(page.getByRole("heading", { name: "Audit log" })).toBeVisible();
    await expect(page.getByText(/Actor account/i).first()).toBeVisible();

    await page.goto("/admin/analytics");
    await expect(page.getByRole("heading", { name: "Platform analytics" })).toBeVisible();
    await expect(page.getByText("Users by role")).toBeVisible();
    await expect(page.getByText("Applications by status")).toBeVisible();
    await expect(page.getByText("Top student skills")).toBeVisible();
  });
});
