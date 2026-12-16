import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarClock,
  GraduationCap,
  Mail,
  MapPin,
  ShieldCheck,
  UserRoundX,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { ApplicationStatusBadge } from "@/components/data/StatusBadge";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import { formatDate, formatDateTime } from "@/lib/utils";
import { useAuth } from "@/features/auth/auth-context";
import { adminApi, adminKeys } from "../api";
import { roleLabel, userInitials } from "../utils";

export function AdminUserDetailPage() {
  const { userId } = useParams();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);

  const userQuery = useQuery({
    queryKey: adminKeys.user(userId ?? ""),
    queryFn: () => adminApi.user(userId as string),
    enabled: Boolean(userId),
  });
  const user = userQuery.data;

  const profileQuery = useQuery({
    queryKey: adminKeys.studentProfile(user?.id ?? ""),
    queryFn: () => adminApi.studentProfile(user!.id),
    enabled: Boolean(user && user.role === "student"),
  });
  const applicationsQuery = useQuery({
    queryKey: adminKeys.applications(
      user?.role === "recruiter"
        ? { recruiter_id: user.id, size: 20 }
        : { student_id: user?.id, size: 20 },
    ),
    queryFn: () =>
      adminApi.applications(
        user?.role === "recruiter"
          ? { recruiter_id: user!.id, size: 20 }
          : { student_id: user!.id, size: 20 },
      ),
    enabled: Boolean(user && user.role !== "admin"),
  });
  const companiesQuery = useQuery({
    queryKey: adminKeys.companies({ owner_id: user?.id, size: 20 }),
    queryFn: () => adminApi.companies({ owner_id: user!.id, size: 20 }),
    enabled: Boolean(user && user.role === "recruiter"),
  });
  const jobsQuery = useQuery({
    queryKey: adminKeys.jobs({ recruiter_id: user?.id, size: 20 }),
    queryFn: () => adminApi.jobs({ recruiter_id: user!.id, size: 20 }),
    enabled: Boolean(user && user.role === "recruiter"),
  });

  const toggleActive = useMutation({
    mutationFn: () => adminApi.updateUser(user!.id, { is_active: !user!.is_active }),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      void queryClient.invalidateQueries({ queryKey: adminKeys.user(user!.id) });
      void queryClient.invalidateQueries({ queryKey: adminKeys.stats });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  if (!userId) return null;

  if (userQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20" />
        <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  if (userQuery.isError || !user) {
    return (
      <ErrorState
        title="Account unavailable"
        message={normalizeError(userQuery.error).message}
        onRetry={() => void userQuery.refetch()}
      />
    );
  }

  const profile = profileQuery.data;
  const applications = applicationsQuery.data?.items ?? [];
  const isSelf = currentUser?.id === user.id;

  return (
    <div className="space-y-6">
      <PageHeader
        title={user.full_name}
        description={`${roleLabel(user.role)} account Â· joined ${formatDate(user.created_at)}`}
        actions={
          <Button asChild variant="outline">
            <Link to="/admin/users">
              <ArrowLeft className="h-4 w-4" aria-hidden /> All users
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={user.role === "admin" ? "default" : "secondary"}>
          {roleLabel(user.role)}
        </Badge>
        <Badge variant={user.is_active ? "success" : "destructive"}>
          {user.is_active ? "Active" : "Deactivated"}
        </Badge>
        {user.is_verified ? (
          <Badge variant="outline">
            <ShieldCheck className="mr-1 h-3 w-3" aria-hidden /> Verified
          </Badge>
        ) : null}
        {isSelf ? <Badge variant="outline">Your account</Badge> : null}
      </div>

      {actionError ? <Alert>{actionError}</Alert> : null}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Account</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-start gap-4">
                <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-primary/10 text-lg font-semibold text-primary">
                  {userInitials(user)}
                </span>
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="inline-flex items-center gap-1.5 font-medium">
                    <Mail className="h-4 w-4 text-muted-foreground" aria-hidden /> {user.email}
                  </p>
                  <p className="text-muted-foreground">Created {formatDateTime(user.created_at)}</p>
                  <p className="text-muted-foreground">
                    {user.last_login_at
                      ? `Last login ${formatDateTime(user.last_login_at)}`
                      : "No login recorded"}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {user.role === "student" ? (
            <Card>
              <CardHeader>
                <CardTitle>Student profile</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {profileQuery.isLoading ? (
                  <Skeleton className="h-40" />
                ) : profileQuery.isError || !profile ? (
                  <p className="text-sm text-muted-foreground">
                    This student has not completed a public profile yet.
                  </p>
                ) : (
                  <>
                    <div>
                      <h3 className="text-sm font-semibold">
                        {profile.headline || profile.current_title || "Student overview"}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          {profile.years_experience} year
                          {profile.years_experience === 1 ? "" : "s"} experience
                        </span>
                        {profile.location ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" aria-hidden /> {profile.location}
                          </span>
                        ) : null}
                        <span>{profile.profile_completeness}% profile completeness</span>
                      </div>
                    </div>
                    {profile.bio ? (
                      <p className="text-sm leading-relaxed text-muted-foreground">{profile.bio}</p>
                    ) : null}

                    {profile.skills.length > 0 ? (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Skills
                        </h4>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {profile.skills.map((item) => (
                            <Badge key={item.skill.id} variant="secondary">
                              {item.skill.name}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {profile.experience.length > 0 ? (
                      <div>
                        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          Experience
                        </h4>
                        <ul className="mt-2 space-y-2">
                          {profile.experience.map((item) => (
                            <li key={item.id} className="text-sm">
                              <p className="font-medium">
                                {item.title} Â· {item.company}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {formatDate(item.start_date)} â€“{" "}
                                {item.is_current ? "Present" : formatDate(item.end_date)}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}

                    {profile.education.length > 0 ? (
                      <div>
                        <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                          <GraduationCap className="h-3.5 w-3.5" aria-hidden /> Education
                        </h4>
                        <ul className="mt-2 space-y-2">
                          {profile.education.map((item) => (
                            <li key={item.id} className="text-sm">
                              <p className="font-medium">{item.institution}</p>
                              <p className="text-xs text-muted-foreground">
                                {item.degree}
                                {item.field_of_study ? ` Â· ${item.field_of_study}` : ""} Â·{" "}
                                {item.start_year ?? "?"}â€“{item.end_year ?? "present"}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </>
                )}
              </CardContent>
            </Card>
          ) : null}

          {user.role === "recruiter" ? (
            <>
              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle>Companies</CardTitle>
                  <Badge variant="outline">{companiesQuery.data?.total ?? 0}</Badge>
                </CardHeader>
                <CardContent>
                  {companiesQuery.isLoading ? (
                    <Skeleton className="h-20" />
                  ) : (companiesQuery.data?.items ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No companies created.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {(companiesQuery.data?.items ?? []).map((company) => (
                        <div key={company.id} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <Building2 className="h-4 w-4 text-muted-foreground" aria-hidden />
                            <p className="text-sm font-medium">{company.name}</p>
                            <Badge variant={company.is_verified ? "success" : "outline"}>
                              {company.is_verified ? "Verified" : "Unverified"}
                            </Badge>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {[company.industry, company.company_size, company.location]
                              .filter(Boolean)
                              .join(" Â· ") || "No company details"}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <CardTitle>Jobs</CardTitle>
                  <Badge variant="outline">{jobsQuery.data?.total ?? 0}</Badge>
                </CardHeader>
                <CardContent>
                  {jobsQuery.isLoading ? (
                    <Skeleton className="h-20" />
                  ) : (jobsQuery.data?.items ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No jobs created.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {(jobsQuery.data?.items ?? []).map((job) => (
                        <div
                          key={job.id}
                          className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                        >
                          <div className="min-w-0">
                            <Link
                              to={`/admin/jobs/${job.id}`}
                              className="truncate text-sm font-medium hover:underline"
                            >
                              {job.title}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {job.company.name} Â· {job.application_count ?? 0} application
                              {(job.application_count ?? 0) === 1 ? "" : "s"}
                            </p>
                          </div>
                          <Badge variant={job.status === "published" ? "success" : "outline"}>
                            {job.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : null}

          {user.role !== "admin" ? (
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle>
                  {user.role === "recruiter" ? "Applications received" : "Applications"}
                </CardTitle>
                <Badge variant="outline">{applicationsQuery.data?.total ?? 0}</Badge>
              </CardHeader>
              <CardContent>
                {applicationsQuery.isLoading ? (
                  <Skeleton className="h-24" />
                ) : applications.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No applications recorded.</p>
                ) : (
                  <div className="divide-y divide-border">
                    {applications.map((application) => (
                      <div
                        key={application.id}
                        className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0">
                          <Link
                            to={`/admin/applications/${application.id}`}
                            className="text-sm font-medium hover:underline"
                          >
                            {application.job.title} Â· {application.job.company_name}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {application.student.full_name} Â· {formatDate(application.updated_at)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <ApplicationStatusBadge status={application.status} />
                          <Button asChild size="sm" variant="ghost">
                            <Link to={`/admin/applications/${application.id}`}>
                              <ArrowRight className="h-4 w-4" aria-hidden />
                            </Link>
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Account access</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {isSelf ? (
                <p className="text-sm text-muted-foreground">
                  You cannot deactivate your own administrator account.
                </p>
              ) : user.is_active ? (
                <ConfirmDialog
                  trigger={
                    <Button
                      variant="outline"
                      className="w-full text-destructive hover:text-destructive"
                    >
                      <UserRoundX className="h-4 w-4" aria-hidden /> Deactivate account
                    </Button>
                  }
                  title={`Deactivate ${user.full_name}?`}
                  description="All refresh tokens are revoked immediately. The account cannot sign in or use protected endpoints until it is reactivated."
                  confirmLabel="Deactivate account"
                  dangerous
                  onConfirm={() => toggleActive.mutateAsync()}
                />
              ) : (
                <Button
                  className="w-full"
                  loading={toggleActive.isPending}
                  onClick={() => toggleActive.mutate()}
                >
                  Reactivate account
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Deactivation is recorded in the audit log and the user receives a system
                notification.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Role capabilities</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              {user.role === "student" ? (
                <p>
                  Can manage their own profile, resumes, applications and interview practice. Cannot
                  access recruiter or admin routes.
                </p>
              ) : user.role === "recruiter" ? (
                <p>
                  Manages their companies and jobs, reviews applicants for their own roles and
                  schedules interviews. Cannot withdraw applications or access admin routes.
                </p>
              ) : (
                <p>
                  Platform-wide visibility and moderation. Admin actions are recorded in the audit
                  log; application states are read-only for monitoring.
                </p>
              )}
            </CardContent>
          </Card>

          {user.role === "recruiter" ? (
            <Card>
              <CardHeader>
                <CardTitle>Recruitment activity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Companies</span>
                  <span className="font-medium">{companiesQuery.data?.total ?? 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Jobs</span>
                  <span className="font-medium">{jobsQuery.data?.total ?? 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Applications</span>
                  <span className="font-medium">{applicationsQuery.data?.total ?? 0}</span>
                </div>
              </CardContent>
            </Card>
          ) : user.role === "student" ? (
            <Card>
              <CardHeader>
                <CardTitle>Student activity</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Applications</span>
                  <span className="font-medium">{applicationsQuery.data?.total ?? 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Skills</span>
                  <span className="font-medium">{profile?.skills.length ?? 0}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Profile completeness</span>
                  <span className="font-medium">
                    {profile ? `${profile.profile_completeness}%` : "â€”"}
                  </span>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardContent className="flex items-start gap-3 p-5 text-xs text-muted-foreground">
              <CalendarClock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              Resume files and personal documents are not exposed on administrative monitoring
              screens. Open an application to review authorised metadata.
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
