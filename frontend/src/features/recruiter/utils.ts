import type {
  ApplicationStatus,
  InterviewMode,
  Job,
  JobSkill,
  JobSkillInput,
  ScheduledInterviewStatus,
} from "@/lib/api/types";
import { formatCurrency, formatStatus } from "@/lib/utils";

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

/** Recruiters may move an application forward, never withdraw it on the student's behalf. */
export const RECRUITER_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  applied: ["screening", "interview", "rejected"],
  screening: ["interview", "offer", "rejected"],
  interview: ["offer", "rejected"],
  offer: ["hired", "rejected"],
  hired: [],
  rejected: [],
  withdrawn: [],
};

export function nextStatuses(status: ApplicationStatus): ApplicationStatus[] {
  return RECRUITER_TRANSITIONS[status] ?? [];
}

export const MODE_LABELS: Record<InterviewMode, string> = {
  video: "Video call",
  phone: "Phone call",
  onsite: "On-site",
};

export function scheduleStatusLabel(status: ScheduledInterviewStatus): string {
  if (status === "no_show") return "No-show";
  return formatStatus(status);
}

/** Format an ISO timestamp for a datetime-local input in the recruiter's timezone. */
export function toDateTimeLocal(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

export function localDateTimeToIso(value: string): string {
  return new Date(value).toISOString();
}

/** Format an ISO timestamp as a `yyyy-mm-dd` date input value. */
export function toDateInput(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Treat a job expiry date as the end of that day in the recruiter's timezone. */
export function dateInputToExpiryIso(value: string): string | null {
  if (!value) return null;
  const date = new Date(`${value}T23:59:59`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

export function skillsInput(job?: Job | null): string {
  return (job?.job_skills ?? []).map((item) => item.skill.name).join(", ");
}

export function parseSkillsInput(value: string, existing: JobSkill[] = []): JobSkillInput[] {
  const known = new Map(
    existing.map((item) => [
      item.skill.name.toLowerCase(),
      { is_required: item.is_required, weight: item.weight },
    ]),
  );
  const seen = new Set<string>();
  const skills: JobSkillInput[] = [];
  for (const raw of value.split(/[,\n]/)) {
    const name = raw.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const previous = known.get(key);
    skills.push({
      skill_name: name,
      is_required: previous?.is_required ?? true,
      weight: previous?.weight ?? 1,
    });
  }
  return skills;
}

export function companySizeOptions() {
  return ["1-10", "11-50", "51-200", "201-1000", "1000+"];
}

/** Map backend notification links onto recruiter routes. */
export function recruiterNotificationLink(link?: string | null): string | null {
  if (!link) return null;
  if (link.startsWith("/recruiter")) return link;
  if (link.startsWith("/applications")) return "/recruiter/applicants";
  if (link.startsWith("/jobs")) return "/recruiter/jobs";
  if (link.startsWith("/interviews")) return "/recruiter/interviews";
  return null;
}
