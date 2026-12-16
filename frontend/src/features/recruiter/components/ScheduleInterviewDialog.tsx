import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, Loader2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { normalizeError } from "@/lib/api/errors";
import type {
  ScheduledInterview,
  ScheduledInterviewCreate,
  ScheduledInterviewUpdate,
} from "@/lib/api/types";
import { applicantsApi, recruiterKeys, schedulesApi } from "../api";
import { scheduleSchema } from "../schemas";
import { localDateTimeToIso, toDateTimeLocal } from "../utils";

interface ScheduleFormState {
  application_id: string;
  scheduled_at: string;
  duration_minutes: string;
  mode: "video" | "phone" | "onsite";
  location: string;
  notes: string;
}

function initialValues(interview?: ScheduledInterview | null): ScheduleFormState {
  const start = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
  start.setMinutes(0, 0, 0);
  return {
    application_id: interview?.application_id ?? "",
    scheduled_at: interview
      ? toDateTimeLocal(interview.scheduled_at)
      : toDateTimeLocal(start.toISOString()),
    duration_minutes: String(interview?.duration_minutes ?? 45),
    mode: interview?.mode ?? "video",
    location: interview?.location ?? "",
    notes: interview?.notes ?? "",
  };
}

export function ScheduleInterviewDialog({
  open,
  onOpenChange,
  interview,
  applicationId,
  lockApplication = false,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interview?: ScheduledInterview | null;
  applicationId?: string;
  lockApplication?: boolean;
  onSaved?: (saved: ScheduledInterview) => void;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<ScheduleFormState>(() => ({
    ...initialValues(interview),
    application_id: interview?.application_id ?? applicationId ?? "",
  }));
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);

  const applications = useQuery({
    queryKey: recruiterKeys.applicants({ size: 100 }),
    queryFn: () => applicantsApi.list({ size: 100 }),
    enabled: open && !interview && !applicationId,
  });

  const eligible = (applications.data?.items ?? []).filter((application) =>
    ["applied", "screening", "interview"].includes(application.status),
  );

  const mutation = useMutation({
    mutationFn: async (payload: ScheduledInterviewCreate) => {
      if (interview) {
        const changes: ScheduledInterviewUpdate = {
          scheduled_at: payload.scheduled_at,
          duration_minutes: payload.duration_minutes,
          mode: payload.mode,
          location: payload.location,
          notes: payload.notes,
        };
        return schedulesApi.update(interview.id, changes);
      }
      return schedulesApi.create(payload);
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["recruiter", "interview-schedules"] });
      void queryClient.invalidateQueries({ queryKey: recruiterKeys.analytics });
      if (saved.application_id) {
        void queryClient.invalidateQueries({
          queryKey: recruiterKeys.applicant(saved.application_id),
        });
        void queryClient.invalidateQueries({ queryKey: ["recruiter", "applicants"] });
      }
      onSaved?.(saved);
      setServerError(null);
      setFieldErrors({});
      onOpenChange(false);
    },
    onError: (error) => {
      const normalized = normalizeError(error);
      setServerError(normalized.message);
      setFieldErrors(normalized.fieldErrors);
    },
  });

  function set<K extends keyof ScheduleFormState>(key: K, value: ScheduleFormState[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function submit() {
    setServerError(null);
    const parsed = scheduleSchema.safeParse({
      application_id: values.application_id,
      scheduled_at: values.scheduled_at,
      duration_minutes: values.duration_minutes,
      mode: values.mode,
      location: values.location,
      notes: values.notes,
    });
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (key && !errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    const payload: ScheduledInterviewCreate = {
      application_id: parsed.data.application_id,
      scheduled_at: localDateTimeToIso(parsed.data.scheduled_at),
      duration_minutes: parsed.data.duration_minutes,
      mode: parsed.data.mode,
      location: parsed.data.location.trim() || null,
      notes: parsed.data.notes.trim() || null,
    };
    mutation.mutate(payload);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{interview ? "Reschedule interview" : "Schedule interview"}</DialogTitle>
          <DialogDescription>
            The candidate is notified immediately. Times are shown in your local timezone.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {serverError ? <Alert>{serverError}</Alert> : null}

          {!interview && !lockApplication ? (
            <div className="space-y-2">
              <Label htmlFor="schedule-application">Application</Label>
              <Select
                id="schedule-application"
                value={values.application_id}
                onChange={(event) => set("application_id", event.target.value)}
                disabled={applications.isLoading}
              >
                <option value="">
                  {applications.isLoading ? "Loading applicants…" : "Choose an application"}
                </option>
                {eligible.map((application) => (
                  <option key={application.id} value={application.id}>
                    {application.student.full_name} · {application.job.title}
                  </option>
                ))}
              </Select>
              {eligible.length === 0 && !applications.isLoading ? (
                <p className="text-xs text-muted-foreground">
                  No eligible applications yet. Only applied, screening or interview candidates can
                  be scheduled.
                </p>
              ) : null}
              {fieldErrors.application_id ? (
                <p className="text-xs text-destructive">{fieldErrors.application_id}</p>
              ) : null}
            </div>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="schedule-when">Date and time</Label>
              <Input
                id="schedule-when"
                type="datetime-local"
                value={values.scheduled_at}
                onChange={(event) => set("scheduled_at", event.target.value)}
              />
              {fieldErrors.scheduled_at ? (
                <p className="text-xs text-destructive">{fieldErrors.scheduled_at}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="schedule-duration">Duration (minutes)</Label>
              <Input
                id="schedule-duration"
                type="number"
                min={15}
                max={480}
                step={15}
                value={values.duration_minutes}
                onChange={(event) => set("duration_minutes", event.target.value)}
              />
              {fieldErrors.duration_minutes ? (
                <p className="text-xs text-destructive">{fieldErrors.duration_minutes}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="schedule-mode">Format</Label>
              <Select
                id="schedule-mode"
                value={values.mode}
                onChange={(event) => set("mode", event.target.value as ScheduleFormState["mode"])}
              >
                <option value="video">Video call</option>
                <option value="phone">Phone call</option>
                <option value="onsite">On-site</option>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="schedule-location">Meeting link or address</Label>
              <Input
                id="schedule-location"
                value={values.location}
                onChange={(event) => set("location", event.target.value)}
                placeholder="https://meet.example.com/interview or office address"
              />
              {fieldErrors.location ? (
                <p className="text-xs text-destructive">{fieldErrors.location}</p>
              ) : null}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="schedule-notes">Notes for the candidate</Label>
              <Textarea
                id="schedule-notes"
                rows={3}
                value={values.notes}
                onChange={(event) => set("notes", event.target.value)}
                placeholder="What to prepare, who they will meet, and how the session runs."
              />
              {fieldErrors.notes ? (
                <p className="text-xs text-destructive">{fieldErrors.notes}</p>
              ) : null}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={mutation.isPending}>
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <CalendarClock className="h-4 w-4" aria-hidden />
            )}
            {interview ? "Save changes" : "Schedule interview"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
