import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  CalendarClock,
  Eye,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { JobStatusBadge } from "@/components/data/StatusBadge";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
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
import type { Job, JobStatus } from "@/lib/api/types";
import { formatDate, formatStatus } from "@/lib/utils";
import { jobsApi, recruiterKeys } from "../api";
import { salaryLabel } from "../utils";

const PAGE_SIZE = 10;

type StatusFilter = JobStatus | "";

export function RecruiterJobsPage() {
  const queryClient = useQueryClient();
  const [qInput, setQInput] = useState("");
  const [statusInput, setStatusInput] = useState<StatusFilter>("");
  const [applied, setApplied] = useState<{ q: string; status: StatusFilter }>({
    q: "",
    status: "",
  });
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);

  const filters = {
    status: applied.status || undefined,
    q: applied.q || undefined,
    page,
    size: PAGE_SIZE,
  };

  const jobsQuery = useQuery({
    queryKey: recruiterKeys.jobs(filters),
    queryFn: () => jobsApi.mine(filters),
  });

  function invalidateJobs() {
    void queryClient.invalidateQueries({ queryKey: ["recruiter", "jobs"] });
    void queryClient.invalidateQueries({ queryKey: recruiterKeys.analytics });
  }

  const statusMutation = useMutation({
    mutationFn: ({ job, status }: { job: Job; status: JobStatus }) =>
      jobsApi.setStatus(job.id, status),
    onSuccess: () => {
      setActionError(null);
      invalidateJobs();
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  const deleteMutation = useMutation({
    mutationFn: (job: Job) => jobsApi.remove(job.id),
    onSuccess: () => {
      setActionError(null);
      invalidateJobs();
    },
    onError: (error) => setActionError(normalizeError(error).message),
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
  const hasFilters = Boolean(applied.q || applied.status);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Job postings"
        description="Draft, publish and manage the roles candidates see on CareerSphere."
        actions={
          <Button asChild>
            <Link to="/recruiter/jobs/new">
              <Plus className="h-4 w-4" aria-hidden /> Create job
            </Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            className="grid gap-3 md:grid-cols-[1fr_200px_auto_auto] md:items-end"
            onSubmit={applyFilters}
          >
            <div className="space-y-2">
              <Label htmlFor="job-search">Search titles</Label>
              <Input
                id="job-search"
                value={qInput}
                onChange={(event) => setQInput(event.target.value)}
                placeholder="Frontend Engineer"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-status-filter">Status</Label>
              <Select
                id="job-status-filter"
                value={statusInput}
                onChange={(event) => setStatusInput(event.target.value as StatusFilter)}
              >
                <option value="">All statuses</option>
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="closed">Closed</option>
              </Select>
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" aria-hidden /> Search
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
        </CardContent>
      </Card>

      {actionError ? (
        <ErrorState title="Action failed" message={actionError} className="py-6" />
      ) : null}

      {jobsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-40" />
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
          title={hasFilters ? "No jobs match those filters" : "Create your first job"}
          description={
            hasFilters
              ? "Try a different title or clear the status filter."
              : "Publish a role with the skills you need to start receiving applications."
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : (
              <Button asChild>
                <Link to="/recruiter/jobs/new">Create job</Link>
              </Button>
            )
          }
        />
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const expired = job.expires_at
              ? new Date(job.expires_at).getTime() <= Date.now()
              : false;
            return (
              <Card key={job.id}>
                <CardContent className="p-5">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/recruiter/jobs/${job.id}/edit`}
                          className="text-base font-semibold tracking-tight hover:underline"
                        >
                          {job.title}
                        </Link>
                        <JobStatusBadge status={job.status} />
                        {expired ? <Badge variant="destructive">Expired</Badge> : null}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {job.company.name} · {formatStatus(job.employment_type)} ·{" "}
                        {formatStatus(job.experience_level)}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" aria-hidden />
                          {job.is_remote ? "Remote" : job.location || "Location not set"}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" aria-hidden />
                          {job.application_count ?? 0} application
                          {(job.application_count ?? 0) === 1 ? "" : "s"}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Eye className="h-3.5 w-3.5" aria-hidden />
                          {job.view_count} view{job.view_count === 1 ? "" : "s"}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                          {job.expires_at
                            ? `Expires ${formatDate(job.expires_at)}`
                            : "No expiry set"}
                        </span>
                      </div>
                      <p className="text-sm font-medium">{salaryLabel(job)}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {job.status === "draft" ? (
                        <Button
                          size="sm"
                          loading={
                            statusMutation.isPending && statusMutation.variables?.job.id === job.id
                          }
                          onClick={() => statusMutation.mutate({ job, status: "published" })}
                        >
                          Publish
                        </Button>
                      ) : null}
                      {job.status === "published" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={
                            statusMutation.isPending && statusMutation.variables?.job.id === job.id
                          }
                          onClick={() => statusMutation.mutate({ job, status: "closed" })}
                        >
                          Close
                        </Button>
                      ) : null}
                      {job.status === "closed" ? (
                        <Button
                          size="sm"
                          loading={
                            statusMutation.isPending && statusMutation.variables?.job.id === job.id
                          }
                          onClick={() => statusMutation.mutate({ job, status: "published" })}
                        >
                          Reopen
                        </Button>
                      ) : null}
                      <Button asChild size="sm" variant="outline">
                        <Link to={`/recruiter/applicants?job_id=${job.id}`}>Applicants</Link>
                      </Button>
                      <Button asChild size="sm" variant="ghost">
                        <Link to={`/recruiter/jobs/${job.id}/edit`}>
                          <Pencil className="h-4 w-4" aria-hidden /> Edit
                        </Link>
                      </Button>
                      <ConfirmDialog
                        trigger={
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${job.title}`}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </Button>
                        }
                        title={`Delete “${job.title}”?`}
                        description="Deleting a job removes it from search. Jobs with applications may be protected by the server."
                        confirmLabel="Delete job"
                        dangerous
                        onConfirm={() => deleteMutation.mutateAsync(job)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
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
