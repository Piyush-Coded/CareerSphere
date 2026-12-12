import { Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/app/layouts/AppLayout";
import { PublicLayout } from "@/app/layouts/AppLayout";
import { RequireAuth, RequireRole } from "@/app/guards";
import { useAuth, roleHome } from "@/features/auth/auth-context";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { RegisterPage } from "@/features/auth/pages/RegisterPage";
import { LoadingScreen } from "@/components/feedback/LoadingScreen";
import { LandingPage } from "@/pages/LandingPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { RoleHomePage } from "@/pages/RoleHomePage";
import { UnauthorizedPage } from "@/pages/UnauthorizedPage";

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
        <Route path="/" element={<LandingPage />} />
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
            <Route index element={<RoleHomePage />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={["recruiter"]} />}>
          <Route path="/recruiter" element={<AppLayout />}>
            <Route index element={<RoleHomePage />} />
          </Route>
        </Route>
        <Route element={<RequireRole roles={["admin"]} />}>
          <Route path="/admin" element={<AppLayout />}>
            <Route index element={<RoleHomePage />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
