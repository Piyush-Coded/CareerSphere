import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/features/auth/auth-context";
import { formatDate } from "@/lib/utils";

export function RoleHomePage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Welcome back, {user.full_name.split(" ")[0]}</h1>
        <p className="page-subtitle">
          {user.role === "student"
            ? "Your student workspace is ready."
            : user.role === "recruiter"
              ? "Your recruiter workspace is ready."
              : "Your administration workspace is ready."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Email</span>
              <span className="truncate font-medium">{user.email}</span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Role</span>
              <Badge className="capitalize">{user.role}</Badge>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Status</span>
              <Badge variant={user.is_active ? "success" : "destructive"}>
                {user.is_active ? "Active" : "Inactive"}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-muted-foreground">Member since</span>
              <span className="font-medium">{formatDate(user.created_at)}</span>
            </div>
          </CardContent>
        </Card>

        <Card className="sm:col-span-1 lg:col-span-2">
          <CardHeader>
            <CardTitle>Workspace foundation</CardTitle>
          </CardHeader>
          <CardContent className="text-sm leading-relaxed text-muted-foreground">
            Authentication, session refresh and role-based access are connected to the live
            CareerSphere API. Your account data above is loaded from the authenticated session.
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
