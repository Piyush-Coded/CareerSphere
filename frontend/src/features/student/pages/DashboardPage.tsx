import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  ClipboardList,
  FileText,
  MessageSquareText,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { ApplicationStatusBadge } from "@/components/data/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/features/auth/auth-context";
import { normalizeError } from "@/lib/api/errors";
import { formatDate } from "@/lib/utils";
import {
  analyticsApi,
  applicationsApi,
  interviewsApi,
  notificationsApi,
  profileApi,
  resumesApi,
  studentKeys,
} from "../api";

function StatCard({
  icon: Icon,
  label,
  value,
  hint,
  to,
}: {
  icon: typeof UserRound;
  label: string;
  value: string | number;
  hint: string;
  to: string;
}) {
  return (
    <Link to={to} className="surface group p-5 transition-shadow hover:shadow-md">
      <div className="flex items-center justify-between gap-3">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" aria-hidden />
        </span>
        <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight">{value}</p>
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </Link>
  );
}

export function DashboardPage() {
  const { user } = useAuth();

  const analytics = useQuery({
    queryKey: studentKeys.analytics,
    queryFn: analyticsApi.student,
  });
  const profile = useQuery({ queryKey: studentKeys.profile, queryFn: profileApi.get });
  const resumes = useQuery({ queryKey: studentKeys.resumes, queryFn: resumesApi.list });
  const applications = useQuery({
    queryKey: studentKeys.applications("all", 1, 5),
    queryFn: () => applicationsApi.mine({ page: 1, size: 5 }),
  });
  const interviews = useQuery({
    queryKey: studentKeys.interviews(1, 5),
    queryFn: () => interviewsApi.list({ page: 1, size: 5 }),
  });
  const notifications = useQuery({
    queryKey: studentKeys.notifications(false, 1, 5),
    queryFn: () => notificationsApi.list({ page: 1, size: 5 }),
  });

  const primaryError =
    analytics.error ??
    profile.error ??
    applications.error ??
    interviews.error ??
    notifications.error;

  const loading =
    analytics.isLoading || profile.isLoading || applications.isLoading || interviews.isLoading;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <Skeleton className="h-4 w-96 max-w-full" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-36" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (primaryError) {
    return (
      <ErrorState
        message={normalizeError(primaryError).message}
        onRetry={() => {
          void analytics.refetch();
          void profile.refetch();
          void applications.refetch();
          void interviews.refetch();
          void notifications.refetch();
        }}
      />
    );
  }

  const data = analytics.data;
  const profileData = profile.data;
  const myResumes = resumes.data ?? [];
  const primaryResume = myResumes.find((resume) => resume.is_primary);
  const activeInterviews = (interviews.data?.items ?? []).filter(
    (session) => session.status === "in_progress",
  );
  const recentApplications = applications.data?.items ?? [];
  const recentNotifications = notifications.data?.items ?? [];
  const completeness = data?.profile_completeness ?? profileData?.profile_completeness ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.full_name.split(" ")[0] ?? "there"}`}
        description="Your real profile, applications, interviews and notifications â€” all loaded from your account."
        actions={
          <>
            <Button asChild variant="outline">
              <Link to="/student/profile">
                <UserRound className="h-4 w-4" aria-hidden /> Edit profile
              </Link>
            </Button>
            <Button asChild>
              <Link to="/student/jobs">
                <BriefcaseBusiness className="h-4 w-4" aria-hidden /> Find jobs
              </Link>
            </Button>
          </>
        }
      />

      {completeness < 100 ? (
        <Alert variant="info">
          Your profile is {completeness}% complete. A complete profile improves recommendation
          quality and gives recruiters useful context.{" "}
          <Link to="/student/profile" className="font-medium underline underline-offset-2">
            Finish your profile
          </Link>
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={TrendingUp}
          label="Profile completeness"
          value={`${completeness}%`}
          hint="Across headline, education, experience and skills"
          to="/student/profile"
        />
        <StatCard
          icon={ClipboardList}
          label="Applications"
          value={data?.application_count ?? recentApplications.length}
          hint={`${data?.offer_count ?? 0} at offer stage`}
          to="/student/applications"
        />
        <StatCard
          icon={MessageSquareText}
          label="Interview sessions"
          value={data?.interview_sessions ?? 0}
          hint={
            data?.average_interview_score != null
              ? `Average score ${data.average_interview_score}/100`
              : "Practise with real role questions"
          }
          to="/student/interviews"
        />
        <StatCard
          icon={FileText}
          label="Resumes"
          value={data?.resume_count ?? myResumes.length}
          hint={primaryResume ? `Primary: ${primaryResume.filename}` : "Upload your first resume"}
          to="/student/resumes"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Applications by stage</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link to="/student/applications">
                  View all <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            </CardHeader>
            <CardContent>
              {data && data.applications_by_status.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {data.applications_by_status.map((item) => (
                    <div
                      key={item.status}
                      className="flex items-center justify-between rounded-md border border-border bg-background px-3.5 py-3"
                    >
                      <span className="text-sm capitalize text-muted-foreground">
                        {item.status.replaceAll("_", " ")}
                      </span>
                      <span className="text-sm font-semibold">{item.count}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-border px-4 py-8 text-center">
                  <p className="text-sm font-medium">No applications yet</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Browse published roles and apply with a resume you choose.
                  </p>
                  <Button asChild className="mt-4" size="sm">
                    <Link to="/student/jobs">Browse jobs</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Recent applications</CardTitle>
              <Link
                to="/student/applications"
                className="text-sm font-medium text-primary hover:underline"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {recentApplications.length ? (
                <ul className="divide-y divide-border">
                  {recentApplications.map((application) => (
                    <li
                      key={application.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/student/applications/${application.id}`}
                          className="truncate text-sm font-medium hover:underline"
                        >
                          {application.job.title}
                        </Link>
                        <p className="break-words text-xs text-muted-foreground">
                          {application.job.company_name} Â· updated{" "}
                          {formatDate(application.updated_at)}
                        </p>
                      </div>
                      <ApplicationStatusBadge status={application.status} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  Your submitted applications will appear here.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Profile snapshot</CardTitle>
              <Badge variant={completeness === 100 ? "success" : "warning"}>{completeness}%</Badge>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-medium">{profileData?.full_name ?? user?.full_name}</p>
                <p className="text-xs text-muted-foreground">
                  {profileData?.headline || "No headline yet"}
                </p>
              </div>
              <Progress value={completeness} label="Profile completeness" />
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="text-xs text-muted-foreground">Education</dt>
                  <dd className="font-medium">{profileData?.education.length ?? 0} entries</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Experience</dt>
                  <dd className="font-medium">{profileData?.experience.length ?? 0} entries</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Skills</dt>
                  <dd className="font-medium">{profileData?.skills.length ?? 0} skills</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Location</dt>
                  <dd className="truncate font-medium">{profileData?.location || "Not set"}</dd>
                </div>
              </dl>
              <Button asChild variant="outline" className="w-full">
                <Link to="/student/profile">Edit profile</Link>
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Active interviews</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link to="/student/interviews">All</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {activeInterviews.length ? (
                <ul className="space-y-3">
                  {activeInterviews.map((session) => (
                    <li key={session.id} className="rounded-md border border-border p-3">
                      <Link
                        to={`/student/interviews/${session.id}`}
                        className="text-sm font-medium hover:underline"
                      >
                        {session.role_title}
                      </Link>
                      <p className="mt-0.5 text-xs capitalize text-muted-foreground">
                        {session.difficulty} Â· started {formatDate(session.created_at)} Â·{" "}
                        {session.answers.length}/{session.questions.length} answered
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-center">
                  <Sparkles className="mx-auto h-5 w-5 text-primary" aria-hidden />
                  <p className="mt-2 text-sm text-muted-foreground">
                    Start a practice session with real role questions.
                  </p>
                  <Button asChild size="sm" className="mt-3">
                    <Link to="/student/interviews">Start practising</Link>
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-col gap-2 space-y-0 sm:flex-row sm:items-center sm:justify-between">
              <CardTitle>Recent notifications</CardTitle>
              <Button asChild variant="ghost" size="sm">
                <Link to="/student/notifications">View all</Link>
              </Button>
            </CardHeader>
            <CardContent>
              {recentNotifications.length ? (
                <ul className="space-y-3">
                  {recentNotifications.map((notification) => (
                    <li key={notification.id} className="flex gap-2.5">
                      <Bell
                        className={
                          notification.is_read
                            ? "mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
                            : "mt-0.5 h-4 w-4 shrink-0 text-primary"
                        }
                        aria-hidden
                      />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{notification.title}</p>
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {notification.message}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="py-4 text-center text-sm text-muted-foreground">
                  No notifications yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Quick actions</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              to: "/student/resumes",
              icon: FileText,
              title: "Upload a resume",
              text: "PDF, DOCX, TXT or MD up to 5 MB.",
            },
            {
              to: "/student/jobs",
              icon: Target,
              title: "Discover roles",
              text: "Search published jobs and filter by fit.",
            },
            {
              to: "/student/applications",
              icon: ClipboardList,
              title: "Track applications",
              text: "Review status history and withdraw if needed.",
            },
            {
              to: "/student/notifications",
              icon: Bell,
              title: "Read notifications",
              text: "Status updates and interview reminders.",
            },
          ].map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="flex items-start gap-3 rounded-md border border-border p-4 transition-colors hover:bg-accent"
            >
              <action.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>
                <span className="block text-sm font-medium">{action.title}</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">{action.text}</span>
              </span>
            </Link>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
