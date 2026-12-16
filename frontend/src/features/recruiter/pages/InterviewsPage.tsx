import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  CalendarPlus,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Video,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { ScheduledInterview, ScheduledInterviewStatus } from "@/lib/api/types";
import { formatDateTime } from "@/lib/utils";
import { recruiterKeys, schedulesApi } from "../api";
import { ScheduleInterviewDialog } from "../components/ScheduleInterviewDialog";
import { MODE_LABELS, scheduleStatusLabel } from "../utils";

const PAGE_SIZE = 10;

const modeIcons = { video: Video, phone: Phone, onsite: MapPin };

type StatusFilter = ScheduledInterviewStatus | "";

export function RecruiterInterviewsPage() {
  const queryClient = useQueryClient();
  const [upcoming, setUpcoming] = useState(true);
  const [statusInput, setStatusInput] = useState<StatusFilter>("");
  const [page, setPage] = useState(1);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleTarget, setScheduleTarget] = useState<ScheduledInterview | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const filters = {
    upcoming: upcoming || undefined,
    status: upcoming ? undefined : statusInput || undefined,
    page,
    size: PAGE_SIZE,
  };

  const schedulesQuery = useQuery({
    queryKey: recruiterKeys.schedules(filters),
    queryFn: () => schedulesApi.list(filters),
  });

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["recruiter", "interview-schedules"] });
    void queryClient.invalidateQueries({ queryKey: recruiterKeys.analytics });
  }

  const updateMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "completed" | "no_show" }) =>
      schedulesApi.update(id, { status }),
    onSuccess: () => {
      setActionError(null);
      invalidate();
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => schedulesApi.cancel(id),
    onSuccess: () => {
      setActionError(null);
      invalidate();
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  const interviews = schedulesQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview schedule"
        description="Plan, reschedule and close out interviews across your open roles."
        actions={
          <Button
            onClick={() => {
              setScheduleTarget(null);
              setScheduleOpen(true);
            }}
          >
            <CalendarPlus className="h-4 w-4" aria-hidden /> Schedule interview
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input"
                checked={upcoming}
                onChange={(event) => {
                  setUpcoming(event.target.checked);
                  setPage(1);
                }}
              />
              Upcoming only
            </label>
            <div className="space-y-2">
              <Label htmlFor="interview-status">Status</Label>
              <Select
                id="interview-status"
                value={statusInput}
                disabled={upcoming}
                onChange={(event) => {
                  setStatusInput(event.target.value as StatusFilter);
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
                <option value="no_show">No-show</option>
              </Select>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            {schedulesQuery.data?.total ?? 0} interview
            {(schedulesQuery.data?.total ?? 0) === 1 ? "" : "s"}
          </p>
        </CardContent>
      </Card>

      {actionError ? <Alert>{actionError}</Alert> : null}

      {schedulesQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-36" />
          ))}
        </div>
      ) : schedulesQuery.isError ? (
        <ErrorState
          title="Interviews unavailable"
          message={normalizeError(schedulesQuery.error).message}
          onRetry={() => void schedulesQuery.refetch()}
        />
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={upcoming ? "No upcoming interviews" : "No interviews found"}
          description={
            upcoming
              ? "Schedule an interview from an applicant, or turn off the upcoming filter to review history."
              : "Interviews you schedule will appear here with their history."
          }
          action={
            upcoming ? (
              <Button
                onClick={() => {
                  setScheduleTarget(null);
                  setScheduleOpen(true);
                }}
              >
                Schedule interview
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {interviews.map((interview) => {
            const ModeIcon = modeIcons[interview.mode];
            const active = interview.status === "scheduled";
            const pendingUpdate =
              updateMutation.isPending && updateMutation.variables?.id === interview.id;
            return (
              <Card key={interview.id}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/recruiter/applicants/${interview.application_id}`}
                          className="text-base font-semibold tracking-tight hover:underline"
                        >
                          {interview.application.student.full_name}
                        </Link>
                        <Badge
                          variant={
                            interview.status === "completed"
                              ? "success"
                              : interview.status === "scheduled"
                                ? "warning"
                                : interview.status === "cancelled"
                                  ? "outline"
                                  : "destructive"
                          }
                        >
                          {scheduleStatusLabel(interview.status)}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {interview.application.job.title} · {interview.application.job.company_name}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          <CalendarClock className="h-4 w-4 text-muted-foreground" aria-hidden />
                          {formatDateTime(interview.scheduled_at)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <Clock className="h-4 w-4" aria-hidden />
                          {interview.duration_minutes} min
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                          <ModeIcon className="h-4 w-4" aria-hidden />
                          {MODE_LABELS[interview.mode]}
                        </span>
                      </div>
                      {interview.location ? (
                        <p className="text-xs text-muted-foreground">{interview.location}</p>
                      ) : null}
                      {interview.notes ? (
                        <p className="text-sm text-muted-foreground">{interview.notes}</p>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/recruiter/applicants/${interview.application_id}`}>
                          Applicant
                        </Link>
                      </Button>
                      {active ? (
                        <>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setScheduleTarget(interview);
                              setScheduleOpen(true);
                            }}
                          >
                            Reschedule
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            loading={
                              pendingUpdate && updateMutation.variables?.status === "completed"
                            }
                            onClick={() =>
                              updateMutation.mutate({ id: interview.id, status: "completed" })
                            }
                          >
                            <CheckCircle2 className="h-4 w-4" aria-hidden /> Completed
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            loading={
                              pendingUpdate && updateMutation.variables?.status === "no_show"
                            }
                            onClick={() =>
                              updateMutation.mutate({ id: interview.id, status: "no_show" })
                            }
                          >
                            <XCircle className="h-4 w-4" aria-hidden /> No-show
                          </Button>
                          <ConfirmDialog
                            trigger={
                              <Button
                                size="sm"
                                variant="ghost"
                                className="text-destructive hover:text-destructive"
                              >
                                Cancel
                              </Button>
                            }
                            title="Cancel this interview?"
                            description="The candidate is notified immediately. You can schedule a new interview afterwards."
                            confirmLabel="Cancel interview"
                            dangerous
                            onConfirm={() => cancelMutation.mutateAsync(interview.id)}
                          />
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setScheduleTarget(null);
                            setScheduleOpen(true);
                          }}
                        >
                          New interview
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <Pagination
            page={schedulesQuery.data?.page ?? page}
            pages={schedulesQuery.data?.pages ?? 1}
            total={schedulesQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="interviews"
          />
        </div>
      )}

      {scheduleOpen ? (
        <ScheduleInterviewDialog
          interview={scheduleTarget}
          open={scheduleOpen}
          onOpenChange={setScheduleOpen}
        />
      ) : null}
    </div>
  );
}
