import { useQuery } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  Building2,
  ClipboardList,
  FileText,
  ShieldCheck,
  UserCheck,
  Users,
  Video,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatDateTime, formatStatus } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";
import { ActivityBars } from "../components/ActivityBars";
import { DistributionList } from "../components/DistributionList";
import { actionLabel, auditSummary } from "../utils";

export function AdminOverviewPage() {
  const statsQuery = useQuery({ queryKey: adminKeys.stats, queryFn: adminApi.stats });
  const auditQuery = useQuery({
    queryKey: adminKeys.audit({ page: 1, size: 6 }),
    queryFn: () => adminApi.auditLogs({ page: 1, size: 6 }),
  });
  const activeUsers = useQuery({
    queryKey: adminKeys.users({ active: true, page: 1, size: 1 }),
    queryFn: () => adminApi.users({ active: true, page: 1, size: 1 }),
  });
  const inactiveUsers = useQuery({
    queryKey: adminKeys.users({ active: false, page: 1, size: 1 }),
    queryFn: () => adminApi.users({ active: false, page: 1, size: 1 }),
  });

  if (statsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      </div>
    );
  }

  if (statsQuery.isError || !statsQuery.data) {
    return (
      <ErrorState
        title="Platform overview unavailable"
        message={normalizeError(statsQuery.error).message}
        onRetry={() => void statsQuery.refetch()}
      />
    );
  }

  const stats = statsQuery.data;
  const totals = stats.totals;
  const applicationTotal = stats.applications_by_status.reduce((sum, row) => sum + row.count, 0);
  const jobTotal = stats.jobs_by_status.reduce((sum, row) => sum + row.count, 0);

  const cards = [
    {
      label: "Total users",
      value: totals.users,
      detail: `${totals.students} students Â· ${totals.recruiters} recruiter${totals.recruiters === 1 ? "" : "s"}`,
      icon: Users,
    },
    {
      label: "Companies",
      value: totals.companies,
      detail: "Recruiter organisations",
      icon: Building2,
    },
    {
      label: "Jobs",
      value: totals.jobs,
      detail: `${totals.published_jobs} published`,
      icon: BriefcaseBusiness,
    },
    {
      label: "Applications",
      value: totals.applications,
      detail: "Across all jobs",
      icon: ClipboardList,
    },
    { label: "Resumes", value: totals.resumes, detail: "Uploaded by students", icon: FileText },
    {
      label: "Interview sessions",
      value: totals.interviews,
      detail: "AI practice sessions",
      icon: Video,
    },
    {
      label: "Active accounts",
      value: activeUsers.data?.total ?? "â€”",
      detail: `${inactiveUsers.data?.total ?? "â€”"} deactivated`,
      icon: UserCheck,
    },
    {
      label: "Published jobs",
      value: totals.published_jobs,
      detail: `${totals.jobs} total roles`,
      icon: ShieldCheck,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform overview"
        description="Live totals, recruitment activity and administrative changes across CareerSphere."
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/analytics">Open analytics</Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((item) => (
          <Card key={item.label}>
            <CardContent className="flex items-start justify-between gap-3 p-5">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {item.label}
                </p>
                <p className="mt-2 text-3xl font-semibold tracking-tight">{item.value}</p>
                <p className="mt-1 text-xs text-muted-foreground">{item.detail}</p>
              </div>
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="h-5 w-5" aria-hidden />
              </span>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Application pipeline</CardTitle>
            <Badge variant="outline">{applicationTotal} total</Badge>
          </CardHeader>
          <CardContent>
            <DistributionList
              rows={stats.applications_by_status.map((row) => ({
                key: row.status,
                label: formatStatus(row.status),
                count: row.count,
              }))}
              total={applicationTotal}
              emptyLabel="No applications have been submitted yet."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Jobs by status</CardTitle>
            <Badge variant="outline">{jobTotal} total</Badge>
          </CardHeader>
          <CardContent>
            <DistributionList
              rows={stats.jobs_by_status.map((row) => ({
                key: row.status,
                label: formatStatus(row.status),
                count: row.count,
              }))}
              total={jobTotal}
              emptyLabel="No jobs have been created yet."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Signups over time</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityBars points={stats.signups_timeline} label="New user signups by day" />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Application activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityBars
              points={stats.application_timeline}
              label="Applications submitted by day"
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Recent administrative activity</CardTitle>
          <Button asChild variant="ghost" size="sm">
            <Link to="/admin/audit">Full audit log</Link>
          </Button>
        </CardHeader>
        <CardContent>
          {auditQuery.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-12" />
              ))}
            </div>
          ) : auditQuery.isError ? (
            <p className="text-sm text-destructive">{normalizeError(auditQuery.error).message}</p>
          ) : (auditQuery.data?.items ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No administrative changes have been recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {(auditQuery.data?.items ?? []).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{actionLabel(log.action)}</p>
                    <p className="break-words text-xs text-muted-foreground">{auditSummary(log)}</p>
                  </div>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {formatDateTime(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
