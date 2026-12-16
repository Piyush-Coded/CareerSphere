import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Video,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { ApplicationStatusBadge, ResumeStatusBadge } from "@/components/data/StatusBadge";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { ScheduledInterview } from "@/lib/api/types";
import { formatBytes, saveBlob } from "@/lib/files";
import { formatDate, formatDateTime, formatStatus } from "@/lib/utils";
import { applicantsApi, recruiterKeys, schedulesApi } from "../api";
import { ScheduleInterviewDialog } from "../components/ScheduleInterviewDialog";
import { StatusUpdateDialog } from "../components/StatusUpdateDialog";
import { MODE_LABELS, nextStatuses, scheduleStatusLabel } from "../utils";

const modeIcons = { video: Video, phone: Phone, onsite: MapPin };

export function RecruiterApplicantDetailPage() {
  const { applicationId } = useParams();
  const queryClient = useQueryClient();
  const [statusOpen, setStatusOpen] = useState(false);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleTarget, setScheduleTarget] = useState<ScheduledInterview | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const applicationQuery = useQuery({
    queryKey: recruiterKeys.applicant(applicationId ?? ""),
    queryFn: () => applicantsApi.get(applicationId as string),
    enabled: Boolean(applicationId),
  });
  const application = applicationQuery.data;

  const profileQuery = useQuery({
    queryKey: recruiterKeys.applicantProfile(application?.student.id ?? ""),
    queryFn: () => applicantsApi.profile(application!.student.id),
    enabled: Boolean(application?.student.id),
  });

  const resumeQuery = useQuery({
    queryKey: ["recruiter", "resume", application?.resume_id],
    queryFn: () => applicantsApi.resume(application!.resume_id as string),
    enabled: Boolean(application?.resume_id),
  });

  const schedulesQuery = useQuery({
    queryKey: recruiterKeys.schedules({ applicationId, size: 20 }),
    queryFn: () => schedulesApi.list({ applicationId, size: 20 }),
    enabled: Boolean(applicationId),
  });

  const download = useMutation({
    mutationFn: (resumeId: string) => applicantsApi.downloadResume(resumeId),
    onSuccess: ({ blob, filename }) => {
      setActionError(null);
      saveBlob(blob, filename);
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  const interviewMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "completed" | "no_show" }) =>
      schedulesApi.update(id, { status }),
    onSuccess: () => {
      setActionError(null);
      invalidateSchedules();
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => schedulesApi.cancel(id),
    onSuccess: () => {
      setActionError(null);
      invalidateSchedules();
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  function invalidateSchedules() {
    void queryClient.invalidateQueries({ queryKey: ["recruiter", "interview-schedules"] });
    void queryClient.invalidateQueries({ queryKey: recruiterKeys.analytics });
    if (application) {
      void queryClient.invalidateQueries({ queryKey: recruiterKeys.applicant(application.id) });
    }
  }

  if (applicationQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20" />
        <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
          <Skeleton className="h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (applicationQuery.isError || !application) {
    return (
      <ErrorState
        title="Application unavailable"
        message={
          applicationQuery.error
            ? normalizeError(applicationQuery.error).message
            : "This application could not be loaded."
        }
        onRetry={() => void applicationQuery.refetch()}
      />
    );
  }

  const profile = profileQuery.data;
  const resume = resumeQuery.data;
  const schedules = schedulesQuery.data?.items ?? [];
  const activeInterview = schedules.find((item) => item.status === "scheduled") ?? null;
  const canMove = nextStatuses(application.status).length > 0;
  const canSchedule = ["applied", "screening", "interview"].includes(application.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title={application.student.full_name}
        description={`${application.job.title} at ${application.job.company_name}`}
        actions={
          <Button asChild variant="outline">
            <Link to="/recruiter/applicants">
              <ArrowLeft className="h-4 w-4" aria-hidden /> All applicants
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <ApplicationStatusBadge status={application.status} />
        {application.match_score != null ? (
          <Badge variant="outline">{Math.round(application.match_score)}% match</Badge>
        ) : null}
        <span className="text-sm text-muted-foreground">
          Applied {formatDate(application.created_at)}
        </span>
      </div>

      {actionError ? <Alert>{actionError}</Alert> : null}

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Candidate</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
                <a
                  href={`mailto:${application.student.email}`}
                  className="inline-flex items-center gap-1.5 hover:text-foreground"
                >
                  <Mail className="h-4 w-4" aria-hidden /> {application.student.email}
                </a>
                {profile?.location ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4" aria-hidden /> {profile.location}
                  </span>
                ) : null}
              </div>

              {profileQuery.isLoading ? (
                <Skeleton className="h-24" />
              ) : profileQuery.isError || !profile ? (
                <p className="text-sm text-muted-foreground">
                  This candidate has not completed a public profile yet.
                </p>
              ) : (
                <>
                  <div>
                    <h3 className="text-sm font-semibold">
                      {profile.headline || profile.current_title || "Candidate overview"}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {profile.years_experience} year
                      {profile.years_experience === 1 ? "" : "s"} experience
                      {profile.education_level ? ` Â· ${profile.education_level}` : ""}
                    </p>
                  </div>
                  {profile.bio ? (
                    <p className="text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>
                  ) : null}

                  {profile.skills.length > 0 ? (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Skills
                      </h4>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {profile.skills.map((item) => (
                          <Badge key={item.skill.id} variant="secondary">
                            {item.skill.name}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  {profile.experience.length > 0 ? (
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Experience
                      </h4>
                      <ul className="mt-2 space-y-3">
                        {profile.experience.map((item) => (
                          <li key={item.id} className="text-sm">
                            <p className="font-medium">
                              {item.title} Â· {item.company}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(item.start_date)} â€“{" "}
                              {item.is_current ? "Present" : formatDate(item.end_date)}
                            </p>
                            {item.description ? (
                              <p className="mt-1 text-sm text-muted-foreground">
                                {item.description}
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {profile.education.length > 0 ? (
                    <div>
                      <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <GraduationCap className="h-3.5 w-3.5" aria-hidden /> Education
                      </h4>
                      <ul className="mt-2 space-y-2">
                        {profile.education.map((item) => (
                          <li key={item.id} className="text-sm">
                            <p className="font-medium">{item.institution}</p>
                            <p className="text-xs text-muted-foreground">
                              {item.degree}
                              {item.field_of_study ? ` Â· ${item.field_of_study}` : ""} Â·{" "}
                              {item.start_year ?? "?"}â€“{item.end_year ?? "present"}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cover letter</CardTitle>
            </CardHeader>
            <CardContent>
              {application.cover_letter ? (
                <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
                  {application.cover_letter}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">No cover letter was submitted.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status timeline</CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="space-y-4">
                {application.events.map((event, index) => (
                  <li key={event.id} className="flex gap-3">
                    <span className="mt-1 flex flex-col items-center">
                      <span
                        className={
                          index === application.events.length - 1
                            ? "h-2.5 w-2.5 rounded-full bg-primary"
                            : "h-2.5 w-2.5 rounded-full bg-border"
                        }
                      />
                      {index < application.events.length - 1 ? (
                        <span className="h-full w-px flex-1 bg-border" />
                      ) : null}
                    </span>
                    <div className="min-w-0 pb-1">
                      <p className="text-sm font-medium">
                        {event.from_status
                          ? `${formatStatus(event.from_status)} â†’ ${formatStatus(event.to_status)}`
                          : formatStatus(event.to_status)}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(event.created_at)}
                        {event.actor_name ? ` Â· ${event.actor_name}` : ""}
                      </p>
                      {event.note ? (
                        <p className="mt-1 text-sm text-muted-foreground">{event.note}</p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Pipeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button className="w-full" disabled={!canMove} onClick={() => setStatusOpen(true)}>
                Update status
              </Button>
              {!canMove ? (
                <p className="text-xs text-muted-foreground">
                  This application is in a final state and cannot move further.
                </p>
              ) : null}
              {application.match_score != null ? (
                <div className="space-y-1.5 pt-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Match score</span>
                    <span>{Math.round(application.match_score)}%</span>
                  </div>
                  <Progress value={application.match_score} label="Match score" />
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Resume</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {!application.resume_id ? (
                <p className="text-sm text-muted-foreground">
                  No resume was attached to this application.
                </p>
              ) : resumeQuery.isLoading ? (
                <Skeleton className="h-16" />
              ) : resumeQuery.isError ? (
                <p className="text-sm text-muted-foreground">
                  {normalizeError(resumeQuery.error).message}
                </p>
              ) : resume ? (
                <>
                  <div className="flex items-start gap-3">
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <FileText className="h-5 w-5" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{resume.filename}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(resume.size_bytes)} Â· {resume.mime_type}
                      </p>
                      <div className="mt-1">
                        <ResumeStatusBadge status={resume.status} />
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    className="w-full"
                    loading={download.isPending}
                    onClick={() => download.mutate(resume.id)}
                  >
                    <Download className="h-4 w-4" aria-hidden /> Download resume
                  </Button>
                </>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Interview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {activeInterview ? (
                <>
                  <div className="rounded-md border border-border p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-sm font-medium">
                        {(() => {
                          const Icon = modeIcons[activeInterview.mode];
                          return <Icon className="h-4 w-4" aria-hidden />;
                        })()}
                        {MODE_LABELS[activeInterview.mode]}
                      </span>
                      <Badge variant="warning">{scheduleStatusLabel(activeInterview.status)}</Badge>
                    </div>
                    <p className="mt-1 text-sm">{formatDateTime(activeInterview.scheduled_at)}</p>
                    <p className="text-xs text-muted-foreground">
                      {activeInterview.duration_minutes} minutes
                      {activeInterview.location ? ` Â· ${activeInterview.location}` : ""}
                    </p>
                    {activeInterview.notes ? (
                      <p className="mt-2 text-xs text-muted-foreground">{activeInterview.notes}</p>
                    ) : null}
                  </div>
                  <div className="grid gap-2">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setScheduleTarget(activeInterview);
                        setScheduleOpen(true);
                      }}
                    >
                      <CalendarClock className="h-4 w-4" aria-hidden /> Reschedule
                    </Button>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        loading={
                          interviewMutation.isPending &&
                          interviewMutation.variables?.id === activeInterview.id &&
                          interviewMutation.variables?.status === "completed"
                        }
                        onClick={() =>
                          interviewMutation.mutate({
                            id: activeInterview.id,
                            status: "completed",
                          })
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden /> Completed
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        loading={
                          interviewMutation.isPending &&
                          interviewMutation.variables?.id === activeInterview.id &&
                          interviewMutation.variables?.status === "no_show"
                        }
                        onClick={() =>
                          interviewMutation.mutate({ id: activeInterview.id, status: "no_show" })
                        }
                      >
                        <XCircle className="h-4 w-4" aria-hidden /> No-show
                      </Button>
                    </div>
                    <ConfirmDialog
                      trigger={
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive hover:text-destructive"
                        >
                          Cancel interview
                        </Button>
                      }
                      title="Cancel this interview?"
                      description="The candidate is notified immediately. You can schedule a new interview afterwards."
                      confirmLabel="Cancel interview"
                      dangerous
                      onConfirm={() => cancelMutation.mutateAsync(activeInterview.id)}
                    />
                  </div>
                </>
              ) : canSchedule ? (
                <>
                  <p className="text-sm text-muted-foreground">
                    No interview scheduled for this application.
                  </p>
                  <Button
                    className="w-full"
                    onClick={() => {
                      setScheduleTarget(null);
                      setScheduleOpen(true);
                    }}
                  >
                    <CalendarClock className="h-4 w-4" aria-hidden /> Schedule interview
                  </Button>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Interviews can be scheduled while an application is applied, screening or in
                  interview.
                </p>
              )}

              {schedules.length > 0 ? (
                <div className="space-y-2 border-t border-border pt-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    History
                  </p>
                  {schedules
                    .filter((item) => item.id !== activeInterview?.id)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Clock className="h-3.5 w-3.5" aria-hidden />
                          {formatDateTime(item.scheduled_at)}
                        </span>
                        <Badge
                          variant={
                            item.status === "completed"
                              ? "success"
                              : item.status === "cancelled"
                                ? "outline"
                                : "destructive"
                          }
                        >
                          {scheduleStatusLabel(item.status)}
                        </Badge>
                      </div>
                    ))}
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </div>

      {statusOpen ? (
        <StatusUpdateDialog
          application={application}
          open={statusOpen}
          onOpenChange={setStatusOpen}
        />
      ) : null}

      {scheduleOpen ? (
        <ScheduleInterviewDialog
          interview={scheduleTarget}
          applicationId={application.id}
          lockApplication
          open={scheduleOpen}
          onOpenChange={setScheduleOpen}
        />
      ) : null}
    </div>
  );
}
