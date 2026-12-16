import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Search, Users, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { ApplicationStatusBadge } from "@/components/data/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { ApplicationStatus } from "@/lib/api/types";
import { formatDate, formatStatus } from "@/lib/utils";
import { applicantsApi, jobsApi, recruiterKeys } from "../api";

const PAGE_SIZE = 12;

type StatusFilter = ApplicationStatus | "";

const STATUS_OPTIONS: ApplicationStatus[] = [
  "applied",
  "screening",
  "interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
];

export function RecruiterApplicantsPage() {
  const [searchParams] = useSearchParams();
  const initialJob = searchParams.get("job_id") ?? "";
  const [qInput, setQInput] = useState("");
  const [statusInput, setStatusInput] = useState<StatusFilter>("");
  const [jobInput, setJobInput] = useState(initialJob);
  const [applied, setApplied] = useState({
    q: "",
    status: "" as StatusFilter,
    jobId: initialJob,
  });
  const [page, setPage] = useState(1);

  const jobsQuery = useQuery({
    queryKey: recruiterKeys.jobOptions,
    queryFn: () => jobsApi.mine({ size: 100 }),
  });

  const filters = {
    q: applied.q || undefined,
    status: applied.status || undefined,
    jobId: applied.jobId || undefined,
    page,
    size: PAGE_SIZE,
  };

  const applicantsQuery = useQuery({
    queryKey: recruiterKeys.applicants(filters),
    queryFn: () => applicantsApi.list(filters),
  });

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setApplied({ q: qInput.trim(), status: statusInput, jobId: jobInput });
    setPage(1);
  }

  function clearFilters() {
    setQInput("");
    setStatusInput("");
    setJobInput("");
    setApplied({ q: "", status: "", jobId: "" });
    setPage(1);
  }

  const applications = applicantsQuery.data?.items ?? [];
  const hasFilters = Boolean(applied.q || applied.status || applied.jobId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applicants"
        description="Every application across your jobs, with resume access and pipeline controls."
        actions={
          <Button asChild variant="outline">
            <Link to="/recruiter/jobs">Manage jobs</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            className="grid gap-3 lg:grid-cols-[1fr_220px_200px_auto_auto] lg:items-end"
            onSubmit={applyFilters}
          >
            <div className="space-y-2">
              <Label htmlFor="applicant-search">Candidate</Label>
              <Input
                id="applicant-search"
                value={qInput}
                onChange={(event) => setQInput(event.target.value)}
                placeholder="Name or email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="applicant-job">Job</Label>
              <Select
                id="applicant-job"
                value={jobInput}
                onChange={(event) => setJobInput(event.target.value)}
                disabled={jobsQuery.isLoading}
              >
                <option value="">All jobs</option>
                {(jobsQuery.data?.items ?? []).map((job) => (
                  <option key={job.id} value={job.id}>
                    {job.title}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="applicant-status">Status</Label>
              <Select
                id="applicant-status"
                value={statusInput}
                onChange={(event) => setStatusInput(event.target.value as StatusFilter)}
              >
                <option value="">All statuses</option>
                {STATUS_OPTIONS.map((status) => (
                  <option key={status} value={status}>
                    {formatStatus(status)}
                  </option>
                ))}
              </Select>
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" aria-hidden /> Filter
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={clearFilters}
              disabled={!hasFilters && !qInput && !statusInput && !jobInput}
            >
              <X className="h-4 w-4" aria-hidden /> Clear
            </Button>
          </form>
        </CardContent>
      </Card>

      {applicantsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
      ) : applicantsQuery.isError ? (
        <ErrorState
          title="Applicants unavailable"
          message={normalizeError(applicantsQuery.error).message}
          onRetry={() => void applicantsQuery.refetch()}
        />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Users}
          title={hasFilters ? "No applicants match those filters" : "No applications yet"}
          description={
            hasFilters
              ? "Try clearing the job, status or candidate filter."
              : "Publish a job and share it with candidates. New applications appear here instantly."
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button asChild>
                <Link to="/recruiter/jobs">Go to jobs</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {applications.map((application) => (
            <Card key={application.id}>
              <CardContent className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {application.student.full_name
                        .split(" ")
                        .slice(0, 2)
                        .map((part) => part.charAt(0))
                        .join("")
                        .toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/recruiter/applicants/${application.id}`}
                          className="text-base font-semibold tracking-tight hover:underline"
                        >
                          {application.student.full_name}
                        </Link>
                        <ApplicationStatusBadge status={application.status} />
                        {application.match_score != null ? (
                          <Badge variant="outline">
                            {Math.round(application.match_score)}% match
                          </Badge>
                        ) : null}
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">
                        {application.student.headline || application.student.email}
                      </p>
                      <p className="mt-1 text-sm">
                        <span className="font-medium">{application.job.title}</span> ·{" "}
                        {application.job.company_name}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Applied {formatDate(application.created_at)} · Updated{" "}
                        {formatDate(application.updated_at)}
                      </p>
                      {application.match_score != null ? (
                        <div className="mt-2 max-w-xs">
                          <Progress
                            value={application.match_score}
                            label="Match score"
                            className="h-1.5"
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button asChild size="sm">
                      <Link to={`/recruiter/applicants/${application.id}`}>
                        Review <ArrowRight className="h-4 w-4" aria-hidden />
                      </Link>
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
          <Pagination
            page={applicantsQuery.data?.page ?? page}
            pages={applicantsQuery.data?.pages ?? 1}
            total={applicantsQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="applicants"
          />
        </div>
      )}
    </div>
  );
}
