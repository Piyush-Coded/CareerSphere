import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Building2,
  CheckCircle2,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
} from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { normalizeError } from "@/lib/api/errors";
import type { Company, CompanyCreate } from "@/lib/api/types";
import { formatDate } from "@/lib/utils";
import { useAuth } from "@/features/auth/auth-context";
import { authApi } from "@/features/auth/api";
import { companiesApi, recruiterKeys } from "../api";
import { accountSchema, companySchema, type AccountValues, type CompanyValues } from "../schemas";
import { companySizeOptions } from "../utils";

function companyValues(company?: Company | null): CompanyValues {
  return {
    name: company?.name ?? "",
    tagline: company?.tagline ?? "",
    description: company?.description ?? "",
    industry: company?.industry ?? "",
    company_size: company?.company_size ?? "",
    website: company?.website ?? "",
    location: company?.location ?? "",
    logo_url: company?.logo_url ?? "",
  };
}

function companyPayload(values: CompanyValues): CompanyCreate {
  return {
    name: values.name.trim(),
    tagline: values.tagline.trim() || undefined,
    description: values.description.trim() || undefined,
    industry: values.industry.trim() || undefined,
    company_size: values.company_size || undefined,
    website: values.website.trim() || undefined,
    location: values.location.trim() || undefined,
    logo_url: values.logo_url.trim() || undefined,
  };
}

