import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout, PublicLayout } from "@/app/layouts/AppLayout";
import { RequireAuth, RequireRole } from "@/app/guards";
import { useAuth, roleHome } from "@/features/auth/auth-context";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { ApplicationDetailPage } from "@/features/student/pages/ApplicationDetailPage";
import { ApplicationsPage } from "@/features/student/pages/ApplicationsPage";
import { DashboardPage } from "@/features/student/pages/DashboardPage";
import { InterviewDetailPage } from "@/features/student/pages/InterviewDetailPage";
import { InterviewsPage } from "@/features/student/pages/InterviewsPage";
import { JobDetailPage } from "@/features/student/pages/JobDetailPage";
import { JobsPage } from "@/features/student/pages/JobsPage";
import { NotificationsPage } from "@/features/student/pages/NotificationsPage";
import { ProfilePage } from "@/features/student/pages/ProfilePage";
import { ResumesPage } from "@/features/student/pages/ResumesPage";
import { LoadingScreen } from "@/components/feedback/LoadingScreen";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { UnauthorizedPage } from "@/pages/UnauthorizedPage";
import { AboutPage } from "@/pages/public/AboutPage";
import { FeaturesPage } from "@/pages/public/FeaturesPage";
import { ForRecruitersPage } from "@/pages/public/ForRecruitersPage";
import { ForStudentsPage } from "@/pages/public/ForStudentsPage";
import { HomePage } from "@/pages/public/HomePage";
import { HowItWorksPage } from "@/pages/public/HowItWorksPage";

const RecruiterDashboardPage = lazy(() =>
  import("@/features/recruiter/pages/DashboardPage").then((module) => ({
    default: module.RecruiterDashboardPage,
  })),
);
const RecruiterProfilePage = lazy(() =>
  import("@/features/recruiter/pages/ProfilePage").then((module) => ({
    default: module.RecruiterProfilePage,
  })),
);
const RecruiterJobsPage = lazy(() =>
  import("@/features/recruiter/pages/JobsPage").then((module) => ({
    default: module.RecruiterJobsPage,
  })),
);
const RecruiterJobFormPage = lazy(() =>
  import("@/features/recruiter/pages/JobFormPage").then((module) => ({
    default: module.RecruiterJobFormPage,
  })),
);
const RecruiterApplicantsPage = lazy(() =>
  import("@/features/recruiter/pages/ApplicantsPage").then((module) => ({
    default: module.RecruiterApplicantsPage,
  })),
);
const RecruiterApplicantDetailPage = lazy(() =>
  import("@/features/recruiter/pages/ApplicantDetailPage").then((module) => ({
    default: module.RecruiterApplicantDetailPage,
  })),
);
const RecruiterInterviewsPage = lazy(() =>
  import("@/features/recruiter/pages/InterviewsPage").then((module) => ({
    default: module.RecruiterInterviewsPage,
  })),
);
const RecruiterNotificationsPage = lazy(() =>
  import("@/features/recruiter/pages/NotificationsPage").then((module) => ({
    default: module.RecruiterNotificationsPage,
  })),
);

const AdminOverviewPage = lazy(() =>
  import("@/features/admin/pages/OverviewPage").then((module) => ({
    default: module.AdminOverviewPage,
  })),
);
const AdminUsersPage = lazy(() =>
  import("@/features/admin/pages/UsersPage").then((module) => ({
    default: module.AdminUsersPage,
  })),
);
const AdminUserDetailPage = lazy(() =>
  import("@/features/admin/pages/UserDetailPage").then((module) => ({
    default: module.AdminUserDetailPage,
  })),
);
const AdminCompaniesPage = lazy(() =>
  import("@/features/admin/pages/CompaniesPage").then((module) => ({
    default: module.AdminCompaniesPage,
  })),
);
const AdminJobsPage = lazy(() =>
  import("@/features/admin/pages/JobsPage").then((module) => ({
    default: module.AdminJobsPage,
  })),
);
const AdminJobDetailPage = lazy(() =>
  import("@/features/admin/pages/JobDetailPage").then((module) => ({
    default: module.AdminJobDetailPage,
  })),
);
const AdminApplicationsPage = lazy(() =>
  import("@/features/admin/pages/ApplicationsPage").then((module) => ({
    default: module.AdminApplicationsPage,
  })),
);
const AdminApplicationDetailPage = lazy(() =>
  import("@/features/admin/pages/ApplicationDetailPage").then((module) => ({
    default: module.AdminApplicationDetailPage,
  })),
);
const AdminAuditLogPage = lazy(() =>
  import("@/features/admin/pages/AuditLogPage").then((module) => ({
    default: module.AdminAuditLogPage,
  })),
);
const AdminAnalyticsPage = lazy(() =>
  import("@/features/admin/pages/AnalyticsPage").then((module) => ({
    default: module.AdminAnalyticsPage,
  })),
);

