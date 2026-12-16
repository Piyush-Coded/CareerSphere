import { expect, test } from "@playwright/test";
import { login, loginAsStudent, logout } from "./helpers/auth";
import { readE2EData } from "./helpers/data";

test.describe("Authentication", () => {
  test("rejects invalid credentials with a visible error", async ({ page }) => {
    const data = readE2EData();
    await page.goto("/login");
    await page.getByLabel("Email").fill(data.student.email);
    await page.getByLabel("Password", { exact: true }).fill("WrongPass!2026");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toContainText(/invalid|incorrect|credentials/i);
    await expect(page).toHaveURL(/\/login/);
  });

  test("keeps a student session across reload and clears it on sign out", async ({ page }) => {
    await loginAsStudent(page);
    await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();

    await page.reload();
    await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();

    await logout(page);
    await page.goto("/student/applications");
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test("registers a new student and lands in the student workspace", async ({ page }) => {
    const email = `e2e.register.${Date.now()}@example.com`;
    await page.goto("/register/student");
    await page.getByLabel("Full name").fill("E2E Register User");
    await page.getByLabel("Work or personal email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill("E2eRegister!2026");
    await page.getByLabel("Confirm password").fill("E2eRegister!2026");
    await page.getByRole("button", { name: "Create account" }).click();

    await expect(page).toHaveURL(/\/student/);
    await expect(page.getByRole("heading", { name: /Welcome back/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Recommended" }).first()).toBeVisible();
  });

  test("rejects a second sign-in with wrong password for an existing account", async ({ page }) => {
    const data = readE2EData();
    await login(page, data.recruiter.email, data.password);
    await expect(page).toHaveURL(/\/recruiter/);
    await logout(page);
    await page.getByLabel("Email").fill(data.recruiter.email);
    await page.getByLabel("Password", { exact: true }).fill("NotThePassword!1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
  });
});
