import { expect, type APIRequestContext, type Page } from "@playwright/test";
import { readE2EData } from "./data";

export const API_URL = process.env.E2E_API_URL ?? "http://127.0.0.1:8000/api/v1";

/** Absolute API URL. Playwright resolves relative URLs against the page origin, so be explicit. */
export function apiUrl(path: string): string {
  return `${API_URL}/${path.replace(/^\//, "")}`;
}

export async function login(page: Page, email: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 });
}

export async function logout(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login/);
}

export async function loginAsStudent(page: Page, variant: "a" | "b" = "a"): Promise<void> {
  const data = readE2EData();
  const account = variant === "a" ? data.student : data.studentB;
  await login(page, account.email, data.password);
}

export async function loginAsRecruiter(
  page: Page,
  variant: "owner" | "rival" = "owner",
): Promise<void> {
  const data = readE2EData();
  const account = variant === "owner" ? data.recruiter : data.rival;
  await login(page, account.email, data.password);
}

export async function loginAsAdmin(page: Page): Promise<void> {
  const email = process.env.E2E_ADMIN_EMAIL ?? "admin@careersphere.dev";
  const password = process.env.E2E_ADMIN_PASSWORD ?? "DemoPass123!";
  await login(page, email, password);
}

export function apiContextOptions(accessToken?: string): {
  baseURL: string;
  extraHTTPHeaders: Record<string, string>;
} {
  return {
    baseURL: API_URL,
    extraHTTPHeaders: {
      "X-Requested-With": "XMLHttpRequest",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  };
}

export async function apiLogin(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<string> {
  const response = await request.post(apiUrl("auth/login"), { data: { email, password } });
  expect(response.ok(), `login failed for ${email}: ${await response.text()}`).toBeTruthy();
  const body = (await response.json()) as { access_token: string };
  return body.access_token;
}

export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const info = await page.evaluate(() => {
    const clientWidth = document.documentElement.clientWidth;
    const describe = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return {
        tag: element.tagName.toLowerCase(),
        className: typeof element.className === "string" ? element.className.slice(0, 120) : "",
        text: (element.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60),
        left: Math.round(rect.left),
        right: Math.round(rect.right),
        width: Math.round(rect.width),
      };
    };
    const offenders = Array.from(document.querySelectorAll("body *"))
      .map(describe)
      .filter((item) => item.right > clientWidth + 1 || item.width > clientWidth + 1)
      .sort((a, b) => b.right - a.right)
      .slice(0, 8);
    return { scrollWidth: document.documentElement.scrollWidth, clientWidth, offenders };
  });
  expect(
    info.scrollWidth,
    `horizontal overflow at ${info.clientWidth}px. Offenders: ${JSON.stringify(info.offenders, null, 2)}`,
  ).toBeLessThanOrEqual(info.clientWidth + 1);
}

export async function expectPath(page: Page, path: string): Promise<void> {
  await expect.poll(() => new URL(page.url()).pathname, { timeout: 15_000 }).toBe(path);
}
