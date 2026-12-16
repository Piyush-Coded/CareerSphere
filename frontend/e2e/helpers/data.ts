import fs from "node:fs";
import path from "node:path";

export interface E2EAccount {
  id: string;
  email: string;
  fullName: string;
}

export interface E2ERecruiter extends E2EAccount {
  companyId: string;
  companyName: string;
  jobId: string;
  jobTitle: string;
  secondJobId: string;
  secondJobTitle: string;
}

export interface E2EData {
  runId: string;
  password: string;
  student: E2EAccount;
  studentB: E2EAccount & { applicationId: string };
  recruiter: E2ERecruiter;
  rival: E2EAccount & { companyId: string; jobId: string; companyName: string };
  resumeId: string;
  seededApplicationId: string;
}

const dataFile = path.resolve(process.cwd(), "e2e", ".data", "e2e.json");

export function readE2EData(): E2EData {
  if (!fs.existsSync(dataFile)) {
    throw new Error("Missing E2E data. Run `npm run test:e2e` so global setup can seed it.");
  }
  return JSON.parse(fs.readFileSync(dataFile, "utf8")) as E2EData;
}

export function writeE2EData(data: E2EData): void {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  fs.writeFileSync(dataFile, JSON.stringify(data, null, 2));
}

export function dataFilePath(): string {
  return dataFile;
}
