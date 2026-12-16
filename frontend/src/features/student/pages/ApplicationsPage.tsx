import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { ApplicationStatusBadge } from "@/components/data/StatusBadge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { ApplicationStatus } from "@/lib/api/types";
import { formatDate, formatStatus } from "@/lib/utils";
import { applicationsApi, studentKeys } from "../api";

const PAGE_SIZE = 10;

const STATUS_OPTIONS: ApplicationStatus[] = [
  "applied",
  "screening",
  "interview",
  "offer",
  "hired",
  "rejected",
  "withdrawn",
];

export function ApplicationsPage() {
  const [status, setStatus] = useState<ApplicationStatus | "all">("all");
  const [page, setPage] = useState(1);

  const applicationsQuery = useQuery({
    queryKey: studentKeys.applications(status, page, PAGE_SIZE),
    queryFn: () =>
      applicationsApi.mine({
        page,
        size: PAGE_SIZE,
        status: status === "all" ? undefined : status,
      }),
  });

  const applications = applicationsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Applications"
        description="Every application you have submitted, with its real status and history."
        actions={
          <Button asChild variant="outline">
            <Link to="/student/jobs">Find more jobs</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="w-full space-y-2 sm:max-w-xs">
            <Label htmlFor="status-filter">Filter by status</Label>
            <Select
              id="status-filter"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as ApplicationStatus | "all");
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {formatStatus(option)}
                </option>
              ))}
            </Select>
          </div>
          <p className="text-sm text-muted-foreground">
            {applicationsQuery.data
              ? `${applicationsQuery.data.total} application${applicationsQuery.data.total === 1 ? "" : "s"}`
              : "Loading…"}
          </p>
        </CardContent>
      </Card>

      {applicationsQuery.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-20" />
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
          title={
            status === "all"
              ? "No applications yet"
              : `No ${formatStatus(status).toLowerCase()} applications`
          }
          description={
            status === "all"
              ? "Browse published roles and submit your first application with a resume."
              : "Try a different status filter to see other applications."
          }
          action={
            <Button asChild>
              <Link to="/student/jobs">Browse jobs</Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-3">
          {applications.map((application) => (
            <Card key={application.id}>
              <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link
                    to={`/student/applications/${application.id}`}
                    className="truncate text-sm font-semibold hover:underline"
                  >
                    {application.job.title}
                  </Link>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {application.job.company_name}
                    {application.job.location ? ` · ${application.job.location}` : ""}
                    {application.job.is_remote ? " · Remote" : ""}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Applied {formatDate(application.created_at)} · updated{" "}
                    {formatDate(application.updated_at)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  {application.match_score != null ? (
                    <span className="text-xs text-muted-foreground">
                      {Math.round(application.match_score)}% match
                    </span>
                  ) : null}
                  <ApplicationStatusBadge status={application.status} />
                  <Button asChild variant="outline" size="sm">
                    <Link to={`/student/applications/${application.id}`}>View</Link>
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
