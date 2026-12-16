import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  GraduationCap,
  Target,
  TriangleAlert,
  XCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { SkillGapItem } from "@/lib/api/types";
import { recommendationsApi, studentKeys } from "../api";

const LIMIT = 12;

function SkillGroup({
  title,
  description,
  items,
  variant,
}: {
  title: string;
  description: string;
  items: SkillGapItem[];
  variant: "success" | "warning" | "destructive";
}) {
  const Icon =
    variant === "success" ? CheckCircle2 : variant === "warning" ? TriangleAlert : XCircle;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-xs tabular-nums text-muted-foreground">{items.length}</span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {items.length ? (
          items.map((item) => (
            <Badge key={item.skill_id} variant={variant}>
              <Icon className="h-3 w-3" aria-hidden />
              {item.name}
              {item.proficiency != null ? (
                <span className="tabular-nums opacity-80">· {item.proficiency}/5</span>
              ) : null}
            </Badge>
          ))
        ) : (
          <p className="text-xs text-muted-foreground">None in this category.</p>
        )}
      </div>
    </div>
  );
}

function SkillGapDetail({ jobId }: { jobId: string }) {
  const gap = useQuery({
    queryKey: studentKeys.skillGap(jobId),
    queryFn: () => recommendationsApi.skillGap(jobId),
    retry: false,
  });

  if (gap.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-80" />
        <Skeleton className="h-40" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      </div>
    );
  }

  if (gap.isError || !gap.data) {
    const error = normalizeError(gap.error);
    return (
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link to="/student/skill-gap">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            All skill gaps
          </Link>
        </Button>
        <ErrorState
          title={error.status === 404 ? "Job not available" : "Skill gap unavailable"}
          message={
            error.status === 404
              ? "This role is no longer published, so its skill gap cannot be analysed."
              : error.message
          }
          onRetry={error.status === 404 ? undefined : () => void gap.refetch()}
        />
      </div>
    );
  }

  const data = gap.data;
  const total = data.matched.length + data.weak.length + data.missing.length;

  return (
    <div className="space-y-6">
      <div>
        <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2">
          <Link to="/student/recommendations">
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Recommended jobs
          </Link>
        </Button>
        <PageHeader
          title={`Skill gap · ${data.job_title}`}
          description={`${data.company_name} · readiness is weighted across required and preferred skills.`}
          actions={
            <Button asChild size="sm">
              <Link to={`/student/jobs/${data.job_id}`}>
                View job
                <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
          }
        />
      </div>

      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Readiness for this role
              </p>
              <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
                {Math.round(data.readiness_score)}%
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge variant="success">{data.matched.length} matched</Badge>
              <Badge variant="warning">{data.weak.length} to strengthen</Badge>
              <Badge variant="destructive">{data.missing.length} missing</Badge>
              <Badge variant="outline">{total} total skills</Badge>
            </div>
          </div>
          <Progress value={data.readiness_score} label="Skill readiness" />
          <div
            className="flex h-2.5 overflow-hidden rounded-full bg-muted"
            role="img"
            aria-label={`Skill split: ${data.matched.length} matched, ${data.weak.length} weak, ${data.missing.length} missing`}
          >
            {total ? (
              <>
                <div
                  className="h-full bg-success"
                  style={{ width: `${(data.matched.length / total) * 100}%` }}
                />
                <div
                  className="h-full bg-warning"
                  style={{ width: `${(data.weak.length / total) * 100}%` }}
                />
                <div
                  className="h-full bg-destructive"
                  style={{ width: `${(data.missing.length / total) * 100}%` }}
                />
              </>
            ) : null}
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">{data.summary}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Target className="h-4 w-4 text-primary" aria-hidden />
            Skill breakdown
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-6 md:grid-cols-3">
          <SkillGroup
            title="Matched"
            description="At or above the required level."
            items={data.matched}
            variant="success"
          />
          <SkillGroup
            title="Strengthen"
            description="Present but below the role's bar."
            items={data.weak}
            variant="warning"
          />
          <SkillGroup
            title="Missing"
            description="Not listed on your profile yet."
            items={data.missing}
            variant="destructive"
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GraduationCap className="h-4 w-4 text-primary" aria-hidden />
            Learning plan
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {data.learning_plan.length ? (
            data.learning_plan.map((item) => (
              <div
                key={`${item.priority}-${item.skill}`}
                className="rounded-lg border border-border p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">
                    <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                      {item.priority}
                    </span>
                    {item.skill}
                  </p>
                  <Badge variant="outline">
                    {item.current_proficiency}/5 → {item.target_proficiency}/5 · ~
                    {item.estimated_weeks} weeks
                  </Badge>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {item.resources.map((resource) => (
                    <Button key={resource.url} asChild variant="outline" size="sm">
                      <a href={resource.url} target="_blank" rel="noreferrer noopener">
                        <BookOpen className="h-3.5 w-3.5" aria-hidden />
                        {resource.title}
                        <ExternalLink className="h-3 w-3 opacity-70" aria-hidden />
                      </a>
                    </Button>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <Alert variant="success">
              You already cover every listed skill for this role — focus on interview evidence and
              portfolio projects.
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function SkillGapPicker() {
  const recommendations = useQuery({
    queryKey: studentKeys.recommendations(LIMIT, false),
    queryFn: () => recommendationsApi.jobs(LIMIT, false),
  });

  if (recommendations.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (recommendations.isError) {
    return (
      <ErrorState
        message={normalizeError(recommendations.error).message}
        onRetry={() => void recommendations.refetch()}
      />
    );
  }

  const items = recommendations.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Skill gap analysis"
        description="Choose a recommended role to see your readiness, missing skills and a prioritised learning plan."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/student/recommendations">
              <Compass className="h-4 w-4" aria-hidden />
              Recommended jobs
            </Link>
          </Button>
        }
      />

      {items.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <Link
              key={item.job.id}
              to={`/student/skill-gap/${item.job.id}`}
              className="surface group flex flex-col gap-3 p-5 transition-shadow hover:shadow-md"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold group-hover:underline">{item.job.title}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{item.job.company.name}</p>
                </div>
                <Badge variant="outline">{Math.round(item.score)}% match</Badge>
              </div>
              <Progress value={item.score} label={`${item.job.title} match score`} />
              <div className="flex flex-wrap gap-1.5">
                {item.missing_skills.slice(0, 4).map((skill) => (
                  <Badge key={skill} variant="outline">
                    {skill}
                  </Badge>
                ))}
                {item.missing_skills.length > 4 ? (
                  <Badge variant="outline">+{item.missing_skills.length - 4} more</Badge>
                ) : null}
              </div>
              <span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                Analyse skill gap
                <ArrowRight className="h-4 w-4" aria-hidden />
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Target}
          title="No roles to analyse"
          description="Recommendations appear once recruiters publish roles that match your profile. Browse all jobs in the meantime."
          action={
            <Button asChild>
              <Link to="/student/jobs">Browse all jobs</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}

export function SkillGapPage() {
  const { jobId } = useParams<{ jobId: string }>();
  return jobId ? <SkillGapDetail jobId={jobId} /> : <SkillGapPicker />;
}
