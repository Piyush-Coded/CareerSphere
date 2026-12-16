import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Loader2, Save, Send } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { JobStatusBadge } from "@/components/data/StatusBadge";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { normalizeError } from "@/lib/api/errors";
import type { Job, JobCreate, JobUpdate } from "@/lib/api/types";
import { useAuth } from "@/features/auth/auth-context";
import { companiesApi, jobsApi, recruiterKeys } from "../api";
import { jobSchema, type JobValues } from "../schemas";
import { dateInputToExpiryIso, parseSkillsInput, skillsInput, toDateInput } from "../utils";

function jobValues(job?: Job | null): JobValues {
  return {
    company_id: job?.company_id ?? "",
    title: job?.title ?? "",
    description: job?.description ?? "",
    responsibilities: job?.responsibilities ?? "",
    requirements: job?.requirements ?? "",
    location: job?.location ?? "",
    is_remote: job?.is_remote ?? false,
    employment_type: job?.employment_type ?? "full_time",
    experience_level: job?.experience_level ?? "mid",
    salary_min: job?.salary_min ?? "",
    salary_max: job?.salary_max ?? "",
    currency: job?.currency ?? "USD",
    expires_at: toDateInput(job?.expires_at),
    skills: skillsInput(job),
  };
}

function buildPayload(values: JobValues, job?: Job | null): Omit<JobCreate, "company_id"> {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    responsibilities: values.responsibilities.trim() || undefined,
    requirements: values.requirements.trim() || undefined,
    location: values.location.trim() || undefined,
    is_remote: values.is_remote,
    employment_type: values.employment_type,
    experience_level: values.experience_level,
    salary_min: values.salary_min === "" ? undefined : Number(values.salary_min),
    salary_max: values.salary_max === "" ? undefined : Number(values.salary_max),
    currency: values.currency.trim().toUpperCase(),
    expires_at: dateInputToExpiryIso(values.expires_at),
    skills: parseSkillsInput(values.skills, job?.job_skills ?? []),
  };
}

