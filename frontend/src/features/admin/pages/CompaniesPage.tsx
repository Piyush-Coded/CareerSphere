import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, Building2, Search, ShieldOff, X } from "lucide-react";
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
import { formatDate } from "@/lib/utils";
import { adminApi, adminKeys } from "../api";

const PAGE_SIZE = 12;

type VerifiedFilter = "" | "verified" | "unverified";

export function AdminCompaniesPage() {
  const queryClient = useQueryClient();
  const [qInput, setQInput] = useState("");
  const [verifiedInput, setVerifiedInput] = useState<VerifiedFilter>("");
  const [applied, setApplied] = useState({ q: "", verified: "" as VerifiedFilter });
  const [page, setPage] = useState(1);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const filters = {
    q: applied.q || undefined,
    verified: applied.verified === "" ? undefined : applied.verified === "verified",
    page,
    size: PAGE_SIZE,
  };

  const companiesQuery = useQuery({
    queryKey: adminKeys.companies(filters),
    queryFn: () => adminApi.companies(filters),
  });

  const verify = useMutation({
    mutationFn: ({ id, isVerified }: { id: string; isVerified: boolean }) =>
      adminApi.verifyCompany(id, isVerified),
    onSuccess: (company) => {
      setActionError(null);
      setNotice(
        company.is_verified
          ? `${company.name} is now verified.`
          : `${company.name} is no longer verified.`,
      );
      void queryClient.invalidateQueries({ queryKey: ["admin", "companies"] });
      void queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
    },
    onError: (error) => setActionError(normalizeError(error).message),
  });

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setApplied({ q: qInput.trim(), verified: verifiedInput });
    setPage(1);
  }

  function clearFilters() {
    setQInput("");
    setVerifiedInput("");
    setApplied({ q: "", verified: "" });
    setPage(1);
  }

  const companies = companiesQuery.data?.items ?? [];
  const hasFilters = Boolean(applied.q || applied.verified);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Companies"
        description="Review recruiter organisations and manage platform verification."
      />

      {actionError ? <Alert>{actionError}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardContent className="p-4 sm:p-5">
          <form
            className="grid gap-3 sm:grid-cols-[1fr_200px_auto_auto] sm:items-end"
            onSubmit={applyFilters}
          >
            <div className="space-y-2">
              <Label htmlFor="company-search">Company</Label>
              <Input
                id="company-search"
                value={qInput}
                onChange={(event) => setQInput(event.target.value)}
                placeholder="Search companies"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-verified">Verification</Label>
              <Select
                id="company-verified"
                value={verifiedInput}
                onChange={(event) => setVerifiedInput(event.target.value as VerifiedFilter)}
              >
                <option value="">All companies</option>
                <option value="verified">Verified</option>
                <option value="unverified">Unverified</option>
              </Select>
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" aria-hidden /> Filter
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={clearFilters}
              disabled={!hasFilters && !qInput && !verifiedInput}
            >
              <X className="h-4 w-4" aria-hidden /> Clear
            </Button>
          </form>
        </CardContent>
      </Card>

      {companiesQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-44" />
          ))}
        </div>
      ) : companiesQuery.isError ? (
        <ErrorState
          title="Companies unavailable"
          message={normalizeError(companiesQuery.error).message}
          onRetry={() => void companiesQuery.refetch()}
        />
      ) : companies.length === 0 ? (
        <EmptyState
          icon={Building2}
          title={hasFilters ? "No companies match those filters" : "No companies yet"}
          description={
            hasFilters
              ? "Try a different name or verification state."
              : "Companies created by recruiters will appear here."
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
        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {companies.map((company) => (
              <Card key={company.id}>
                <CardContent className="flex h-full flex-col gap-4 p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex min-w-0 items-start gap-3">
                      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                        <Building2 className="h-5 w-5" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold tracking-tight">
                          {company.name}
                        </p>
                        <p className="break-words text-xs text-muted-foreground">
                          {company.owner_name ? `Owned by ${company.owner_name}` : company.slug}
                        </p>
                      </div>
                    </div>
                    <Badge variant={company.is_verified ? "success" : "outline"}>
                      {company.is_verified ? "Verified" : "Unverified"}
                    </Badge>
                  </div>

                  <p className="line-clamp-2 text-sm text-muted-foreground">
                    {company.tagline || company.description || "No company description provided."}
                  </p>

                  <dl className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <div>
                      <dt className="font-medium text-foreground">Industry</dt>
                      <dd>{company.industry || "â€”"}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-foreground">Size</dt>
                      <dd>{company.company_size || "â€”"}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-foreground">Location</dt>
                      <dd>{company.location || "â€”"}</dd>
                    </div>
                    <div>
                      <dt className="font-medium text-foreground">Created</dt>
                      <dd>{formatDate(company.created_at)}</dd>
                    </div>
                  </dl>

                  <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Button asChild size="sm" variant="outline">
                      <Link to={`/admin/users/${company.owner_id}`}>View owner</Link>
                    </Button>
                    <Button asChild size="sm" variant="ghost">
                      <Link to={`/admin/jobs?company_id=${company.id}`}>
                        {company.jobs_count ?? 0} job{(company.jobs_count ?? 0) === 1 ? "" : "s"}
                      </Link>
                    </Button>
                    {company.is_verified ? (
                      <ConfirmDialog
                        trigger={
                          <Button size="sm" variant="ghost" className="ml-auto">
                            <ShieldOff className="h-4 w-4" aria-hidden /> Unverify
                          </Button>
                        }
                        title={`Remove verification from ${company.name}?`}
                        description="Verified status is shown across public job listings. The change is recorded in the audit log."
                        confirmLabel="Remove verification"
                        onConfirm={() => verify.mutateAsync({ id: company.id, isVerified: false })}
                      />
                    ) : (
                      <Button
                        size="sm"
                        className="ml-auto"
                        loading={verify.isPending && verify.variables?.id === company.id}
                        onClick={() => verify.mutate({ id: company.id, isVerified: true })}
                      >
                        <BadgeCheck className="h-4 w-4" aria-hidden /> Verify
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Pagination
            page={companiesQuery.data?.page ?? page}
            pages={companiesQuery.data?.pages ?? 1}
            total={companiesQuery.data?.total ?? 0}
            onPageChange={setPage}
            label="companies"
          />
        </div>
      )}
    </div>
  );
}