function WorkspaceSuspense({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<LoadingScreen label="Loading workspace…" />}>{children}</Suspense>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuth();
  if (status === "loading") return <LoadingScreen label="Checking your session…" />;
  if (status === "authenticated" && user) return <Navigate to={roleHome(user.role)} replace />;
  return <>{children}</>;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/for-students" element={<ForStudentsPage />} />
        <Route path="/for-recruiters" element={<ForRecruitersPage />} />
        <Route path="/about" element={<AboutPage />} />
      </Route>

      <Route
        path="/login"
        element={
          <GuestOnly>
            <LoginPage />
          </GuestOnly>
        }
      />
      <Route
        path="/register/student"
        element={
          <GuestOnly>
            <RegisterPage role="student" />
          </GuestOnly>
        }
      />
      <Route
        path="/register/recruiter"
        element={
          <GuestOnly>
            <RegisterPage role="recruiter" />
          </GuestOnly>
        }
      />
      <Route path="/unauthorized" element={<UnauthorizedPage />} />

      <Route element={<RequireAuth />}>
        <Route element={<RequireRole roles={["student"]} />}>
          <Route path="/student" element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="resumes" element={<ResumesPage />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="jobs/:jobId" element={<JobDetailPage />} />
            <Route path="applications" element={<ApplicationsPage />} />
            <Route path="applications/:applicationId" element={<ApplicationDetailPage />} />
            <Route path="interviews" element={<InterviewsPage />} />
            <Route path="interviews/:sessionId" element={<InterviewDetailPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={["recruiter"]} />}>
          <Route path="/recruiter" element={<AppLayout />}>
            <Route
              index
              element={
                <WorkspaceSuspense>
                  <RecruiterDashboardPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="jobs"
              element={
                <WorkspaceSuspense>
                  <RecruiterJobsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="jobs/new"
              element={
                <WorkspaceSuspense>
                  <RecruiterJobFormPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="jobs/:jobId/edit"
              element={
                <WorkspaceSuspense>
                  <RecruiterJobFormPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="applicants"
              element={
                <WorkspaceSuspense>
                  <RecruiterApplicantsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="applicants/:applicationId"
              element={
                <WorkspaceSuspense>
                  <RecruiterApplicantDetailPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="interviews"
              element={
                <WorkspaceSuspense>
                  <RecruiterInterviewsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="notifications"
              element={
                <WorkspaceSuspense>
                  <RecruiterNotificationsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="profile"
              element={
                <WorkspaceSuspense>
                  <RecruiterProfilePage />
                </WorkspaceSuspense>
              }
            />
          </Route>
        </Route>
        <Route element={<RequireRole roles={["admin"]} />}>
          <Route path="/admin" element={<AppLayout />}>
            <Route
              index
              element={
                <WorkspaceSuspense>
                  <AdminOverviewPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="users"
              element={
                <WorkspaceSuspense>
                  <AdminUsersPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="users/:userId"
              element={
                <WorkspaceSuspense>
                  <AdminUserDetailPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="companies"
              element={
                <WorkspaceSuspense>
                  <AdminCompaniesPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="jobs"
              element={
                <WorkspaceSuspense>
                  <AdminJobsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="jobs/:jobId"
              element={
                <WorkspaceSuspense>
                  <AdminJobDetailPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="applications"
              element={
                <WorkspaceSuspense>
                  <AdminApplicationsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="applications/:applicationId"
              element={
                <WorkspaceSuspense>
                  <AdminApplicationDetailPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="audit"
              element={
                <WorkspaceSuspense>
                  <AdminAuditLogPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="analytics"
              element={
                <WorkspaceSuspense>
                  <AdminAnalyticsPage />
                </WorkspaceSuspense>
              }
            />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
