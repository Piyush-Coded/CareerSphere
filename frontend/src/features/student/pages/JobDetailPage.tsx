import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Send,
  Sparkles,
} from "lucide-react";
import { ApplicationStatusBadge, JobStatusBadge } from "@/components/data/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatDate, formatStatus } from "@/lib/utils";
import type { Job } from "@/lib/api/types";
import { applicationsApi, jobsApi, recommendationsApi, resumesApi, studentKeys } from "../api";
import { ApplyDialog } from "../components/ApplyDialog";
import { salaryLabel } from "../utils";

function JobBody({ job }: { job: Job }) {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>About the role</CardTitle>
        </CardHeader>
        <CardContent className="space-y-5 text-sm leading-relaxed text-muted-foreground">
          <p className="whitespace-pre-line">{job.description}</p>
          {job.responsibilities ? (
            <div>
              <h2 className="mb-1.5 text-sm font-semibold text-foreground">Responsibilities</h2>
              <p className="whitespace-pre-line">{job.responsibilities}</p>
            </div>
          ) : null}
          {job.requirements ? (
            <div>
              <h2 className="mb-1.5 text-sm font-semibold text-foreground">Requirements</h2>
              <p className="whitespace-pre-line">{job.requirements}</p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {job.job_skills.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Skills for this role</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {job.job_skills.map((item) => (
                <Badge
                  key={`${job.id}-${item.skill.id}`}
                  variant={item.is_required ? "default" : "outline"}
                >
                  {item.skill.name}
                  {item.is_required ? " · required" : " · nice to have"}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export function JobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [applyOpen, setApplyOpen] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);

  const jobQuery = useQuery({
    queryKey: studentKeys.job(jobId ?? ""),
    queryFn: () => jobsApi.get(jobId as string),
    enabled: Boolean(jobId),
  });

  const resumesQuery = useQuery({ queryKey: studentKeys.resumes, queryFn: resumesApi.list });
  const applicationsQuery = useQuery({
    queryKey: studentKeys.applications("all", 1, 100),
    queryFn: () => applicationsApi.mine({ page: 1, size: 100 }),
  });

  const job = jobQuery.data;
  const isPublished = job?.status === "published";
  const expired = Boolean(job?.expires_at && new Date(job.expires_at).getTime() < Date.now());

  const gapQuery = useQuery({
    queryKey: studentKeys.skillGap(jobId ?? ""),
    queryFn: () => recommendationsApi.skillGap(jobId as string),
    enabled: Boolean(jobId) && isPublished,
    retry: false,
  });

  const saveMutation = useMutation({
    mutationFn: (target: Job) =>
      target.is_saved ? jobsApi.unsave(target.id) : jobsApi.save(target.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["student", "jobs"] });
      void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
    },
    onError: (error) => setPageError(normalizeError(error).message),
  });

  if (jobQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-44" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Skeleton className="h-[420px]" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (jobQuery.isError || !job) {
    const error = normalizeError(jobQuery.error);
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/student/jobs">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to jobs
          </Link>
        </Button>
        <ErrorState
          title={error.status === 404 ? "Job not found" : "Job unavailable"}
          message={
            error.status === 404
              ? "This role is no longer published or does not exist."
              : error.message
          }
          onRetry={error.status === 404 ? undefined : () => void jobQuery.refetch()}
        />
      </div>
    );
  }

  const existingApplication = applicationsQuery.data?.items.find(
    (application) => application.job.id === job.id,
  );
  const resumes = resumesQuery.data ?? [];

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/student/jobs">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to jobs
        </Link>
      </Button>

      {pageError ? <Alert>{pageError}</Alert> : null}

      <Card>
        <CardContent className="space-y-5 p-5 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="page-title">{job.title}</h1>
                <JobStatusBadge status={job.status} />
                {job.has_applied ? <Badge variant="success">Applied</Badge> : null}
              </div>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-4 w-4" aria-hidden />
                  {job.company.name}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" aria-hidden />
                  {job.location || "Location flexible"}
                </span>
                {job.is_remote ? <Badge variant="outline">Remote</Badge> : null}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="secondary">{formatStatus(job.employment_type)}</Badge>
                <Badge variant="outline">{formatStatus(job.experience_level)} level</Badge>
                <Badge variant="outline">{salaryLabel(job)}</Badge>
                {job.expires_at ? (
                  <Badge variant="outline">Closes {formatDate(job.expires_at)}</Badge>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              <Button
                variant="outline"
                loading={saveMutation.isPending}
                onClick={() => saveMutation.mutate(job)}
              >
                {job.is_saved ? (
                  <>
                    <BookmarkCheck className="h-4 w-4 text-primary" aria-hidden /> Saved
                  </>
                ) : (
                  <>
                    <Bookmark className="h-4 w-4" aria-hidden /> Save
                  </>
                )}
              </Button>
              {existingApplication ? (
                <Button asChild>
                  <Link to={`/student/applications/${existingApplication.id}`}>
                    View application
                  </Link>
                </Button>
              ) : (
                <Button onClick={() => setApplyOpen(true)} disabled={!isPublished || expired}>
                  <Send className="h-4 w-4" aria-hidden /> Apply
                </Button>
              )}
            </div>
          </div>

          {!isPublished ? (
            <Alert variant="info">
              This role is {job.status}. Applications are only accepted while a job is published.
            </Alert>
          ) : expired ? (
            <Alert variant="info">This role is no longer accepting applications.</Alert>
          ) : null}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <JobBody job={job} />

        <aside className="space-y-4">
          {existingApplication ? (
            <Card>
              <CardHeader>
                <CardTitle>Your application</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Status</span>
                  <ApplicationStatusBadge status={existingApplication.status} />
                </div>
                <p className="text-xs text-muted-foreground">
                  Applied {formatDate(existingApplication.created_at)}
                </p>
                <Button asChild variant="outline" className="w-full">
                  <Link to={`/student/applications/${existingApplication.id}`}>
                    Track application
                  </Link>
                </Button>
              </CardContent>
            </Card>
          ) : null}

          {gapQuery.data ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-primary" aria-hidden /> Your skill fit
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-end justify-between">
                  <span className="text-2xl font-bold">
                    {Math.round(gapQuery.data.readiness_score)}%
                  </span>
                  <Badge variant="outline">readiness</Badge>
                </div>
                <Progress value={gapQuery.data.readiness_score} label="Skill readiness" />
                {gapQuery.data.matched.length ? (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Matched</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {gapQuery.data.matched.slice(0, 5).map((item) => (
                        <Badge key={item.skill_id} variant="success">
                          {item.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
                {gapQuery.data.missing.length ? (
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">Missing</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {gapQuery.data.missing.slice(0, 5).map((item) => (
                        <Badge key={item.skill_id} variant="warning">
                          {item.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                ) : null}
                {gapQuery.data.learning_plan.length ? (
                  <div className="border-t border-border pt-3">
                    <p className="text-xs font-medium text-muted-foreground">Next steps</p>
                    <ul className="mt-1 space-y-1 text-xs text-muted-foreground">
                      {gapQuery.data.learning_plan.slice(0, 3).map((item) => (
                        <li key={item.skill}>
                          <span className="font-medium text-foreground">{item.skill}</span> ·{" "}
                          {item.estimated_weeks} weeks
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Company</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-sm font-semibold text-primary">
                  {job.company.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{job.company.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {job.company.location || "Location not listed"}
                  </p>
                </div>
              </div>
              {job.company.is_verified ? (
                <p className="flex items-center gap-1.5 text-xs text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Verified company
                </p>
              ) : null}
              <dl className="space-y-2 border-t border-border pt-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Posted</dt>
                  <dd>{formatDate(job.created_at)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Updated</dt>
                  <dd>{formatDate(job.updated_at)}</dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Views</dt>
                  <dd>{job.view_count}</dd>
                </div>
                {job.expires_at ? (
                  <div className="flex items-center justify-between">
                    <dt className="flex items-center gap-1.5 text-muted-foreground">
                      <CalendarClock className="h-3.5 w-3.5" aria-hidden /> Closes
                    </dt>
                    <dd>{formatDate(job.expires_at)}</dd>
                  </div>
                ) : null}
              </dl>
            </CardContent>
          </Card>
        </aside>
      </div>

      <ApplyDialog
        job={job}
        resumes={resumes}
        open={applyOpen}
        onOpenChange={setApplyOpen}
        onApplied={(application) => {
          setApplyOpen(false);
          navigate(`/student/applications/${application.id}`);
        }}
      />
    </div>
  );
}