function CompanyDialog({
  company,
  open,
  onOpenChange,
}: {
  company: Company | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CompanyValues>({
    resolver: zodResolver(companySchema),
    defaultValues: companyValues(company),
  });

  useEffect(() => {
    if (open) {
      reset(companyValues(company));
      setServerError(null);
    }
  }, [open, company, reset]);

  const mutation = useMutation({
    mutationFn: (values: CompanyValues) =>
      company
        ? companiesApi.update(company.id, companyPayload(values))
        : companiesApi.create(companyPayload(values)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: recruiterKeys.companies });
      void queryClient.invalidateQueries({ queryKey: recruiterKeys.analytics });
      onOpenChange(false);
    },
    onError: (error) => setServerError(normalizeError(error).message),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{company ? "Edit company" : "Add a company"}</DialogTitle>
          <DialogDescription>
            Students see this information on every job you publish. Changes apply immediately.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={handleSubmit((values) => {
            setServerError(null);
            mutation.mutate(values);
          })}
        >
          {serverError ? <Alert>{serverError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="company-name">Company name</Label>
              <Input id="company-name" {...register("name")} />
              {errors.name ? (
                <p className="text-xs text-destructive">{errors.name.message}</p>
              ) : null}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="company-tagline">Tagline</Label>
              <Input
                id="company-tagline"
                {...register("tagline")}
                placeholder="What you build, in one line"
              />
              {errors.tagline ? (
                <p className="text-xs text-destructive">{errors.tagline.message}</p>
              ) : null}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="company-description">About the company</Label>
              <Textarea id="company-description" rows={4} {...register("description")} />
              {errors.description ? (
                <p className="text-xs text-destructive">{errors.description.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-industry">Industry</Label>
              <Input id="company-industry" {...register("industry")} />
              {errors.industry ? (
                <p className="text-xs text-destructive">{errors.industry.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-size">Company size</Label>
              <Select id="company-size" {...register("company_size")}>
                <option value="">Not specified</option>
                {companySizeOptions().map((option) => (
                  <option key={option} value={option}>
                    {option} employees
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-location">Location</Label>
              <Input id="company-location" {...register("location")} />
              {errors.location ? (
                <p className="text-xs text-destructive">{errors.location.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="company-website">Website</Label>
              <Input id="company-website" {...register("website")} placeholder="https://" />
              {errors.website ? (
                <p className="text-xs text-destructive">{errors.website.message}</p>
              ) : null}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="company-logo">Logo URL</Label>
              <Input id="company-logo" {...register("logo_url")} placeholder="https://" />
              {errors.logo_url ? (
                <p className="text-xs text-destructive">{errors.logo_url.message}</p>
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {company ? "Save company" : "Create company"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RecruiterProfilePage() {
  const { user, reloadUser } = useAuth();
  const companies = useQuery({ queryKey: recruiterKeys.companies, queryFn: companiesApi.mine });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Company | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [accountSaved, setAccountSaved] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AccountValues>({
    resolver: zodResolver(accountSchema),
    defaultValues: { full_name: user?.full_name ?? "" },
  });

  useEffect(() => {
    reset({ full_name: user?.full_name ?? "" });
  }, [user?.full_name, reset]);

  const accountMutation = useMutation({
    mutationFn: (values: AccountValues) => authApi.updateAccount(values.full_name),
    onSuccess: async () => {
      await reloadUser();
      setAccountSaved(true);
      setAccountError(null);
      window.setTimeout(() => setAccountSaved(false), 2500);
    },
    onError: (error) => setAccountError(normalizeError(error).message),
  });

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(company: Company) {
    setEditing(company);
    setDialogOpen(true);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Recruiter profile"
        description="Your account and the companies candidates see on your job posts."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden /> Add company
          </Button>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Account</CardTitle>
          </CardHeader>
          <CardContent>
            <form
              className="space-y-4"
              onSubmit={handleSubmit((values) => {
                setAccountError(null);
                accountMutation.mutate(values);
              })}
            >
              {accountError ? <Alert>{accountError}</Alert> : null}
              {accountSaved ? <Alert variant="success">Account updated.</Alert> : null}
              <div className="space-y-2">
                <Label htmlFor="account-name">Full name</Label>
                <Input id="account-name" {...register("full_name")} />
                {errors.full_name ? (
                  <p className="text-xs text-destructive">{errors.full_name.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <Label htmlFor="account-email">Email</Label>
                <Input id="account-email" value={user?.email ?? ""} readOnly disabled />
                <p className="text-xs text-muted-foreground">
                  Email changes are handled by account support.
                </p>
              </div>
              <Button type="submit" disabled={accountMutation.isPending}>
                {accountMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                ) : null}
                Save account
              </Button>
            </form>
            <div className="mt-6 space-y-2 border-t border-border pt-4 text-xs text-muted-foreground">
              <p className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" aria-hidden /> Role: recruiter
              </p>
              <p>Member since {formatDate(user?.created_at)}</p>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-4">
          {companies.isError ? (
            <ErrorState
              title="Companies unavailable"
              message={normalizeError(companies.error).message}
              onRetry={() => void companies.refetch()}
            />
          ) : companies.isLoading ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 2 }).map((_, index) => (
                <Skeleton key={index} className="h-56" />
              ))}
            </div>
          ) : (companies.data ?? []).length === 0 ? (
            <EmptyState
              icon={Building2}
              title="Add your company"
              description="A company is required before you can publish jobs. Add the details candidates will see."
              action={<Button onClick={openCreate}>Add company</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {(companies.data ?? []).map((company) => (
                <Card key={company.id}>
                  <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
                    <div className="min-w-0">
                      <CardTitle className="truncate">{company.name}</CardTitle>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {company.tagline || "No tagline yet"}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Edit ${company.name}`}
                      onClick={() => openEdit(company)}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </Button>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {company.is_verified ? (
                        <Badge variant="success">
                          <CheckCircle2 className="mr-1 h-3 w-3" aria-hidden /> Verified
                        </Badge>
                      ) : (
                        <Badge variant="outline">Verification pending</Badge>
                      )}
                      <Badge variant="secondary">
                        {company.jobs_count ?? 0} job{company.jobs_count === 1 ? "" : "s"}
                      </Badge>
                    </div>
                    {company.description ? (
                      <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">
                        {company.description}
                      </p>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Add a description so candidates understand what you build.
                      </p>
                    )}
                    <div className="space-y-1.5 text-xs text-muted-foreground">
                      {company.location ? (
                        <p className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5" aria-hidden /> {company.location}
                        </p>
                      ) : null}
                      {company.website ? (
                        <a
                          href={company.website}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1.5 hover:text-foreground"
                        >
                          <Globe className="h-3.5 w-3.5" aria-hidden /> {company.website}
                        </a>
                      ) : null}
                    </div>
                  </CardContent>
                </Card>
              ))}
              <button
                type="button"
                onClick={openCreate}
                className="surface flex min-h-40 flex-col items-center justify-center gap-2 p-6 text-sm font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                <Plus className="h-5 w-5" aria-hidden />
                Add another company
              </button>
            </div>
          )}
        </div>
      </div>

      {dialogOpen ? <CompanyDialog company={editing} open onOpenChange={setDialogOpen} /> : null}
    </div>
  );
}
