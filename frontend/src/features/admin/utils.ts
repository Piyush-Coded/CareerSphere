import type { AdminUser, AuditLog, UserRole } from "@/lib/api/types";

export const ROLE_LABELS: Record<UserRole, string> = {
  student: "Student",
  recruiter: "Recruiter",
  admin: "Admin",
};

export const JOB_STATUS_OPTIONS = [
  { value: "draft", label: "Draft" },
  { value: "published", label: "Published" },
  { value: "closed", label: "Closed" },
] as const;

export const APPLICATION_STATUS_OPTIONS = [
  { value: "applied", label: "Applied" },
  { value: "screening", label: "Screening" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "hired", label: "Hired" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
] as const;

export function roleLabel(role: UserRole): string {
  return ROLE_LABELS[role] ?? role;
}

export function userInitials(user: Pick<AdminUser, "full_name">): string {
  return user.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join("")
    .toUpperCase();
}

export function percent(part: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((part / total) * 100);
}

/** Human label for audit-log actions such as `admin.user_updated`. */
export function actionLabel(action: string): string {
  const [prefix, rest] = action.includes(".") ? action.split(".", 2) : ["", action];
  const words = (rest || action).replaceAll("_", " ");
  if (!prefix) return words.charAt(0).toUpperCase() + words.slice(1);
  return `${prefix.toUpperCase()} · ${words.charAt(0).toUpperCase()}${words.slice(1)}`;
}

export function auditSummary(log: AuditLog): string {
  const meta = log.meta ?? {};
  const keys = Object.keys(meta);
  if (keys.length === 0) return `${log.entity_type} ${log.entity_id.slice(0, 8)}`;
  return keys
    .map((key) => `${key.replaceAll("_", " ")}: ${String(meta[key])}`)
    .join(" · ");
}

/** Merge consecutive time points into a compact bar series. */
export function timelineMax(points: { count: number }[]): number {
  return points.reduce((max, point) => Math.max(max, point.count), 0);
}
