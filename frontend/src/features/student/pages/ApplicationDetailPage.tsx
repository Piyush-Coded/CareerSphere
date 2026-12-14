import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Building2, CalendarClock, MapPin, Undo2 } from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
import { ApplicationStatusBadge } from "@/components/data/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { normalizeError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import { applicationsApi, studentKeys } from "../api";
import { canWithdraw } from "../utils";

export function ApplicationDetailPage() {
  const { applicationId } = useParams<{ applicationId: string }>();
  const queryClient = useQueryClient();
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [note, setNote] = useState("");
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const applicationQuery = useQuery({
    queryKey: studentKeys.application(applicationId ?? ""),
    queryFn: () => applicationsApi.get(applicationId as string),
    enabled: Boolean(applicationId),
  });

  const withdrawMutation = useMutation({
    mutationFn: (application: string) => applicationsApi.withdraw(application, note),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["student", "applications"] });
      void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
      void queryClient.invalidateQueries({ queryKey: ["student", "notifications"] });
      setWithdrawOpen(false);
      setNote("");
      setNotice("Application withdrawn. The recruiter has been notified.");
    },
    onError: (error) => setWithdrawError(normalizeError(error).message),
  });

  if (applicationQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-40" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Skeleton className="h-96" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (applicationQuery.isError || !applicationQuery.data) {
    const error = normalizeError(applicationQuery.error);
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/student/applications">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to applications
          </Link>
        </Button>
        <ErrorState
          title={error.status === 404 ? "Application not found" : "Application unavailable"}
          message={
            error.status === 404
              ? "This application does not exist or does not belong to your account."
              : error.message
          }
          onRetry={
            error.status === 404 ? undefined : () => void applicationQuery.refetch()
          }
        />
      </div>
    );
  }

  const application = applicationQuery.data;
  const events = [...application.events].sort(
    (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
  );
  const jobIsPublic = application.job.status === "published";

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/student/applications">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to applications
        </Link>
      </Button>

      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <PageHeader
        title={application.job.title}
        description={`${application.job.company_name}${
          application.job.location ? ` · ${application.job.location}` : ""
        }`}
        actions={
          <>
            {jobIsPublic ? (
              <Button asChild variant="outline">
                <Link to={`/student/jobs/${application.job.id}`}>View job</Link>
              </Button>
            ) : null}
            {canWithdraw(application.status) ? (
              <Button
                variant="destructive"
                onClick={() => {
                  setWithdrawError(null);
                  setWithdrawOpen(true);
                }}
              >
                <Undo2 className="h-4 w-4" aria-hidden /> Withdraw
              </Button>
            ) : null}
          </>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <ApplicationStatusBadge status={application.status} />
            <Badge variant="outline">{formatStatus(application.job.employment_type)}</Badge>
            {application.job.is_remote ? <Badge variant="outline">Remote</Badge> : null}
            {application.match_score != null ? (
              <span className="text-sm text-muted-foreground">
                {Math.round(application.match_score)}% skill match
              </span>
            ) : null}
          </div>
          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarClock className="h-3.5 w-3.5" aria-hidden />
            Applied {formatDate(application.created_at)} · updated {formatDate(application.updated_at)}
          </p>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle>Status history</CardTitle>
            <p className="text-sm text-muted-foreground">
              Every transition recorded by the backend, in order.
            </p>
          </CardHeader>
          <CardContent>
            {events.length ? (
              <ol className="relative space-y-5 border-l border-border pl-5">
                {events.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[27px] top-1 grid h-3 w-3 place-items-center rounded-full border-2 border-card bg-primary" />
                    <div className="flex flex-wrap items-center gap-2">
                      <ApplicationStatusBadge status={event.to_status} />
                      {event.from_status ? (
                        <span className="text-xs text-muted-foreground">
                          from {formatStatus(event.from_status)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">submitted</span>
                      )}
                      <span className="ml-auto text-xs text-muted-foreground">
                        {formatDateTime(event.created_at)}
                      </span>
                    </div>
                    {event.note ? <p className="mt-1.5 text-sm">{event.note}</p> : null}
                    {event.actor_name ? (
                      <p className="mt-0.5 text-xs text-muted-foreground">by {event.actor_name}</p>
                    ) : null}
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-muted-foreground">No status events recorded yet.</p>
            )}
          </CardContent>
        </Card>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Application details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Company</span>
                <span className="inline-flex items-center gap-1.5 text-right font-medium">
                  <Building2 className="h-3.5 w-3.5" aria-hidden />
                  {application.job.company_name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Location</span>
                <span className="inline-flex items-center gap-1.5 text-right font-medium">
                  <MapPin className="h-3.5 w-3.5" aria-hidden />
                  {application.job.location || "Flexible"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Applied</span>
                <span className="font-medium">{formatDate(application.created_at)}</span>
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted-foreground">Resume</span>
                <span className="font-medium">
                  {application.resume_id ? "Attached" : "Not attached"}
                </span>
              </div>
              {application.match_score != null ? (
                <div className="border-t border-border pt-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Skill match</span>
                    <span className="font-medium">{Math.round(application.match_score)}%</span>
                  </div>
                  <Progress className="mt-2" value={application.match_score} label="Skill match" />
                </div>
              ) : null}
            </CardContent>
          </Card>

          {application.cover_letter ? (
            <Card>
              <CardHeader>
                <CardTitle>Cover letter</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {application.cover_letter}
                </p>
              </CardContent>
            </Card>
          ) : null}
        </aside>
      </div>

      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Withdraw this application?</DialogTitle>
            <DialogDescription>
              The recruiter will be notified. You cannot undo a withdrawal, though you may be able
              to apply again if the job is still published.
            </DialogDescription>
          </DialogHeader>
          {withdrawError ? <Alert>{withdrawError}</Alert> : null}
          <div className="mt-4 space-y-2">
            <label htmlFor="withdraw-note" className="text-sm font-medium">
              Reason (optional)
            </label>
            <Textarea
              id="withdraw-note"
              rows={3}
              maxLength={2000}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Let the recruiter know why you are withdrawing."
            />
            <p className="text-xs text-muted-foreground">{note.length}/2000</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawOpen(false)}>
              Keep application
            </Button>
            <Button
              variant="destructive"
              loading={withdrawMutation.isPending}
              onClick={() => {
                setWithdrawError(null);
                withdrawMutation.mutate(application.id);
              }}
            >
              Withdraw application
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
