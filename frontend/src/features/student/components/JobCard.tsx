import { Bookmark, BookmarkCheck, BriefcaseBusiness, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import { JobStatusBadge } from "@/components/data/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatStatus } from "@/lib/utils";
import type { Job } from "@/lib/api/types";
import { salaryLabel } from "../utils";

export function JobCard({
  job,
  onToggleSave,
  savePending = false,
  to,
}: {
  job: Job;
  onToggleSave?: (job: Job) => void;
  savePending?: boolean;
  to?: string;
}) {
  const detailHref = to ?? `/student/jobs/${job.id}`;
  const skills = job.job_skills.slice(0, 6);

  return (
    <article className="surface flex flex-col gap-4 p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={detailHref}
            className="text-base font-semibold tracking-tight hover:underline"
          >
            {job.title}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <BriefcaseBusiness className="h-3.5 w-3.5" aria-hidden />
              {job.company.name}
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              {job.location || "Location flexible"}
            </span>
            {job.is_remote ? <Badge variant="outline">Remote</Badge> : null}
          </p>
        </div>
        {onToggleSave ? (
          <Button
            variant="ghost"
            size="icon"
            className="shrink-0"
            aria-label={job.is_saved ? "Remove from saved jobs" : "Save job"}
            onClick={() => onToggleSave(job)}
            loading={savePending}
          >
            {job.is_saved ? (
              <BookmarkCheck className="h-4 w-4 text-primary" aria-hidden />
            ) : (
              <Bookmark className="h-4 w-4" aria-hidden />
            )}
          </Button>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{formatStatus(job.employment_type)}</Badge>
        <Badge variant="outline">{formatStatus(job.experience_level)} level</Badge>
        <Badge variant="outline">{salaryLabel(job)}</Badge>
        {job.status !== "published" ? <JobStatusBadge status={job.status} /> : null}
        {job.has_applied ? <Badge variant="success">Applied</Badge> : null}
      </div>

      <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
        {job.description}
      </p>

      {skills.length ? (
        <div className="flex flex-wrap gap-1.5">
          {skills.map((item) => (
            <Badge key={`${job.id}-${item.skill.id}`} variant="outline">
              {item.skill.name}
            </Badge>
          ))}
          {job.job_skills.length > skills.length ? (
            <Badge variant="outline">+{job.job_skills.length - skills.length} more</Badge>
          ) : null}
        </div>
      ) : null}

      <div className="mt-auto flex items-center justify-between gap-3 border-t border-border pt-4">
        <span className="text-xs text-muted-foreground">
          {job.application_count ? `${job.application_count} applicants` : "Be an early applicant"}
        </span>
        <Button asChild variant="outline" size="sm">
          <Link to={detailHref}>View job</Link>
        </Button>
      </div>
    </article>
  );
}
