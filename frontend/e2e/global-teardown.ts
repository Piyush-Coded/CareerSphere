import { request } from "@playwright/test";
import { apiContextOptions, apiUrl } from "./helpers/auth";
import { dataFilePath, readE2EData } from "./helpers/data";
import fs from "node:fs";

async function loginToken(email: string, password: string): Promise<string | null> {
  const ctx = await request.newContext({ ...apiContextOptions() });
  try {
    const response = await ctx.post(apiUrl("auth/login"), { data: { email, password } });
    if (!response.ok()) return null;
    return ((await response.json()) as { access_token: string }).access_token;
  } finally {
    await ctx.dispose();
  }
}

export default async function globalTeardown(): Promise<void> {
  if (process.env.E2E_KEEP_DATA === "1" || !fs.existsSync(dataFilePath())) return;
  const data = readE2EData();

  // Close E2E jobs (jobs with applications cannot be deleted), then remove empty companies.
  for (const recruiter of [data.recruiter, data.rival]) {
    const token = await loginToken(recruiter.email, data.password);
    if (!token) continue;
    const ctx = await request.newContext({ ...apiContextOptions(token) });
    try {
      const jobs = (await (
        await ctx.get(apiUrl("jobs/mine"), { params: { page: 1, size: 100 } })
      ).json()) as { items: Array<{ id: string; status: string }> };
      for (const job of jobs.items) {
        if (job.status !== "closed") {
          await ctx.patch(apiUrl(`jobs/${job.id}/status`), { data: { status: "closed" } });
        }
      }
      const mine = (await (await ctx.get(apiUrl("companies/mine"))).json()) as Array<{
        id: string;
      }>;
      for (const company of mine) {
        const jobsForCompany = (await (
          await ctx.get(apiUrl("jobs/mine"), {
            params: { company_id: company.id, page: 1, size: 100 },
          })
        ).json()) as { items: Array<{ id: string }> };
        if (jobsForCompany.items.length === 0) {
          await ctx.delete(apiUrl(`companies/${company.id}`));
        }
      }
    } finally {
      await ctx.dispose();
    }
  }

  // Deactivate disposable E2E accounts so they cannot access protected routes after the run.
  const adminEmail = process.env.E2E_ADMIN_EMAIL ?? "admin@careersphere.dev";
  const adminPassword = process.env.E2E_ADMIN_PASSWORD ?? "DemoPass123!";
  const adminToken = await loginToken(adminEmail, adminPassword);
  if (!adminToken) return;
  const admin = await request.newContext({ ...apiContextOptions(adminToken) });
  try {
    for (const account of [data.student, data.studentB, data.recruiter, data.rival]) {
      await admin.patch(apiUrl(`admin/users/${account.id}`), { data: { is_active: false } });
    }
  } finally {
    await admin.dispose();
  }
}
