import { expect, request, test } from "@playwright/test";
import {
  apiContextOptions,
  apiLogin,
  API_URL,
  apiUrl,
  loginAsAdmin,
  loginAsRecruiter,
  loginAsStudent,
  logout,
} from "./helpers/auth";
import { readE2EData } from "./helpers/data";

const XHR = { "X-Requested-With": "XMLHttpRequest" };

test.describe("Authorization and security regressions", () => {
  test("students and recruiters cannot open routes outside their role", async ({ page }) => {
    await loginAsStudent(page);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/unauthorized/);
    await page.goto("/recruiter/applicants");
    await expect(page).toHaveURL(/\/unauthorized/);

    await page.goto("/student");
    await logout(page);
    await loginAsRecruiter(page);
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/unauthorized/);
  });

  test("admin APIs reject student and recruiter tokens", async ({ request }) => {
    const data = readE2EData();
    for (const account of [data.student, data.recruiter]) {
      const token = await apiLogin(request, account.email, data.password);
      const response = await request.get(`${API_URL}/admin/stats`, {
        headers: { ...XHR, Authorization: `Bearer ${token}` },
      });
      expect(response.status(), `${account.email} admin access`).toBe(403);
    }
  });

  test("object-level isolation protects applications and resumes", async ({ request }) => {
    const data = readE2EData();
    const studentB = await apiLogin(request, data.studentB.email, data.password);
    const rival = await apiLogin(request, data.rival.email, data.password);
    const owner = await apiLogin(request, data.recruiter.email, data.password);
    const studentA = await apiLogin(request, data.student.email, data.password);

    const foreignApplication = await request.get(
      `${API_URL}/applications/${data.seededApplicationId}`,
      { headers: { ...XHR, Authorization: `Bearer ${studentB}` } },
    );
    expect([403, 404]).toContain(foreignApplication.status());

    const rivalApplication = await request.get(
      `${API_URL}/applications/${data.seededApplicationId}`,
      { headers: { ...XHR, Authorization: `Bearer ${rival}` } },
    );
    expect(rivalApplication.status()).toBe(403);

    const rivalList = await request.get(`${API_URL}/applications/recruiter`, {
      headers: { ...XHR, Authorization: `Bearer ${rival}` },
    });
    expect(rivalList.ok()).toBeTruthy();
    const rivalItems = (await rivalList.json()) as { items: Array<{ id: string }> };
    expect(rivalItems.items.some((item) => item.id === data.seededApplicationId)).toBeFalsy();

    for (const token of [studentB, rival]) {
      const download = await request.get(`${API_URL}/resumes/${data.resumeId}/download`, {
        headers: { ...XHR, Authorization: `Bearer ${token}` },
      });
      expect([403, 404]).toContain(download.status());
    }

    const ownerDownload = await request.get(`${API_URL}/resumes/${data.resumeId}/download`, {
      headers: { ...XHR, Authorization: `Bearer ${owner}` },
    });
    expect(ownerDownload.ok()).toBeTruthy();

    const ownDownload = await request.get(`${API_URL}/resumes/${data.resumeId}/download`, {
      headers: { ...XHR, Authorization: `Bearer ${studentA}` },
    });
    expect(ownDownload.ok()).toBeTruthy();
  });

  test("duplicate applications and invalid transitions are rejected", async ({ request }) => {
    const data = readE2EData();
    const student = await apiLogin(request, data.student.email, data.password);
    const recruiters = await apiLogin(request, data.recruiter.email, data.password);

    const duplicate = await request.post(`${API_URL}/applications`, {
      headers: { ...XHR, Authorization: `Bearer ${student}` },
      data: { job_id: data.recruiter.jobId, cover_letter: "duplicate" },
    });
    expect(duplicate.status()).toBe(409);

    const invalid = await request.patch(
      `${API_URL}/applications/${data.seededApplicationId}/status`,
      {
        headers: { ...XHR, Authorization: `Bearer ${recruiters}` },
        data: { status: "hired" },
      },
    );
    expect(invalid.status()).toBe(409);
  });

  test("cookie-authenticated endpoints require the CSRF header", async ({ request }) => {
    const response = await request.post(`${API_URL}/auth/refresh`);
    expect(response.status()).toBe(403);
  });

  test("refresh tokens rotate and reuse revokes the family", async () => {
    const data = readE2EData();
    const ctx = await request.newContext({ ...apiContextOptions() });
    const loginResponse = await ctx.post(apiUrl("auth/login"), {
      data: { email: data.studentB.email, password: data.password },
    });
    expect(loginResponse.ok()).toBeTruthy();
    const firstToken = ((await loginResponse.json()) as { access_token: string }).access_token;

    const staleCookies = (await ctx.storageState()).cookies;
    const refreshResponse = await ctx.post(apiUrl("auth/refresh"));
    expect(refreshResponse.ok()).toBeTruthy();
    const secondToken = ((await refreshResponse.json()) as { access_token: string }).access_token;
    expect(secondToken).not.toBe(firstToken);

    const replay = await request.newContext({
      ...apiContextOptions(),
      storageState: { cookies: staleCookies, origins: [] },
    });
    const replayResponse = await replay.post(apiUrl("auth/refresh"));
    expect(replayResponse.status()).toBe(401);

    await ctx.dispose();
    await replay.dispose();
  });

  test("deactivation revokes access and blocks sign-in immediately", async ({ request, page }) => {
    const data = readE2EData();
    const token = await apiLogin(request, data.studentB.email, data.password);

    await loginAsAdmin(page);
    await page.goto(`/admin/users`);
    await page.getByLabel("Name or email").fill(data.studentB.email);
    await page.getByRole("button", { name: "Filter" }).click();
    await page.getByRole("button", { name: "Deactivate" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Deactivate account" }).click();
    await expect(page.getByRole("button", { name: "Reactivate", exact: true }).first()).toBeVisible(
      {
        timeout: 15_000,
      },
    );

    const me = await request.get(`${API_URL}/auth/me`, {
      headers: { ...XHR, Authorization: `Bearer ${token}` },
    });
    expect([401, 403]).toContain(me.status());

    const login = await request.post(`${API_URL}/auth/login`, {
      headers: XHR,
      data: { email: data.studentB.email, password: data.password },
    });
    expect([403, 401]).toContain(login.status());
  });
});
