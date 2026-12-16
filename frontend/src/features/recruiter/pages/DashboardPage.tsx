import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarClock,
  ClipboardList,
  Plus,
  TrendingUp,
  Users,
} from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
import { JobStatusBadge } from "@/components/data/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import { analyticsApi, applicantsApi, jobsApi, recruiterKeys, schedulesApi } from "../api";
import { MODE_LABELS } from "../utils";

export function RecruiterDashboardPage() {
  const analytics = useQuery({
    queryKey: recruiterKeys.analytics,
    queryFn: analyticsApi.get,
  });
  const recentJobs = useQuery({
    queryKey: recruiterKeys.jobs({ size: 5 }),
    queryFn: () => jobsApi.mine({ size: 5 }),
  });
  const recentApplications = useQuery({
    queryKey: recruiterKeys.applicants({ size: 6 }),
    queryFn: () => applicantsApi.list({ size: 6 }),
  });
  const upcoming = useQuery({
    queryKey: recruiterKeys.upcoming,
    queryFn: () => schedulesApi.list({ upcoming: true, size: 5 }),
  });

  const stats = analytics.data;
  const applicationTotal = stats?.applications ?? 0;

  const activity = (recentApplications.data?.items ?? [])
    .flatMap((application) => {
      const latest = application.events[application.events.length - 1];
      if (!latest) return [];
      return [
        {
          id: latest.id,
          applicationId: application.id,
          student: application.student.full_name,
          job: application.job.title,
          status: latest.to_status,
          note: latest.note,
          at: latest.created_at,
        },
      ];
    })
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruiter dashboard"
        description="Live hiring activity across your jobs, applicants and interviews."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/recruiter/applicants">Review applicants</Link>
            </Button>
            <Button asChild>
              <Link to="/recruiter/jobs/new">
                <Plus className="h-4 w-4" aria-hidden /> Create job
              </Link>
            </Button>
          </>
        }
      />

      {analytics.isError ? (
        <ErrorState
          title="Dashboard unavailable"
          message={normalizeError(analytics.error).message}
          onRetry={() => void analytics.refetch()}
        />
      ) : analytics.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              {
                label: "Total jobs",
                value: stats?.jobs ?? 0,
                detail: `${stats?.published_jobs ?? 0} published`,
                icon: BriefcaseBusiness,
              },
              {
                label: "Applications",
                value: stats?.applications ?? 0,
                detail: `${stats?.unique_applicants ?? 0} unique applicants`,
                icon: ClipboardList,
              },
              {
                label: "Hired",
                value: stats?.hired ?? 0,
                detail: `${stats?.companies ?? 0} compan${stats?.companies === 1 ? "y" : "ies"}`,
                icon: Users,
              },
              {
                label: "Average match",
                value:
                  stats?.average_match_score != null
                    ? `${Math.round(stats.average_match_score)}%`
                    : "â€”",
                detail: "Across scored applications",
                icon: TrendingUp,
              },
            ].map((item) => (
              <Card key={item.label}>
                <CardContent className="flex items-start justify-between gap-3 p-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      {item.label}
                    </p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight">{item.value}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
                  </div>
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                    <item.icon className="h-5 w-5" aria-hidden />
                  </span>
                </CardContent>
              </Card>
            ))}
          </div>

          <div className="grid min-w-0 gap-6 xl:grid-cols-[1.2fr_1fr]">
            <div className="min-w-0 space-y-6">
              <Card>
                <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>Application pipeline</CardTitle>
                  <Badge variant="outline">{applicationTotal} total</Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                  {(stats?.applications_by_status ?? []).filter((row) => row.count > 0).length ===
                  0 ? (
                    <p className="text-sm text-muted-foreground">
                      No applications yet. Publish a job and share it with candidates.
                    </p>
                  ) : (
                    (stats?.applications_by_status ?? [])
                      .filter((row) => row.count > 0)
                      .map((row) => (
                        <div key={row.status} className="space-y-1.5">
                          <div className="flex items-center justify-between text-sm">
                            <span>{formatStatus(row.status)}</span>
                            <span className="shrink-0 text-muted-foreground">
                              {row.count} Â·{" "}
                              {applicationTotal
                                ? Math.round((row.count / applicationTotal) * 100)
                                : 0}
                              %
                            </span>
                          </div>
                          <Progress
                            value={applicationTotal ? (row.count / applicationTotal) * 100 : 0}
                            label={`${formatStatus(row.status)} applications`}
                          />
                        </div>
                      ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>Top jobs</CardTitle>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/recruiter/jobs">
                      All jobs <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {recentJobs.isError ? (
                    <p className="text-sm text-destructive">
                      {normalizeError(recentJobs.error).message}
                    </p>
                  ) : recentJobs.isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <Skeleton key={index} className="h-12" />
                      ))}
                    </div>
                  ) : (stats?.top_jobs ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No jobs created yet.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {(stats?.top_jobs ?? []).map((job) => (
                        <div
                          key={job.job_id}
                          className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0 flex-1">
                            <Link
                              to={`/recruiter/jobs/${job.job_id}/edit`}
                              className="truncate text-sm font-medium hover:underline"
                            >
                              {job.title}
                            </Link>
                            <p className="mt-0.5 text-xs text-muted-foreground">
                              {job.views} view{job.views === 1 ? "" : "s"} Â· {job.applications}{" "}
                              application{job.applications === 1 ? "" : "s"}
                            </p>
                          </div>
                          <JobStatusBadge status={job.status} />
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="min-w-0 space-y-6">
              <Card>
                <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>Upcoming interviews</CardTitle>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/recruiter/interviews">
                      Manage <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {upcoming.isError ? (
                    <p className="text-sm text-destructive">
                      {normalizeError(upcoming.error).message}
                    </p>
                  ) : upcoming.isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <Skeleton key={index} className="h-14" />
                      ))}
                    </div>
                  ) : (upcoming.data?.items ?? []).length === 0 ? (
                    <EmptyState
                      icon={CalendarClock}
                      title="No interviews scheduled"
                      description="Schedule an interview from an applicantâ€™s page to see it here."
                      className="border-0 bg-transparent px-2 py-6"
                    />
                  ) : (
                    <div className="divide-y divide-border">
                      {(upcoming.data?.items ?? []).map((interview) => (
                        <div key={interview.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                            <div className="min-w-0 flex-1">
                              <Link
                                to={`/recruiter/applicants/${interview.application_id}`}
                                className="truncate text-sm font-medium hover:underline"
                              >
                                {interview.application.student.full_name}
                              </Link>
                              <p className="break-words text-xs text-muted-foreground">
                                {interview.application.job.title}
                              </p>
                            </div>
                            <Badge variant="warning">{MODE_LABELS[interview.mode]}</Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {formatDateTime(interview.scheduled_at)} Â· {interview.duration_minutes}{" "}
                            min
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
                  <CardTitle>Recent activity</CardTitle>
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/recruiter/applicants">Pipeline</Link>
                  </Button>
                </CardHeader>
                <CardContent>
                  {recentApplications.isLoading ? (
                    <div className="space-y-2">
                      {Array.from({ length: 3 }).map((_, index) => (
                        <Skeleton key={index} className="h-12" />
                      ))}
                    </div>
                  ) : activity.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Activity appears when candidates apply or move through your pipeline.
                    </p>
                  ) : (
                    <ol className="space-y-3">
                      {activity.map((item) => (
                        <li key={item.id} className="flex gap-3">
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                          <div className="min-w-0 flex-1">
                            <p className="min-w-0 break-words text-sm">
                              <Link
                                to={`/recruiter/applicants/${item.applicationId}`}
                                className="font-medium hover:underline"
                              >
                                {item.student}
                              </Link>{" "}
                              â†’ {formatStatus(item.status)}
                            </p>
                            <p className="break-words text-xs text-muted-foreground">
                              {item.job} Â· {formatDate(item.at)}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          {
            title: "Post a role",
            description: "Draft, review and publish a job with the skills you need.",
            to: "/recruiter/jobs/new",
            icon: Plus,
          },
          {
            title: "Move candidates",
            description: "Update statuses through the real pipeline and add notes.",
            to: "/recruiter/applicants",
            icon: ClipboardList,
          },
          {
            title: "Plan interviews",
            description: "Schedule calls and keep candidates informed automatically.",
            to: "/recruiter/interviews",
            icon: CalendarClock,
          },
        ].map((item) => (
          <Link
            key={item.to}
            to={item.to}
            className="surface flex items-start gap-3 p-4 transition-colors hover:border-primary/40"
          >
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
              <item.icon className="h-4 w-4" aria-hidden />
            </span>
            <span>
              <span className="block text-sm font-semibold">{item.title}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{item.description}</span>
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
