import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout, PublicLayout } from "@/app/layouts/AppLayout";
import { RequireAuth, RequireRole } from "@/app/guards";
import { useAuth, roleHome } from "@/features/auth/auth-context";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { LoadingScreen } from "@/components/feedback/LoadingScreen";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { UnauthorizedPage } from "@/pages/UnauthorizedPage";
import { AboutPage } from "@/pages/public/AboutPage";
import { FeaturesPage } from "@/pages/public/FeaturesPage";
import { ForRecruitersPage } from "@/pages/public/ForRecruitersPage";
import { ForStudentsPage } from "@/pages/public/ForStudentsPage";
import { HomePage } from "@/pages/public/HomePage";
import { HowItWorksPage } from "@/pages/public/HowItWorksPage";

const StudentDashboardPage = lazy(() =>
  import("@/features/student/pages/DashboardPage").then((module) => ({
    default: module.DashboardPage,
  })),
);
const StudentProfilePage = lazy(() =>
  import("@/features/student/pages/ProfilePage").then((module) => ({
    default: module.ProfilePage,
  })),
);
const StudentResumesPage = lazy(() =>
  import("@/features/student/pages/ResumesPage").then((module) => ({
    default: module.ResumesPage,
  })),
);
const StudentJobsPage = lazy(() =>
  import("@/features/student/pages/JobsPage").then((module) => ({
    default: module.JobsPage,
  })),
);
const StudentJobDetailPage = lazy(() =>
  import("@/features/student/pages/JobDetailPage").then((module) => ({
    default: module.JobDetailPage,
  })),
);
const StudentApplicationsPage = lazy(() =>
  import("@/features/student/pages/ApplicationsPage").then((module) => ({
    default: module.ApplicationsPage,
  })),
);
const StudentApplicationDetailPage = lazy(() =>
  import("@/features/student/pages/ApplicationDetailPage").then((module) => ({
    default: module.ApplicationDetailPage,
  })),
);
const StudentInterviewsPage = lazy(() =>
  import("@/features/student/pages/InterviewsPage").then((module) => ({
    default: module.InterviewsPage,
  })),
);
const StudentInterviewDetailPage = lazy(() =>
  import("@/features/student/pages/InterviewDetailPage").then((module) => ({
    default: module.InterviewDetailPage,
  })),
);
const StudentNotificationsPage = lazy(() =>
  import("@/features/student/pages/NotificationsPage").then((module) => ({
    default: module.NotificationsPage,
  })),
);
const StudentRecommendationsPage = lazy(() =>
  import("@/features/student/pages/RecommendationsPage").then((module) => ({
    default: module.RecommendationsPage,
  })),
);
const StudentSkillGapPage = lazy(() =>
  import("@/features/student/pages/SkillGapPage").then((module) => ({
    default: module.SkillGapPage,
  })),
);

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
        path="/register"
        element={
          <GuestOnly>
            <Navigate to="/register/student" replace />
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
            <Route
              index
              element={
                <WorkspaceSuspense>
                  <StudentDashboardPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="recommendations"
              element={
                <WorkspaceSuspense>
                  <StudentRecommendationsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="skill-gap"
              element={
                <WorkspaceSuspense>
                  <StudentSkillGapPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="skill-gap/:jobId"
              element={
                <WorkspaceSuspense>
                  <StudentSkillGapPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="profile"
              element={
                <WorkspaceSuspense>
                  <StudentProfilePage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="resumes"
              element={
                <WorkspaceSuspense>
                  <StudentResumesPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="jobs"
              element={
                <WorkspaceSuspense>
                  <StudentJobsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="jobs/:jobId"
              element={
                <WorkspaceSuspense>
                  <StudentJobDetailPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="applications"
              element={
                <WorkspaceSuspense>
                  <StudentApplicationsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="applications/:applicationId"
              element={
                <WorkspaceSuspense>
                  <StudentApplicationDetailPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="interviews"
              element={
                <WorkspaceSuspense>
                  <StudentInterviewsPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="interviews/:sessionId"
              element={
                <WorkspaceSuspense>
                  <StudentInterviewDetailPage />
                </WorkspaceSuspense>
              }
            />
            <Route
              path="notifications"
              element={
                <WorkspaceSuspense>
                  <StudentNotificationsPage />
                </WorkspaceSuspense>
              }
            />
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
