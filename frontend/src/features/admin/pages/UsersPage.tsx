import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Search, ShieldCheck, UserCog, UserRoundX, X } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { AdminUser, UserRole } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";
import { useAuth } from "@/features/auth/auth-context";
import { adminApi, adminKeys } from "../api";
import { roleLabel, userInitials } from "../utils";

const PAGE_SIZE = 15;

type RoleFilter = UserRole | "";
type ActiveFilter = "" | "active" | "inactive";

export function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [qInput, setQInput] = useState("");
  const [roleInput, setRoleInput] = useState<RoleFilter>("");
  const [activeInput, setActiveInput] = useState<ActiveFilter>("");
  const [applied, setApplied] = useState({
    q: "",
    role: "" as RoleFilter,
    active: "" as ActiveFilter,
  });
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filters = {
    q: applied.q || undefined,
    role: applied.role || undefined,
    active: applied.active === "" ? undefined : applied.active === "active",
    page,
    size: PAGE_SIZE,
  };

  const usersQuery = useQuery({
    queryKey: adminKeys.users(filters),
    queryFn: () => adminApi.users(filters),
  });

  function invalidate() {
    void queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
    void queryClient.invalidateQueries({ queryKey: adminKeys.stats });
    void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
  }

  const toggleActive = useMutation({
    mutationFn: (target: AdminUser) =>
      adminApi.updateUser(target.id, { is_active: !target.is_active }),
    onSuccess: (updated) => {
      setActionError(null);
      setNotice(
        updated.is_active
          ? `${updated.full_name} can sign in again.`
          : `${updated.full_name} is deactivated and their sessions were revoked.`,
      );
      invalidate();
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setApplied({ q: qInput.trim(), role: roleInput, active: activeInput });
    setPage(1);
  }

  function clearFilters() {
    setQInput("");
    setRoleInput("");
    setActiveInput("");
    setApplied({ q: "", role: "", active: "" });
    setPage(1);
  }

  const users = usersQuery.data?.items ?? [];
  const hasFilters = Boolean(applied.q || applied.role || applied.active);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Users"
        description="Search accounts, inspect roles and control platform access. Deactivation takes effect immediately."
      />

      {actionError ? <Alert>{actionError}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            className="grid gap-3 lg:grid-cols-[1fr_190px_190px_auto_auto] lg:items-end"
            onSubmit={applyFilters}
          >
            <div className="space-y-2">
              <Label htmlFor="user-search">Name or email</Label>
              <Input
                id="user-search"
                value={qInput}
                onChange={(event) => setQInput(event.target.value)}
                placeholder="Search accounts"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="user-role">Role</Label>
              <Select
                id="user-role"
                value={roleInput}
                onChange={(event) => setRoleInput(event.target.value as RoleFilter)}
              >
                <option value="">All roles</option>
                <option value="student">Student</option>
                <option value="recruiter">Recruiter</option>
                <option value="admin">Admin</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="user-active">Status</Label>
              <Select
                id="user-active"
                value={activeInput}
                onChange={(event) => setActiveInput(event.target.value as ActiveFilter)}
              >
                <option value="">All statuses</option>
                <option value="active">Active</option>
                <option value="inactive">Deactivated</option>
              </Select>
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" aria-hidden /> Filter
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={clearFilters}
              disabled={!hasFilters && !qInput && !roleInput && !activeInput}
            >
              <X className="h-4 w-4" aria-hidden /> Clear
            </Button>
          </form>
        </CardContent>
      </Card>

      {usersQuery.isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-20" />
          ))}
        </div>
      ) : usersQuery.isError ? (
        <ErrorState
          title="Users unavailable"
          message={normalizeError(usersQuery.error).message}
          onRetry={() => void usersQuery.refetch()}
        />
      ) : users.length === 0 ? (
        <EmptyState
          icon={UserCog}
          title={hasFilters ? "No users match those filters" : "No users yet"}
          description={
            hasFilters
              ? "Try a different search, role or status."
              : "Registered students and recruiters will appear here."
          }
          action={
            hasFilters ? (
              <Button variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="space-y-3">
          {users.map((user) => {
            const isSelf = currentUser?.id === user.id;
            return (
              <Card key={user.id}>
                <CardContent className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {userInitials(user)}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/admin/users/${user.id}`}
                          className="text-base font-semibold tracking-tight hover:underline"
                        >
                          {user.full_name}
                        </Link>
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
                        {isSelf ? <Badge variant="outline">You</Badge> : null}
                      </div>
                      <p className="mt-0.5 break-all text-sm text-muted-foreground">{user.email}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Joined {formatDate(user.created_at)}
                        {user.last_login_at
                          ? ` Â· Last login ${formatDate(user.last_login_at)}`
                          : " Â· No login recorded"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/admin/users/${user.id}`}>
                        Inspect <ArrowRight className="h-4 w-4" aria-hidden />
                      </Link>
                    </Button>
                    {isSelf ? null : user.is_active ? (
                      <ConfirmDialog
                        trigger={
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                          >
                            <UserRoundX className="h-4 w-4" aria-hidden /> Deactivate
                          </Button>
                        }
                        title={`Deactivate ${user.full_name}?`}
                        description="Their refresh tokens are revoked immediately and protected requests will fail until the account is reactivated."
                        confirmLabel="Deactivate account"
                        dangerous
                        onConfirm={() => toggleActive.mutateAsync(user)}
                      />
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        loading={toggleActive.isPending && toggleActive.variables?.id === user.id}
                        onClick={() => toggleActive.mutate(user)}
                      >
                        Reactivate
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
          <Pagination
            page={usersQuery.data?.page ?? page}
            pages={usersQuery.data?.pages ?? 1}
            total={usersQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="users"
          />
        </div>
      )}
    </div>
  );
}
