import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BriefcaseBusiness,
  CheckCircle2,
  Compass,
  MapPin,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { normalizeError } from "@/lib/api/errors";
import { formatStatus } from "@/lib/utils";
import type { RecommendedJob } from "@/lib/api/types";
import { profileApi, recommendationsApi, studentKeys } from "../api";
import { salaryLabel } from "../utils";

function MatchScore({ score }: { score: number }) {
  const rounded = Math.round(score);
  return (
    <div className="flex w-full items-center gap-3">
      <Progress value={score} label="Match score" className="flex-1" />
      <span className="w-12 text-right text-sm font-semibold tabular-nums">{rounded}%</span>
    </div>
  );
}

function RecommendationCard({ item }: { item: RecommendedJob }) {
  const { job } = item;
  return (
    <article className="surface flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Link
            to={`/student/jobs/${job.id}`}
            className="text-base font-semibold tracking-tight hover:underline"
          >
            {job.title}
          </Link>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <BriefcaseBusiness className="h-3.5 w-3.5" aria-hidden />
              {job.company.name}
            </span>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden />
              {job.location || "Location flexible"}
            </span>
          </p>
        </div>
        {job.has_applied ? <Badge variant="success">Applied</Badge> : null}
      </div>

      <MatchScore score={item.score} />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{formatStatus(job.employment_type)}</Badge>
        <Badge variant="outline">{formatStatus(job.experience_level)} level</Badge>
        <Badge variant="outline">{salaryLabel(job)}</Badge>
        {job.is_remote ? <Badge variant="outline">Remote</Badge> : null}
      </div>

      {item.reasons.length ? (
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          {item.reasons.slice(0, 3).map((reason) => (
            <li key={reason} className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
              <span>{reason}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium text-muted-foreground">You already match</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {item.matched_skills.length ? (
              item.matched_skills.slice(0, 6).map((skill) => (
                <Badge key={skill} variant="success">
                  <CheckCircle2 className="h-3 w-3" aria-hidden />
                  {skill}
                </Badge>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">Add skills to see matches.</p>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">Skills to build</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {item.missing_skills.length ? (
              item.missing_skills.slice(0, 6).map((skill) => (
                <Badge key={skill} variant="outline">
                  <XCircle className="h-3 w-3" aria-hidden />
                  {skill}
                </Badge>
              ))
            ) : (
              <p className="text-xs text-muted-foreground">No required skills missing.</p>
            )}
          </div>
        </div>
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        <Button asChild variant="outline" size="sm">
          <Link to={`/student/skill-gap/${job.id}`}>
            <Target className="h-4 w-4" aria-hidden />
            Skill gap
          </Link>
        </Button>
        <Button asChild size="sm">
          <Link to={`/student/jobs/${job.id}`}>
            View job
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </Button>
      </div>
    </article>
  );
}

export function RecommendationsPage() {
  const { user } = useAuth();
  const [includeApplied, setIncludeApplied] = useState(false);
  const limit = 12;

  const recommendations = useQuery({
    queryKey: studentKeys.recommendations(limit, includeApplied),
    queryFn: () => recommendationsApi.jobs(limit, includeApplied),
  });
  const profile = useQuery({ queryKey: studentKeys.profile, queryFn: profileApi.get });

  if (recommendations.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-72" />
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-80" />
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
  const completeness = profile.data?.profile_completeness ?? 0;
  const generatedFor = recommendations.data?.generated_for;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recommended for you"
        description="Roles ranked by your skills, experience and profile signals. Open a role to apply or review its skill gap."
        actions={
          <Button
            variant={includeApplied ? "secondary" : "outline"}
            size="sm"
            aria-pressed={includeApplied}
            onClick={() => setIncludeApplied((value) => !value)}
          >
            <Sparkles className="h-4 w-4" aria-hidden />
            {includeApplied ? "Showing applied jobs" : "Include applied jobs"}
          </Button>
        }
      />

      {completeness < 70 ? (
        <Alert variant="info">
          <span className="font-medium">Stronger recommendations start with a fuller profile.</span>{" "}
          Your profile is {completeness}% complete. Add skills, education and experience so matches
          reflect your real background.{" "}
          <Link to="/student/profile" className="font-medium underline underline-offset-2">
            Update profile
          </Link>
        </Alert>
      ) : null}

      {generatedFor ? (
        <p className="text-sm text-muted-foreground">
          Ranked for {user?.full_name ?? generatedFor}. Scores use required skills, experience level
          and your saved profile — never fabricated.
        </p>
      ) : null}

      {items.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <RecommendationCard key={item.job.id} item={item} />
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Compass}
          title="No recommendations yet"
          description={
            includeApplied
              ? "No scored roles are available right now. Publish-ready jobs appear here as recruiters add roles."
              : "Every current role may already be in your applications. Include applied jobs to see them, or browse all open roles."
          }
          action={
            <div className="flex flex-wrap justify-center gap-2">
              {!includeApplied ? (
                <Button variant="outline" onClick={() => setIncludeApplied(true)}>
                  Include applied jobs
                </Button>
              ) : null}
              <Button asChild>
                <Link to="/student/jobs">Browse all jobs</Link>
              </Button>
            </div>
          }
        />
      )}
    </div>
  );
}
