import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClipboardList, Search, X } from "lucide-react";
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
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { ApplicationStatus } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";
import { APPLICATION_STATUS_OPTIONS } from "../utils";

const PAGE_SIZE = 15;

type StatusFilter = ApplicationStatus | "";

export function AdminApplicationsPage() {
  const [searchParams] = useSearchParams();
  const initialJob = searchParams.get("job_id") ?? "";
  const initialStudent = searchParams.get("student_id") ?? "";
  const [qInput, setQInput] = useState("");
  const [statusInput, setStatusInput] = useState<StatusFilter>("");
  const [applied, setApplied] = useState({ q: "", status: "" as StatusFilter });
  const [page, setPage] = useState(1);

  const filters = {
    q: applied.q || undefined,
    status: applied.status || undefined,
    job_id: initialJob || undefined,
    student_id: initialStudent || undefined,
    page,
    size: PAGE_SIZE,
  };

  const applicationsQuery = useQuery({
    queryKey: adminKeys.applications(filters),
    queryFn: () => adminApi.applications(filters),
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

  const applications = applicationsQuery.data?.items ?? [];
  const hasFilters = Boolean(applied.q || applied.status || initialJob || initialStudent);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Read-only platform monitoring of candidate applications and pipeline states."
      />

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_200px_auto_auto] sm:items-end"
            onSubmit={applyFilters}
          >
            <div className="space-y-2">
              <Label htmlFor="application-search">Candidate, job or company</Label>
              <Input
                id="application-search"
                value={qInput}
                onChange={(event) => setQInput(event.target.value)}
                placeholder="Search applications"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="application-status">Status</Label>
              <Select
                id="application-status"
                value={statusInput}
                onChange={(event) => setStatusInput(event.target.value as StatusFilter)}
              >
                <option value="">All statuses</option>
                {APPLICATION_STATUS_OPTIONS.map((option) => (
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
          {initialJob || initialStudent ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Showing applications filtered from another admin view.{" "}
              <Link
                to="/admin/applications"
                className="font-medium text-foreground hover:underline"
              >
                Show all applications
              </Link>
            </p>
          ) : null}
        </CardContent>
      </Card>

      {applicationsQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-24" />
          ))}
        </div>
      ) : applicationsQuery.isError ? (
        <ErrorState
          title="Applications unavailable"
          message={normalizeError(applicationsQuery.error).message}
          onRetry={() => void applicationsQuery.refetch()}
        />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={hasFilters ? "No applications match those filters" : "No applications yet"}
          description={
            hasFilters
              ? "Try a different search or status."
              : "Applications submitted by students will appear here for monitoring."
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
          {applications.map((application) => (
            <Card key={application.id}>
              <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/admin/applications/${application.id}`}
                      className="text-base font-semibold tracking-tight hover:underline"
                    >
                      {application.student.full_name}
                    </Link>
                    <ApplicationStatusBadge status={application.status} />
                    {application.match_score != null ? (
                      <Badge variant="outline">{Math.round(application.match_score)}% match</Badge>
                    ) : null}
                  </div>
                  <p className="break-words text-sm text-muted-foreground">
                    {application.job.title} Â· {application.job.company_name}
                  </p>
                  <p className="break-words text-xs text-muted-foreground">
                    {application.student.email} Â· submitted {formatDate(application.created_at)} Â·
                    updated {formatDate(application.updated_at)}
                  </p>
                </div>
                <div className="flex w-full min-w-0 flex-wrap items-center gap-2 lg:w-auto lg:shrink-0">
                  <Button asChild size="sm" variant="outline">
                    <Link to={`/admin/users/${application.student.id}`}>Candidate</Link>
                  </Button>
                  <Button asChild size="sm">
                    <Link to={`/admin/applications/${application.id}`}>
                      Review <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
          <Pagination
            page={applicationsQuery.data?.page ?? page}
            pages={applicationsQuery.data?.pages ?? 1}
            total={applicationsQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="applications"
          />
        </div>
      )}
    </div>
  );
}
