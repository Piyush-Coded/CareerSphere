import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquareText, Plus, Sparkles } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { InterviewStatusBadge } from "@/components/data/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatDate, formatStatus } from "@/lib/utils";
import { interviewsApi, jobsApi, studentKeys } from "../api";
import {
  interviewStartSchema,
  type InterviewStartValues,
} from "../schemas";

const PAGE_SIZE = 10;

function StartInterviewDialog({
  open,
  onOpenChange,
  onStarted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStarted: (sessionId: string) => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const jobsQuery = useQuery({
    queryKey: studentKeys.jobs({ page: 1, size: 50, sort: "newest" }),
    queryFn: () => jobsApi.list({ page: 1, size: 50, sort: "newest" }),
    enabled: open,
  });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<InterviewStartValues>({
    resolver: zodResolver(interviewStartSchema),
    defaultValues: { role_title: "", difficulty: "mid", job_id: "" },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ role_title: "", difficulty: "mid", job_id: "" });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: (values: InterviewStartValues) =>
      interviewsApi.start({
        role_title: values.role_title.trim(),
        difficulty: values.difficulty,
        job_id: values.job_id || null,
      }),
    onSuccess: (session) => {
      void queryClient.invalidateQueries({ queryKey: ["student", "interviews"] });
      void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
      onOpenChange(false);
      onStarted(session.id);
    },
  });

  async function onSubmit(values: InterviewStartValues) {
    setServerError(null);
    try {
      await mutation.mutateAsync(values);
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  const jobs = jobsQuery.data?.items ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start a practice interview</DialogTitle>
          <DialogDescription>
            Questions are generated for the role and difficulty you choose, then scored against
            your answers.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError ? <Alert>{serverError}</Alert> : null}
          <div className="space-y-2">
            <Label htmlFor="interview-job">Practice for a job (optional)</Label>
            <Select
              id="interview-job"
              {...register("job_id", {
                onChange: (event) => {
                  const job = jobs.find((item) => item.id === event.target.value);
                  if (job) setValue("role_title", job.title, { shouldValidate: true });
                },
              })}
            >
              <option value="">No specific job</option>
              {jobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} · {job.company.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="role_title">Role title</Label>
            <Input
              id="role_title"
              placeholder="Frontend Engineer"
              {...register("role_title")}
              aria-invalid={Boolean(errors.role_title)}
            />
            {errors.role_title ? (
              <p className="text-xs text-destructive">{errors.role_title.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="difficulty">Difficulty</Label>
            <Select id="difficulty" {...register("difficulty")}>
              <option value="entry">Entry</option>
              <option value="mid">Mid</option>
              <option value="senior">Senior</option>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              <Sparkles className="h-4 w-4" aria-hidden /> Start session
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function InterviewsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [startOpen, setStartOpen] = useState(false);

  const interviewsQuery = useQuery({
    queryKey: studentKeys.interviews(page, PAGE_SIZE),
    queryFn: () => interviewsApi.list({ page, size: PAGE_SIZE }),
  });

  const sessions = interviewsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview practice"
        description="Practise with role-specific questions, submit answers and review scored feedback."
        actions={
          <Button onClick={() => setStartOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden /> New session
          </Button>
        }
      />

      {interviewsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : interviewsQuery.isError ? (
        <ErrorState
          title="Interview sessions unavailable"
          message={normalizeError(interviewsQuery.error).message}
          onRetry={() => void interviewsQuery.refetch()}
        />
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={MessageSquareText}
          title="No practice sessions yet"
          description="Start a session to answer real interview questions and get structured feedback."
          action={
            <Button onClick={() => setStartOpen(true)}>
              <Sparkles className="h-4 w-4" aria-hidden /> Start practising
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sessions.map((session) => {
            const answered = session.answers.length;
            const total = session.questions.length;
            return (
              <Card key={session.id}>
                <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        to={`/student/interviews/${session.id}`}
                        className="truncate text-sm font-semibold hover:underline"
                      >
                        {session.role_title}
                      </Link>
                      <InterviewStatusBadge status={session.status} />
                    </div>
                    <p className="mt-0.5 text-xs capitalize text-muted-foreground">
                      {formatStatus(session.difficulty)} difficulty · started{" "}
                      {formatDate(session.created_at)} · {answered}/{total} answered
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    {session.overall_score != null ? (
                      <Badge variant={session.overall_score >= 70 ? "success" : "warning"}>
                        {Math.round(session.overall_score)}/100
                      </Badge>
                    ) : null}
                    <Button asChild variant="outline" size="sm">
                      <Link to={`/student/interviews/${session.id}`}>
                        {session.status === "completed" ? "View feedback" : "Continue"}
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <Pagination
            page={interviewsQuery.data?.page ?? page}
            pages={interviewsQuery.data?.pages ?? 1}
            total={interviewsQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="sessions"
          />
        </div>
      )}

      <StartInterviewDialog
        open={startOpen}
        onOpenChange={setStartOpen}
        onStarted={(sessionId) => navigate(`/student/interviews/${sessionId}`)}
      />
    </div>
  );
}
