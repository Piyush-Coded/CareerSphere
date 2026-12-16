import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Loader2 } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { normalizeError } from "@/lib/api/errors";
import type { Application, ApplicationStatus } from "@/lib/api/types";
import { formatStatus } from "@/lib/utils";
import { applicantsApi, recruiterKeys } from "../api";
import { statusUpdateSchema } from "../schemas";

export function StatusUpdateDialog({
  application,
  open,
  onOpenChange,
  onSaved,
}: {
  application: Application;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved?: (application: Application) => void;
}) {
  const queryClient = useQueryClient();
  const allowed =
    (
      {
        applied: ["screening", "interview", "rejected"],
        screening: ["interview", "offer", "rejected"],
        interview: ["offer", "rejected"],
        offer: ["hired", "rejected"],
      } as Partial<Record<ApplicationStatus, ApplicationStatus[]>>
    )[application.status] ?? [];
  const [status, setStatus] = useState<ApplicationStatus>(allowed[0] ?? "screening");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () =>
      applicantsApi.updateStatus(application.id, { status, note: note.trim() || undefined }),
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["recruiter", "applicants"] });
      void queryClient.invalidateQueries({ queryKey: recruiterKeys.applicant(application.id) });
      void queryClient.invalidateQueries({ queryKey: recruiterKeys.analytics });
      void queryClient.invalidateQueries({ queryKey: ["recruiter", "interview-schedules"] });
      onSaved?.(saved);
      onOpenChange(false);
    },
    onError: (mutationError) => {
      const normalized = normalizeError(mutationError);
      setError(normalized.message);
      setFieldErrors(normalized.fieldErrors);
    },
  });

  function submit() {
    setError(null);
    const parsed = statusUpdateSchema.safeParse({ status, note });
    if (!parsed.success) {
      const errors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".");
        if (key && !errors[key]) errors[key] = issue.message;
      }
      setFieldErrors(errors);
      return;
    }
    mutation.mutate();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move application forward</DialogTitle>
          <DialogDescription>
            {application.student.full_name} · {application.job.title}. The student is notified and
            the change is added to the timeline.
          </DialogDescription>
        </DialogHeader>

        {error ? <Alert>{error}</Alert> : null}

        {allowed.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            This application is in a final state and cannot move further.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-md border border-border p-3 text-sm">
              <span className="font-medium">{formatStatus(application.status)}</span>
              <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="font-medium">{formatStatus(status)}</span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="pipeline-status">New status</Label>
              <Select
                id="pipeline-status"
                value={status}
                onChange={(event) => setStatus(event.target.value as ApplicationStatus)}
              >
                {allowed.map((option) => (
                  <option key={option} value={option}>
                    {formatStatus(option)}
                  </option>
                ))}
              </Select>
              {fieldErrors.status ? (
                <p className="text-xs text-destructive">{fieldErrors.status}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="pipeline-note">Note (optional)</Label>
              <Textarea
                id="pipeline-note"
                rows={3}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Context for the candidate and your team."
              />
              {fieldErrors.note ? (
                <p className="text-xs text-destructive">{fieldErrors.note}</p>
              ) : null}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={mutation.isPending || allowed.length === 0}>
            {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            Update status
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
