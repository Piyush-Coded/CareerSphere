import { formatCurrency } from "@/lib/utils";
import type { ApplicationStatus, Job } from "@/lib/api/types";

export function salaryLabel(job: Job): string {
  if (job.salary_min == null && job.salary_max == null) return "Salary not listed";
  if (job.salary_min != null && job.salary_max != null) {
    return `${formatCurrency(job.salary_min, job.currency)} – ${formatCurrency(
      job.salary_max,
      job.currency,
    )}`;
  }
  return formatCurrency(job.salary_min ?? job.salary_max, job.currency);
}

const WITHDRAWABLE: ApplicationStatus[] = ["applied", "screening", "interview", "offer"];

/** Mirrors the backend transition table: only active applications can be withdrawn. */
export function canWithdraw(status: ApplicationStatus): boolean {
  return WITHDRAWABLE.includes(status);
}

/** Map backend notification links onto student routes. */
export function studentNotificationLink(link?: string | null): string | null {
  if (!link) return null;
  if (link.startsWith("/student")) return link;
  if (link === "/applications" || link.startsWith("/applications/")) {
    return `/student${link}`;
  }
  if (link === "/jobs" || link.startsWith("/jobs/")) {
    return `/student${link}`;
  }
  if (link.startsWith("/notifications")) {
    return "/student/notifications";
  }
  // Recruiter/admin destinations are not available to students.
  return null;
}

export function primaryResumeId<T extends { id: string; is_primary: boolean }>(
  resumes: T[],
): string {
  return (resumes.find((resume) => resume.is_primary) ?? resumes[0])?.id ?? "";
}
