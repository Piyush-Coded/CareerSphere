import { Badge, type BadgeProps } from "@/components/ui/badge";
import { formatStatus } from "@/lib/utils";
import type {
  ApplicationStatus,
  InterviewStatus,
  JobStatus,
  ResumeStatus,
} from "@/lib/api/types";

type Variant = NonNullable<BadgeProps["variant"]>;

const applicationVariants: Record<ApplicationStatus, Variant> = {
  applied: "default",
  screening: "warning",
  interview: "warning",
  offer: "success",
  hired: "success",
  rejected: "destructive",
  withdrawn: "outline",
};

const jobVariants: Record<JobStatus, Variant> = {
  draft: "outline",
  published: "success",
  closed: "secondary",
};

const resumeVariants: Record<ResumeStatus, Variant> = {
  uploaded: "secondary",
  parsed: "success",
  failed: "destructive",
};

const interviewVariants: Record<InterviewStatus, Variant> = {
  in_progress: "warning",
  completed: "success",
};

export function ApplicationStatusBadge({ status }: { status: ApplicationStatus }) {
  return <Badge variant={applicationVariants[status] ?? "outline"}>{formatStatus(status)}</Badge>;
}

export function JobStatusBadge({ status }: { status: JobStatus }) {
  return <Badge variant={jobVariants[status] ?? "outline"}>{formatStatus(status)}</Badge>;
}

export function ResumeStatusBadge({ status }: { status: ResumeStatus }) {
  return <Badge variant={resumeVariants[status] ?? "outline"}>{formatStatus(status)}</Badge>;
}

export function InterviewStatusBadge({ status }: { status: InterviewStatus }) {
  return <Badge variant={interviewVariants[status] ?? "outline"}>{formatStatus(status)}</Badge>;
}
