import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  Eye,
  Lock,
  Rocket,
  Users,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { ApplicationStatusBadge, JobStatusBadge } from "@/components/data/StatusBadge";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { JobStatus } from "@/lib/api/types";
import { formatCurrency, formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";

export function AdminJobDetailPage() {
  const { jobId } = useParams();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const jobQuery = useQuery({
    queryKey: adminKeys.job(jobId ?? ""),
    queryFn: () => adminApi.job(jobId as string),
    enabled: Boolean(jobId),
  });
  const applicationsQuery = useQuery({
    queryKey: adminKeys.applications({ job_id: jobId, size: 8 }),
    queryFn: () => adminApi.applications({ job_id: jobId as string, size: 8 }),
    enabled: Boolean(jobId),
  });

  const setStatus = useMutation({
    mutationFn: (status: JobStatus) => adminApi.setJobStatus(jobId as string, status),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  if (!jobId) return null;

  if (jobQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    return (
      <ErrorState
        title="Job unavailable"
        message={normalizeError(jobQuery.error).message}
        onRetry={() => void jobQuery.refetch()}
      />
    );
  }

  const job = jobQuery.data;
  const applications = applicationsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={job.title}
        description={`${job.company.name} · created ${formatDate(job.created_at)}`}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/jobs">
              <ArrowLeft className="h-4 w-4" aria-hidden /> All jobs
            </Link>
          </Button>
        }
      />

      {actionError ? <Alert>{actionError}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2">
        <JobStatusBadge status={job.status} />
        {job.is_remote ? <Badge variant="outline">Remote</Badge> : null}
        <Badge variant="secondary">{formatStatus(job.employment_type)}</Badge>
        <Badge variant="secondary">{formatStatus(job.experience_level)}</Badge>
        {job.expires_at && new Date(job.expires_at) < new Date() ? (
          <Badge variant="destructive">Expired</Badge>
        ) : null}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Role overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 text-sm">
              <p className="whitespace-pre-line leading-relaxed">{job.description}</p>

              {job.responsibilities ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Responsibilities
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-muted-foreground">
                    {job.responsibilities}
                  </p>
                </div>
              ) : null}

              {job.requirements ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Requirements
                  </h3>
                  <p className="mt-1.5 whitespace-pre-line leading-relaxed text-muted-foreground">
                    {job.requirements}
                  </p>
                </div>
              ) : null}

              {job.job_skills.length > 0 ? (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Required skills
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {job.job_skills.map((item) => (
                      <Badge
                        key={item.skill.id}
                        variant={item.is_required ? "default" : "secondary"}
                      >
                        {item.skill.name}
                      </Badge>
                    ))}
                  </div>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Applications</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link to={`/admin/applications?job_id=${job.id}`}>
                  View all <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {applicationsQuery.isLoading ? (
                <Skeleton className="h-24" />
              ) : applications.length === 0 ? (
                <p className="text-sm text-muted-foreground">No applications for this job yet.</p>
              ) : (
                <div className="divide-y divide-border">
                  {applications.map((application) => (
                    <div
                      key={application.id}
                      className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/admin/applications/${application.id}`}
                          className="text-sm font-medium hover:underline"
                        >
                          {application.student.full_name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {application.student.email} · applied {formatDate(application.created_at)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {application.match_score != null ? (
                          <span className="text-xs text-muted-foreground">
                            {Math.round(application.match_score)}% match
                          </span>
                        ) : null}
                        <ApplicationStatusBadge status={application.status} />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Moderation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {job.status === "published" ? (
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="outline"
                      className="w-full text-destructive hover:text-destructive"
                    >
                      <Lock className="h-4 w-4" aria-hidden /> Close job
                    </Button>
                  }
                  title={`Close “${job.title}”?`}
                  description="Closing removes the job from public listings. Existing applications remain available to the recruiter and administrators."
                  confirmLabel="Close job"
                  dangerous
                  onConfirm={() => setStatus.mutateAsync("closed")}
                />
              ) : (
                <Button
                  className="w-full"
                  loading={setStatus.isPending}
                  onClick={() => setStatus.mutate("published")}
                >
                  <Rocket className="h-4 w-4" aria-hidden />
                  {job.status === "closed" ? "Reopen job" : "Publish job"}
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Moderation changes are applied immediately and recorded in the audit log.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Job signals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Eye className="h-4 w-4" aria-hidden /> Views
                </span>
                <span className="font-medium">{job.view_count}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Users className="h-4 w-4" aria-hidden /> Applications
                </span>
                <span className="font-medium">{job.application_count ?? 0}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <CalendarClock className="h-4 w-4" aria-hidden /> Expires
                </span>
                <span className="font-medium">{formatDate(job.expires_at)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Updated</span>
                <span className="font-medium">{formatDateTime(job.updated_at)}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Organisation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <Building2 className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <p className="font-medium">{job.company.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[job.company.location, job.company.is_verified ? "Verified" : "Unverified"]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              <div className="space-y-2 border-t border-border pt-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Recruiter</span>
                  <Link
                    to={`/admin/users/${job.recruiter_id}`}
                    className="truncate font-medium hover:underline"
                  >
                    View account
                  </Link>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Compensation</span>
                  <span className="font-medium">
                    {job.salary_min || job.salary_max
                      ? `${formatCurrency(job.salary_min, job.currency)} – ${formatCurrency(
                          job.salary_max,
                          job.currency,
                        )}`
                      : "Not disclosed"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Location</span>
                  <span className="truncate font-medium">{job.location || "—"}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3 p-5 text-xs text-muted-foreground">
              <BriefcaseBusiness className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Administrators moderate job visibility. Recruiters remain responsible for the accuracy
              of role content and applicant communication.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
