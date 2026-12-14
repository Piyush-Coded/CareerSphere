import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import type { Application, Job, Resume } from "@/lib/api/types";
import { applicationsApi } from "../api";
import { applySchema, type ApplyValues } from "../schemas";

export function ApplyDialog({
  job,
  resumes,
  open,
  onOpenChange,
  onApplied,
}: {
  job: Job;
  resumes: Resume[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApplied: (application: Application) => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const primary = resumes.find((resume) => resume.is_primary) ?? resumes[0];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ApplyValues>({
    resolver: zodResolver(applySchema),
    defaultValues: { resume_id: primary?.id ?? "", cover_letter: "" },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ resume_id: primary?.id ?? "", cover_letter: "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const mutation = useMutation({
    mutationFn: applicationsApi.create,
    onSuccess: (application) => {
      void queryClient.invalidateQueries({ queryKey: ["student", "applications"] });
      void queryClient.invalidateQueries({ queryKey: ["student", "jobs"] });
      void queryClient.invalidateQueries({ queryKey: ["student", "analytics"] });
      void queryClient.invalidateQueries({ queryKey: ["student", "notifications"] });
      onApplied(application);
    },
  });

  async function onSubmit(values: ApplyValues) {
    setServerError(null);
    try {
      await mutation.mutateAsync({
        job_id: job.id,
        resume_id: values.resume_id || undefined,
        cover_letter: values.cover_letter.trim() || undefined,
      });
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply to {job.title}</DialogTitle>
          <DialogDescription>
            {job.company.name}
            {job.location ? ` · ${job.location}` : ""}
            {job.is_remote ? " · Remote" : ""}
          </DialogDescription>
        </DialogHeader>

        <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError ? <Alert>{serverError}</Alert> : null}

          {resumes.length === 0 ? (
            <Alert variant="info">
              You have no resumes yet. You can still apply, but adding a resume helps recruiters
              evaluate your profile.{" "}
              <Link to="/student/resumes" className="font-medium underline underline-offset-2">
                Upload a resume
              </Link>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="resume_id">Resume</Label>
            <Select id="resume_id" {...register("resume_id")}>
              <option value="">No resume attached</option>
              {resumes.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.filename}
                  {resume.is_primary ? " (primary)" : ""}
                </option>
              ))}
            </Select>
            {errors.resume_id ? (
              <p className="text-xs text-destructive">{errors.resume_id.message}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="cover_letter">Cover letter (optional)</Label>
            <Textarea
              id="cover_letter"
              rows={6}
              placeholder="Why are you a strong fit for this role?"
              aria-invalid={Boolean(errors.cover_letter)}
              {...register("cover_letter")}
            />
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Maximum 4,000 characters.</span>
              {errors.cover_letter ? (
                <span className="text-destructive">{errors.cover_letter.message}</span>
              ) : null}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Submit application
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
