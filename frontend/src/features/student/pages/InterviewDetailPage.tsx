import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  MessageSquareText,
  Pencil,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
import { InterviewStatusBadge } from "@/components/data/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { normalizeError } from "@/lib/api/errors";
import { formatDate, formatStatus } from "@/lib/utils";
import type { InterviewQuestion } from "@/lib/api/types";
import { interviewsApi, studentKeys } from "../api";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { interviewAnswerSchema, type InterviewAnswerValues } from "../schemas";

function invalidateInterview(queryClient: ReturnType<typeof useQueryClient>, sessionId: string) {
  void queryClient.invalidateQueries({ queryKey: studentKeys.interview(sessionId) });
  void queryClient.invalidateQueries({ queryKey: ["student", "interviews"] });
  void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
}

function QuestionCard({
  sessionId,
  question,
  answer,
  index,
  disabled,
}: {
  sessionId: string;
  question: InterviewQuestion;
  answer: string;
  index: number;
  disabled: boolean;
}) {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<InterviewAnswerValues>({
    resolver: zodResolver(interviewAnswerSchema),
    defaultValues: { answer },
  });

  const mutation = useMutation({
    mutationFn: (values: InterviewAnswerValues) =>
      interviewsApi.submitAnswer(sessionId, {
        question_id: question.id,
        answer: values.answer.trim(),
      }),
    onSuccess: () => {
      invalidateInterview(queryClient, sessionId);
      setEditing(false);
      setServerError(null);
    },
    onError: (error) => setServerError(normalizeError(error).message),
  });

  async function onSubmit(values: InterviewAnswerValues) {
    setServerError(null);
    try {
      await mutation.mutateAsync(values);
    } catch {
      // Error surfaced by the mutation handler.
    }
  }

  const showForm = !disabled && (!answer || editing);

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
              {index + 1}
            </span>
            <Badge variant="outline">{formatStatus(question.category ?? "general")}</Badge>
            {answer ? (
              <Badge variant="success">
                <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden /> Answered
              </Badge>
            ) : null}
          </div>
          <CardTitle className="mt-2 text-sm leading-relaxed">{question.question}</CardTitle>
        </div>
        {answer && !editing && !disabled ? (
          <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {question.focus?.length ? (
          <div className="flex flex-wrap gap-1.5">
            {question.focus.map((focus) => (
              <Badge key={focus} variant="outline">
                {focus}
              </Badge>
            ))}
          </div>
        ) : null}
        {question.guidance ? (
          <p className="text-xs leading-relaxed text-muted-foreground">{question.guidance}</p>
        ) : null}

        {serverError ? <Alert>{serverError}</Alert> : null}

        {showForm ? (
          <form className="space-y-3" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Textarea
              rows={5}
              placeholder="Use the STAR structure: situation, task, action, result. Add measurable outcomes."
              aria-label={`Answer to question ${index + 1}`}
              aria-invalid={Boolean(errors.answer)}
              {...register("answer")}
            />
            {errors.answer ? (
              <p className="text-xs text-destructive">{errors.answer.message}</p>
            ) : null}
            <div className="flex gap-2">
              <Button type="submit" size="sm" loading={mutation.isPending}>
                {answer ? "Update answer" : "Save answer"}
              </Button>
              {editing && answer ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(false)}
                >
                  Cancel
                </Button>
              ) : null}
            </div>
          </form>
        ) : answer ? (
          <div className="rounded-md border border-border bg-muted/40 p-3">
            <p className="whitespace-pre-line text-sm leading-relaxed">{answer}</p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            No answer submitted for this question.
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function InterviewDetailPage() {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const sessionQuery = useQuery({
    queryKey: studentKeys.interview(sessionId ?? ""),
    queryFn: () => interviewsApi.get(sessionId as string),
    enabled: Boolean(sessionId),
  });

  const completeMutation = useMutation({
    mutationFn: () => interviewsApi.complete(sessionId as string),
    onSuccess: () => invalidateInterview(queryClient, sessionId as string),
  });

  const deleteMutation = useMutation({
    mutationFn: () => interviewsApi.remove(sessionId as string),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["student", "interviews"] });
      void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
      navigate("/student/interviews");
    },
  });

  if (sessionQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (sessionQuery.isError || !sessionQuery.data) {
    const error = normalizeError(sessionQuery.error);
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/student/interviews">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Back to interviews
          </Link>
        </Button>
        <ErrorState
          title={error.status === 404 ? "Session not found" : "Session unavailable"}
          message={
            error.status === 404
              ? "This interview session does not exist or belongs to another account."
              : error.message
          }
          onRetry={error.status === 404 ? undefined : () => void sessionQuery.refetch()}
        />
      </div>
    );
  }

  const session = sessionQuery.data;
  const answerMap = new Map(
    session.answers.map((item) => [item.question_id, item.answer] as const),
  );
  const answeredCount = session.questions.filter((question) =>
    Boolean(answerMap.get(question.id)),
  ).length;
  const progress = session.questions.length
    ? (answeredCount / session.questions.length) * 100
    : 0;
  const feedback = session.feedback;

  return (
    <div className="space-y-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/student/interviews">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Back to interviews
        </Link>
      </Button>

      <PageHeader
        title={session.role_title}
        description={`${formatStatus(session.difficulty)} difficulty · started ${formatDate(
          session.created_at,
        )}`}
        actions={
          <>
            <InterviewStatusBadge status={session.status} />
            <ConfirmDialog
              trigger={
                <Button variant="outline">
                  <Trash2 className="h-4 w-4 text-destructive" aria-hidden /> Delete
                </Button>
              }
              title="Delete this practice session?"
              description="The questions, answers and feedback will be removed permanently."
              confirmLabel="Delete session"
              dangerous
              onConfirm={() => deleteMutation.mutateAsync()}
            />
          </>
        }
      />

      {session.status === "in_progress" ? (
        <Card>
          <CardContent className="space-y-3 p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="font-medium">
                {answeredCount} of {session.questions.length} answered
              </span>
              <span className="text-muted-foreground">{Math.round(progress)}%</span>
            </div>
            <Progress value={progress} label="Interview progress" />
            <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                Answer at least one question to generate scored feedback.
              </p>
              <Button
                onClick={() => completeMutation.mutate()}
                loading={completeMutation.isPending}
                disabled={answeredCount === 0}
              >
                <Sparkles className="h-4 w-4" aria-hidden /> Complete & get feedback
              </Button>
            </div>
            {completeMutation.isError ? (
              <Alert>{normalizeError(completeMutation.error).message}</Alert>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {session.status === "completed" && feedback ? (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-primary" aria-hidden /> Overall score
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-4xl font-bold">{Math.round(feedback.overall_score)}/100</p>
              <Progress value={feedback.overall_score} label="Overall interview score" />
              <p className="text-sm leading-relaxed text-muted-foreground">{feedback.summary}</p>
              {feedback.completed_at ? (
                <p className="text-xs text-muted-foreground">
                  Completed {formatDate(feedback.completed_at)}
                </p>
              ) : null}
              {feedback.next_steps.length ? (
                <div className="border-t border-border pt-3">
                  <p className="text-sm font-semibold">Next steps</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                    {feedback.next_steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <div className="space-y-4">
            {feedback.per_question.map((item, index) => (
              <Card key={item.question_id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {index + 1}
                    </span>
                    <Badge variant={item.score >= 70 ? "success" : "warning"}>
                      {Math.round(item.score)}/100
                    </Badge>
                    <Badge variant="outline">{formatStatus(item.category)}</Badge>
                  </div>
                  <CardTitle className="mt-2 text-sm leading-relaxed">{item.question}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <Progress value={item.score} label={`Question ${index + 1} score`} />
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-sm font-semibold">Strengths</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                        {item.strengths.length ? (
                          item.strengths.map((strength) => <li key={strength}>{strength}</li>)
                        ) : (
                          <li>None recorded</li>
                        )}
                      </ul>
                    </div>
                    <div>
                      <p className="text-sm font-semibold">Improve</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                        {item.improvements.length ? (
                          item.improvements.map((improvement) => (
                            <li key={improvement}>{improvement}</li>
                          ))
                        ) : (
                          <li>None recorded</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          <MessageSquareText className="h-5 w-5 text-primary" aria-hidden />
          {session.status === "completed" ? "Questions and your answers" : "Questions"}
        </h2>
        {session.questions.map((question, index) => (
          <QuestionCard
            key={`${question.id}-${answerMap.get(question.id) ?? ""}`}
            sessionId={session.id}
            question={question}
            answer={answerMap.get(question.id) ?? ""}
            index={index}
            disabled={session.status === "completed"}
          />
        ))}
      </div>
    </div>
  );
}
