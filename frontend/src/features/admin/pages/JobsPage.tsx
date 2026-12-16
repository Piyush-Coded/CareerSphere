import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, BriefcaseBusiness, Search, X } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { JobStatusBadge } from "@/components/data/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { JobStatus } from "@/lib/api/types";
import { formatDate, formatStatus } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";
import { JOB_STATUS_OPTIONS } from "../utils";

const PAGE_SIZE = 15;

type StatusFilter = JobStatus | "";

export function AdminJobsPage() {
  const [searchParams] = useSearchParams();
  const initialCompany = searchParams.get("company_id") ?? "";
  const initialRecruiter = searchParams.get("recruiter_id") ?? "";
  const [qInput, setQInput] = useState("");
  const [statusInput, setStatusInput] = useState<StatusFilter>("");
  const [applied, setApplied] = useState({ q: "", status: "" as StatusFilter });
  const [page, setPage] = useState(1);

  const filters = {
    q: applied.q || undefined,
    status: applied.status || undefined,
    company_id: initialCompany || undefined,
    recruiter_id: initialRecruiter || undefined,
    page,
    size: PAGE_SIZE,
  };

  const jobsQuery = useQuery({
    queryKey: adminKeys.jobs(filters),
    queryFn: () => adminApi.jobs(filters),
  });

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setApplied({ q: qInput.trim(), status: statusInput });
    setPage(1);
  }

  function clearFilters() {
    setQInput("");
    setStatusInput("");
    setApplied({ q: "", status: "" });
    setPage(1);
  }

  const jobs = jobsQuery.data?.items ?? [];
  const hasFilters = Boolean(applied.q || applied.status || initialCompany || initialRecruiter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Jobs"
        description="Platform-wide job moderation with recruiter and company context."
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/companies">Review companies</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_200px_auto_auto] sm:items-end"
            onSubmit={applyFilters}
          >
            <div className="space-y-2">
              <Label htmlFor="job-search">Job or company</Label>
              <Input
                id="job-search"
                value={qInput}
                onChange={(event) => setQInput(event.target.value)}
                placeholder="Search jobs"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-status">Status</Label>
              <Select
                id="job-status"
                value={statusInput}
                onChange={(event) => setStatusInput(event.target.value as StatusFilter)}
              >
                <option value="">All statuses</option>
                {JOB_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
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
              disabled={!hasFilters && !qInput && !statusInput}
            >
              <X className="h-4 w-4" aria-hidden /> Clear
            </Button>
          </form>
          {initialCompany || initialRecruiter ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Showing jobs filtered from another admin view.{" "}
              <Link to="/admin/jobs" className="font-medium text-foreground hover:underline">
                Show all jobs
              </Link>
            </p>
          ) : null}
        </CardContent>
      </Card>

      {jobsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
      ) : jobsQuery.isError ? (
        <ErrorState
          title="Jobs unavailable"
          message={normalizeError(jobsQuery.error).message}
          onRetry={() => void jobsQuery.refetch()}
        />
      ) : jobs.length === 0 ? (
        <EmptyState
          icon={BriefcaseBusiness}
          title={hasFilters ? "No jobs match those filters" : "No jobs yet"}
          description={
            hasFilters
              ? "Try a different search or status."
              : "Jobs published by recruiters will appear here for moderation."
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Card key={job.id}>
              <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/jobs/${job.id}`}
                      className="text-base font-semibold tracking-tight hover:underline"
                    >
                      {job.title}
                    </Link>
                    <JobStatusBadge status={job.status} />
                    {job.is_remote ? <Badge variant="outline">Remote</Badge> : null}
                    {job.expires_at && new Date(job.expires_at) < new Date() ? (
                      <Badge variant="destructive">Expired</Badge>
                    ) : null}
                  </div>
                  <p className="break-words text-sm text-muted-foreground">
                    {job.company.name} Â· {formatStatus(job.employment_type)} Â·{" "}
                    {formatStatus(job.experience_level)}
                    {job.location ? ` Â· ${job.location}` : ""}
                  </p>
                  <p className="break-words text-xs text-muted-foreground">
                    Created {formatDate(job.created_at)} Â· {job.view_count} view
                    {job.view_count === 1 ? "" : "s"} Â· {job.application_count ?? 0} application
                    {(job.application_count ?? 0) === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:shrink-0">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/admin/applications?job_id=${job.id}`}>Applications</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to={`/admin/jobs/${job.id}`}>
                      Moderate <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          <Pagination
            page={jobsQuery.data?.page ?? page}
            pages={jobsQuery.data?.pages ?? 1}
            total={jobsQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="jobs"
          />
        </div>
      )}
    </div>
  );
}
