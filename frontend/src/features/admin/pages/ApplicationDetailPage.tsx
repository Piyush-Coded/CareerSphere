import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  BriefcaseBusiness,
  Building2,
  CalendarClock,
  FileText,
  Mail,
  MapPin,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { ApplicationStatusBadge, JobStatusBadge } from "@/components/data/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";

export function AdminApplicationDetailPage() {
  const { applicationId } = useParams();

  const applicationQuery = useQuery({
    queryKey: adminKeys.application(applicationId ?? ""),
    queryFn: () => adminApi.application(applicationId as string),
    enabled: Boolean(applicationId),
  });

  if (!applicationId) return null;

  if (applicationQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (applicationQuery.isError || !applicationQuery.data) {
    return (
      <ErrorState
        title="Application unavailable"
        message={normalizeError(applicationQuery.error).message}
        onRetry={() => void applicationQuery.refetch()}
      />
    );
  }

  const application = applicationQuery.data;
  const events = [...application.events].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${application.student.full_name} · ${application.job.title}`}
        description={`${application.job.company_name} · submitted ${formatDate(application.created_at)}`}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/applications">
              <ArrowLeft className="h-4 w-4" aria-hidden /> All applications
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <ApplicationStatusBadge status={application.status} />
        <JobStatusBadge status={application.job.status} />
        {application.match_score != null ? (
          <Badge variant="outline">{Math.round(application.match_score)}% match</Badge>
        ) : null}
        <Badge variant="secondary">
          <ShieldAlert className="mr-1 h-3 w-3" aria-hidden /> Read-only monitoring
        </Badge>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Application</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Applied
                  </p>
                  <p className="mt-1">{formatDateTime(application.created_at)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Last updated
                  </p>
                  <p className="mt-1">{formatDateTime(application.updated_at)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Employment
                  </p>
                  <p className="mt-1">{formatStatus(application.job.employment_type)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Work mode
                  </p>
                  <p className="mt-1">
                    {application.job.is_remote ? "Remote" : application.job.location || "On-site"}
                  </p>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Cover letter
                </h3>
                <p className="mt-2 whitespace-pre-line leading-relaxed text-muted-foreground">
                  {application.cover_letter || "No cover letter submitted."}
                </p>
              </div>

              <div className="flex items-start gap-2 rounded-lg border border-border p-3 text-xs text-muted-foreground">
                <FileText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {application.resume_id
                  ? "A resume is attached. Files are not downloadable from monitoring screens; metadata is only visible to the owning student and the recruiter who received the application."
                  : "No resume was attached to this application."}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Pipeline timeline</CardTitle>
            </CardHeader>
            <CardContent>
              {events.length === 0 ? (
                <p className="text-sm text-muted-foreground">No status events recorded.</p>
              ) : (
                <ol className="space-y-4">
                  {events.map((event) => (
                    <li
                      key={event.id}
                      className="relative border-l border-border pb-1 pl-4 last:pb-0"
                    >
                      <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                      <div className="flex flex-wrap items-center gap-2">
                        <ApplicationStatusBadge status={event.to_status} />
                        {event.from_status ? (
                          <span className="text-xs text-muted-foreground">
                            from {formatStatus(event.from_status)}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatDateTime(event.created_at)}
                        {event.actor_name ? ` · ${event.actor_name}` : ""}
                      </p>
                      {event.note ? (
                        <p className="mt-1 text-sm text-muted-foreground">{event.note}</p>
                      ) : null}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Candidate</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                  <UserRound className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <Link
                    to={`/admin/users/${application.student.id}`}
                    className="font-medium hover:underline"
                  >
                    {application.student.full_name}
                  </Link>
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Mail className="h-3 w-3" aria-hidden /> {application.student.email}
                  </p>
                </div>
              </div>
              {application.student.headline ? (
                <p className="text-muted-foreground">{application.student.headline}</p>
              ) : null}
              {application.student.location ? (
                <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <MapPin className="h-3 w-3" aria-hidden /> {application.student.location}
                </p>
              ) : null}
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link to={`/admin/users/${application.student.id}`}>Open candidate account</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Job</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                  <BriefcaseBusiness className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <Link
                    to={`/admin/jobs/${application.job.id}`}
                    className="font-medium hover:underline"
                  >
                    {application.job.title}
                  </Link>
                  <p className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Building2 className="h-3 w-3" aria-hidden /> {application.job.company_name}
                  </p>
                </div>
              </div>
              <Button asChild variant="outline" size="sm" className="w-full">
                <Link to={`/admin/jobs/${application.job.id}`}>Open job record</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-start gap-3 p-5 text-xs text-muted-foreground">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Application pipeline changes are owned by recruiters. Administrators monitor states
              and can moderate the associated job but cannot alter candidate statuses.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