function JobForm({ job }: { job?: Job }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createdId = useRef<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const companies = useQuery({ queryKey: recruiterKeys.companies, queryFn: companiesApi.mine });

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm<JobValues>({
    resolver: zodResolver(jobSchema),
    defaultValues: jobValues(job),
  });

  useEffect(() => {
    if (job) reset(jobValues(job));
  }, [job, reset]);

  const saveMutation = useMutation({
    mutationFn: async ({ values, publish }: { values: JobValues; publish: boolean }) => {
      const payload = buildPayload(values, job);
      const targetId = job?.id ?? createdId.current;
      const saved = targetId
        ? await jobsApi.update(targetId, payload satisfies JobUpdate)
        : await jobsApi.create({ ...payload, company_id: values.company_id });
      createdId.current = saved.id;
      if (publish && saved.status !== "published") {
        return jobsApi.setStatus(saved.id, "published");
      }
      return saved;
    },
    onSuccess: (saved) => {
      void queryClient.invalidateQueries({ queryKey: ["recruiter", "jobs"] });
      void queryClient.invalidateQueries({ queryKey: recruiterKeys.analytics });
      setServerError(null);
      if (job) {
        setNotice("Changes saved.");
        reset(jobValues(saved));
        window.setTimeout(() => setNotice(null), 2500);
      } else {
        createdId.current = null;
        navigate("/recruiter/jobs", { replace: true });
      }
    },
    onError: (error) => {
      setNotice(null);
      setServerError(normalizeError(error).message);
    },
  });

  function submit(values: JobValues, publish: boolean) {
    setServerError(null);
    const skills = parseSkillsInput(values.skills, job?.job_skills ?? []);
    const willBePublished = publish || job?.status === "published";
    if (willBePublished && skills.length === 0) {
      setError("skills", {
        type: "manual",
        message: "Add at least one skill before publishing a job.",
      });
      return;
    }
    saveMutation.mutate({ values, publish });
  }

  const companyList = companies.data ?? [];
  const noCompanies = !companies.isLoading && companyList.length === 0;
  const pending = saveMutation.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title={job ? "Edit job" : "Create a job"}
        description={
          job
            ? "Update the role, then publish it when it is ready for candidates."
            : "Start with a draft. Publishing makes the role visible to students."
        }
        actions={
          <Button asChild variant="outline">
            <Link to="/recruiter/jobs">
              <ArrowLeft className="h-4 w-4" aria-hidden /> All jobs
            </Link>
          </Button>
        }
      />

      {job ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <JobStatusBadge status={job.status} />
          <span>
            {job.application_count ?? 0} application
            {(job.application_count ?? 0) === 1 ? "" : "s"} · {job.view_count} view
            {job.view_count === 1 ? "" : "s"}
          </span>
          <Link
            to={`/recruiter/applicants?job_id=${job.id}`}
            className="font-medium text-primary hover:underline"
          >
            Review applicants
          </Link>
        </div>
      ) : null}

      {serverError ? <Alert>{serverError}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      {noCompanies ? (
        <Alert variant="info">
          <p>
            Add a company before creating a job.{" "}
            <Link to="/recruiter/profile" className="font-semibold underline">
              Go to your recruiter profile
            </Link>
            .
          </p>
        </Alert>
      ) : null}

      <form className="space-y-6" onSubmit={handleSubmit((values) => submit(values, false))}>
        <Card>
          <CardHeader>
            <CardTitle>Role basics</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="job-company">Company</Label>
              <Select
                id="job-company"
                {...register("company_id")}
                disabled={Boolean(job) || companies.isLoading}
              >
                <option value="">
                  {companies.isLoading ? "Loading companies…" : "Choose a company"}
                </option>
                {companyList.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </Select>
              {errors.company_id ? (
                <p className="text-xs text-destructive">{errors.company_id.message}</p>
              ) : null}
              {job ? (
                <p className="text-xs text-muted-foreground">
                  Company cannot change after a job is created.
                </p>
              ) : null}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="job-title">Job title</Label>
              <Input id="job-title" {...register("title")} placeholder="Senior Frontend Engineer" />
              {errors.title ? (
                <p className="text-xs text-destructive">{errors.title.message}</p>
              ) : null}
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="job-description">Description</Label>
              <Textarea
                id="job-description"
                rows={6}
                {...register("description")}
                placeholder="What the team builds, why the role matters, and what success looks like."
              />
              {errors.description ? (
                <p className="text-xs text-destructive">{errors.description.message}</p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="job-responsibilities">Responsibilities</Label>
              <Textarea id="job-responsibilities" rows={4} {...register("responsibilities")} />
              {errors.responsibilities ? (
                <p className="text-xs text-destructive">{errors.responsibilities.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-requirements">Requirements</Label>
              <Textarea id="job-requirements" rows={4} {...register("requirements")} />
              {errors.requirements ? (
                <p className="text-xs text-destructive">{errors.requirements.message}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Logistics and compensation</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="job-location">Location</Label>
              <Input id="job-location" {...register("location")} placeholder="Berlin, Germany" />
              {errors.location ? (
                <p className="text-xs text-destructive">{errors.location.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-expires">Applications close</Label>
              <Input id="job-expires" type="date" {...register("expires_at")} />
              {errors.expires_at ? (
                <p className="text-xs text-destructive">{errors.expires_at.message}</p>
              ) : null}
            </div>

            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-input"
                {...register("is_remote")}
              />
              This role can be done remotely
            </label>

            <div className="space-y-2">
              <Label htmlFor="job-employment">Employment type</Label>
              <Select id="job-employment" {...register("employment_type")}>
                <option value="full_time">Full time</option>
                <option value="part_time">Part time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
                <option value="temporary">Temporary</option>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-experience">Experience level</Label>
              <Select id="job-experience" {...register("experience_level")}>
                <option value="intern">Intern</option>
                <option value="entry">Entry</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
                <option value="lead">Lead</option>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="job-salary-min">Salary minimum</Label>
              <Input
                id="job-salary-min"
                type="number"
                min={0}
                step={1000}
                {...register("salary_min")}
              />
              {errors.salary_min ? (
                <p className="text-xs text-destructive">{errors.salary_min.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-salary-max">Salary maximum</Label>
              <Input
                id="job-salary-max"
                type="number"
                min={0}
                step={1000}
                {...register("salary_max")}
              />
              {errors.salary_max ? (
                <p className="text-xs text-destructive">{errors.salary_max.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-currency">Currency</Label>
              <Input id="job-currency" maxLength={3} {...register("currency")} placeholder="USD" />
              {errors.currency ? (
                <p className="text-xs text-destructive">{errors.currency.message}</p>
              ) : null}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Skills</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Label htmlFor="job-skills">Required skills</Label>
            <Input
              id="job-skills"
              {...register("skills")}
              placeholder="React, TypeScript, Accessibility"
            />
            <p className="text-xs text-muted-foreground">
              Separate skills with commas. At least one skill is required before publishing.
            </p>
            {errors.skills ? (
              <p className="text-xs text-destructive">{errors.skills.message}</p>
            ) : null}
          </CardContent>
        </Card>

        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button
            type="button"
            variant="outline"
            disabled={pending || noCompanies}
            onClick={handleSubmit((values) => submit(values, true))}
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Send className="h-4 w-4" aria-hidden />
            )}
            {job?.status === "published" ? "Save and republish" : "Save and publish"}
          </Button>
          <Button type="submit" disabled={pending || noCompanies}>
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            ) : (
              <Save className="h-4 w-4" aria-hidden />
            )}
            {job ? "Save changes" : "Save draft"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function RecruiterJobFormPage() {
  const { jobId } = useParams();
  const { user } = useAuth();
  const jobQuery = useQuery({
    queryKey: recruiterKeys.job(jobId ?? ""),
    queryFn: () => jobsApi.get(jobId as string),
    enabled: Boolean(jobId),
  });

  if (!jobId) return <JobForm />;

  if (jobQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-72" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (jobQuery.isError || !jobQuery.data) {
    return (
      <ErrorState
        title="Job unavailable"
        message={
          jobQuery.error ? normalizeError(jobQuery.error).message : "This job could not be loaded."
        }
        onRetry={() => void jobQuery.refetch()}
      />
    );
  }

  if (user && jobQuery.data.recruiter_id !== user.id) {
    return (
      <ErrorState
        title="Not your job"
        message="You can only edit jobs that belong to your recruiter account."
      />
    );
  }

  return <JobForm job={jobQuery.data} />;
}
