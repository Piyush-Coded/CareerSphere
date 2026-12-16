import { request, type APIRequestContext } from "@playwright/test";
import { apiContextOptions, API_URL, apiUrl } from "./helpers/auth";
import { writeE2EData, type E2EAccount, type E2EData } from "./helpers/data";

const RUN_ID = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)
  .toString(36)
  .padStart(3, "0")}`;
const PASSWORD = "E2ePass!2026";

type Json = Record<string, unknown>;

async function expectOk(response: Awaited<ReturnType<APIRequestContext["post"]>>, label: string) {
  if (!response.ok()) {
    throw new Error(`${label} failed (${response.status()}): ${await response.text()}`);
  }
  return (await response.json()) as Json;
}

async function register(
  ctx: APIRequestContext,
  role: "student" | "recruiter",
  key: string,
  fullName: string,
): Promise<{ account: E2EAccount; token: string }> {
  const email = `e2e.${role}.${key}.${RUN_ID}@example.com`;
  const body = await expectOk(
    await ctx.post(apiUrl("auth/register"), {
      data: { email, password: PASSWORD, full_name: fullName, role },
    }),
    `register ${role}`,
  );
  const user = body.user as { id: string; email: string; full_name: string };
  return {
    account: { id: user.id, email: user.email, fullName: user.full_name },
    token: body.access_token as string,
  };
}

function authCtx(token: string) {
  return request.newContext({ ...apiContextOptions(token) });
}

async function createCompany(ctx: APIRequestContext, name: string): Promise<string> {
  const body = await expectOk(
    await ctx.post(apiUrl("companies"), {
      data: {
        name,
        tagline: "E2E isolated test organisation",
        description: "Created by the automated Playwright suite and removed during teardown.",
        industry: "Software",
        company_size: "11-50",
        website: "https://example.com",
        location: "Remote",
      },
    }),
    "create company",
  );
  return body.id as string;
}

async function createJob(
  ctx: APIRequestContext,
  companyId: string,
  title: string,
  skills: string[],
): Promise<string> {
  const body = await expectOk(
    await ctx.post(apiUrl("jobs"), {
      data: {
        company_id: companyId,
        title,
        description:
          "Automated end-to-end test role. It exercises real backend contracts and is unpublished during teardown.",
        responsibilities: "Ship tested features; collaborate with product and design.",
        requirements: "Professional experience with the listed skills and clear communication.",
        location: "Remote",
        is_remote: true,
        employment_type: "full_time",
        experience_level: "mid",
        salary_min: 60000,
        salary_max: 90000,
        currency: "USD",
        skills: skills.map((skill_name) => ({ skill_name, is_required: true, weight: 1.5 })),
      },
    }),
    "create job",
  );
  const jobId = body.id as string;
  await expectOk(
    await ctx.patch(apiUrl(`jobs/${jobId}/status`), { data: { status: "published" } }),
    "publish job",
  );
  return jobId;
}

export default async function globalSetup(): Promise<void> {
  // The webServer block normally starts the API first; poll defensively for CI and cold starts.
  const probe = await request.newContext({ ...apiContextOptions() });
  let healthy = false;
  for (let attempt = 0; attempt < 60 && !healthy; attempt += 1) {
    try {
      const response = await probe.get(apiUrl("health"));
      healthy = response.ok();
    } catch {
      healthy = false;
    }
    if (!healthy) await new Promise((resolve) => setTimeout(resolve, 500));
  }
  await probe.dispose();
  if (!healthy) {
    throw new Error(`Backend health check failed at ${API_URL}/health`);
  }

  const bootstrap = await request.newContext({ ...apiContextOptions() });

  const student = await register(bootstrap, "student", "alpha", `E2E Alpha ${RUN_ID}`);
  const studentB = await register(bootstrap, "student", "beta", `E2E Beta ${RUN_ID}`);
  const recruiter = await register(bootstrap, "recruiter", "owner", `E2E Owner ${RUN_ID}`);
  const rival = await register(bootstrap, "recruiter", "rival", `E2E Rival ${RUN_ID}`);

  const studentCtx = await authCtx(student.token);
  const studentBCtx = await authCtx(studentB.token);
  const recruiterCtx = await authCtx(recruiter.token);
  const rivalCtx = await authCtx(rival.token);

  await expectOk(
    await studentCtx.put(apiUrl("students/me/profile"), {
      data: {
        headline: "Frontend engineer focused on accessible product interfaces",
        bio: "E2E profile used to validate recommendations, skill gaps and applications.",
        location: "Berlin, Germany",
        current_title: "Frontend Engineer",
        years_experience: 3,
        education_level: "Bachelor's",
      },
    }),
    "update student profile",
  );
  for (const [skill_name, proficiency] of [
    ["React", 4],
    ["TypeScript", 4],
    ["Python", 2],
  ] as const) {
    await expectOk(
      await studentCtx.post(apiUrl("students/me/skills"), {
        data: { skill_name, proficiency, years_experience: 2 },
      }),
      `add skill ${skill_name}`,
    );
  }

  const resumeBody = await expectOk(
    await studentCtx.post(apiUrl("resumes"), {
      multipart: {
        sync_skills: "true",
        file: {
          name: "e2e-resume.txt",
          mimeType: "text/plain",
          buffer: Buffer.from(
            [
              "E2E Alpha",
              "Frontend Engineer",
              "",
              "SUMMARY",
              "Frontend engineer building accessible React and TypeScript products.",
              "",
              "SKILLS",
              "React, TypeScript, Python, SQL",
              "",
              "EXPERIENCE",
              "Frontend Engineer - Example Labs - 2022 - Present",
              "",
              "EDUCATION",
              "B.Sc. Computer Science - Example University - 2021",
            ].join("\n"),
            "utf8",
          ),
        },
      },
    }),
    "upload resume",
  );

  const companyName = `E2E Atlas Labs ${RUN_ID}`;
  const companyId = await createCompany(recruiterCtx, companyName);
  const jobTitle = `E2E Frontend Engineer ${RUN_ID}`;
  const jobId = await createJob(recruiterCtx, companyId, jobTitle, [
    "React",
    "TypeScript",
    "Python",
  ]);
  const secondJobTitle = `E2E Platform Engineer ${RUN_ID}`;
  const secondJobId = await createJob(recruiterCtx, companyId, secondJobTitle, ["Python", "SQL"]);

  const rivalCompanyName = `E2E Rival Studio ${RUN_ID}`;
  const rivalCompanyId = await createCompany(rivalCtx, rivalCompanyName);
  const rivalJobId = await createJob(rivalCtx, rivalCompanyId, `E2E Rival Designer ${RUN_ID}`, [
    "Figma",
  ]);

  const application = await expectOk(
    await studentCtx.post(apiUrl("applications"), {
      data: {
        job_id: jobId,
        resume_id: resumeBody.id,
        cover_letter: "E2E cover letter: I would like to join the automated verification team.",
      },
    }),
    "seed application",
  );
  const secondApplication = await expectOk(
    await studentBCtx.post(apiUrl("applications"), {
      data: {
        job_id: jobId,
        cover_letter: "E2E isolation application from the second student account.",
      },
    }),
    "seed second application",
  );

  const data: E2EData = {
    runId: RUN_ID,
    password: PASSWORD,
    student: student.account,
    studentB: { ...studentB.account, applicationId: secondApplication.id as string },
    recruiter: {
      ...recruiter.account,
      companyId,
      companyName,
      jobId,
      jobTitle,
      secondJobId,
      secondJobTitle,
    },
    rival: {
      ...rival.account,
      companyId: rivalCompanyId,
      companyName: rivalCompanyName,
      jobId: rivalJobId,
    },
    resumeId: resumeBody.id as string,
    seededApplicationId: application.id as string,
  };
  writeE2EData(data);

  await Promise.all([
    bootstrap.dispose(),
    studentCtx.dispose(),
    studentBCtx.dispose(),
    recruiterCtx.dispose(),
    rivalCtx.dispose(),
  ]);
}
