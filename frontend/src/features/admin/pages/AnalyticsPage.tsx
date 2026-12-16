import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness, Building2, ClipboardList, FileText, Video, Users } from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatStatus } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";
import { ActivityBars } from "../components/ActivityBars";
import { DistributionList } from "../components/DistributionList";
import { percent } from "../utils";

export function AdminAnalyticsPage() {
  const statsQuery = useQuery({ queryKey: adminKeys.stats, queryFn: adminApi.stats });

  if (statsQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (statsQuery.isError || !statsQuery.data) {
    return (
      <ErrorState
        title="Analytics unavailable"
        message={normalizeError(statsQuery.error).message}
        onRetry={() => void statsQuery.refetch()}
      />
    );
  }

  const stats = statsQuery.data;
  const totals = stats.totals;
  const roleTotal = stats.users_by_role.reduce((sum, row) => sum + row.count, 0);
  const applicationTotal = stats.applications_by_status.reduce((sum, row) => sum + row.count, 0);
  const jobTotal = stats.jobs_by_status.reduce((sum, row) => sum + row.count, 0);
  const skillTotal = stats.top_skills.reduce((sum, row) => sum + row.count, 0);
  const publishedRate = percent(totals.published_jobs, totals.jobs);

  const summary = [
    {
      label: "Users",
      value: totals.users,
      detail: `${totals.students} students · ${totals.recruiters} recruiter${totals.recruiters === 1 ? "" : "s"}`,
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
      detail: `${totals.published_jobs} published (${publishedRate}%)`,
      icon: BriefcaseBusiness,
    },
    {
      label: "Applications",
      value: totals.applications,
      detail: "Across all submitted applications",
      icon: ClipboardList,
    },
    {
      label: "Resumes",
      value: totals.resumes,
      detail: "Uploaded by students",
      icon: FileText,
    },
    {
      label: "Interview sessions",
      value: totals.interviews,
      detail: "AI practice sessions",
      icon: Video,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform analytics"
        description="Aggregated platform activity computed directly from live records."
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {summary.map((item) => (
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

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Users by role</CardTitle>
            <Badge variant="outline">{roleTotal} accounts</Badge>
          </CardHeader>
          <CardContent>
            <DistributionList
              rows={stats.users_by_role.map((row) => ({
                key: row.name,
                label: formatStatus(row.name),
                count: row.count,
              }))}
              total={roleTotal}
              emptyLabel="No accounts recorded."
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Applications by status</CardTitle>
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
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle>Top student skills</CardTitle>
            <Badge variant="outline">{stats.top_skills.length} skills</Badge>
          </CardHeader>
          <CardContent>
            <DistributionList
              rows={stats.top_skills.map((row) => ({
                key: row.name,
                label: row.name,
                count: row.count,
              }))}
              total={skillTotal}
              emptyLabel="No student skills recorded yet."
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
            <CardTitle>Applications over time</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityBars
              points={stats.application_timeline}
              label="Applications submitted by day"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
