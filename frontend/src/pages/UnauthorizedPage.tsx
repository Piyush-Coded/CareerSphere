import { Link } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth, roleHome } from "@/features/auth/auth-context";

export function UnauthorizedPage() {
  const { user } = useAuth();
  return (
    <div className="grid min-h-screen place-items-center bg-background px-6">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" aria-hidden />
        </div>
        <h1 className="mt-5 text-2xl font-bold tracking-tight">Access not allowed</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Your account does not have permission to view this area. If you believe this is a
          mistake, contact an administrator.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button asChild>
            <Link to={user ? roleHome(user.role) : "/login"}>
              {user ? "Back to dashboard" : "Sign in"}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link to="/">Go home</Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
