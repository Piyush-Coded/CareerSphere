import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Search, SlidersHorizontal, Sparkles, X } from "lucide-react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/data/PageHeader";
import { Pagination } from "@/components/data/Pagination";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { normalizeError } from "@/lib/api/errors";
import type { EmploymentType, ExperienceLevel, Job, JobFilters } from "@/lib/api/types";
import { jobsApi, recommendationsApi, studentKeys } from "../api";
import { JobCard } from "../components/JobCard";

type Sort = "newest" | "salary";

const PAGE_SIZE = 10;

export function JobsPage() {
  const queryClient = useQueryClient();
  const [qInput, setQInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [remoteInput, setRemoteInput] = useState(false);
  const [employmentInput, setEmploymentInput] = useState<EmploymentType | "">("");
  const [experienceInput, setExperienceInput] = useState<ExperienceLevel | "">("");
  const [sortInput, setSortInput] = useState<Sort>("newest");

  const [applied, setApplied] = useState({
    q: "",
    location: "",
    remote: false,
    employment_type: "" as EmploymentType | "",
    experience_level: "" as ExperienceLevel | "",
    sort: "newest" as Sort,
  });
  const [savedOnly, setSavedOnly] = useState(false);
  const [page, setPage] = useState(1);

  const filters = useMemo<JobFilters>(() => {
    const next: JobFilters = { page, size: PAGE_SIZE, sort: applied.sort };
    if (applied.q.trim()) next.q = applied.q.trim();
    if (applied.location.trim()) next.location = applied.location.trim();
    if (applied.remote) next.remote = true;
    if (applied.employment_type) next.employment_type = applied.employment_type;
    if (applied.experience_level) next.experience_level = applied.experience_level;
    return next;
  }, [applied, page]);

  const jobsQuery = useQuery({
    queryKey: savedOnly ? studentKeys.savedJobs(page, PAGE_SIZE) : studentKeys.jobs(filters),
    queryFn: () => (savedOnly ? jobsApi.saved(page, PAGE_SIZE) : jobsApi.list(filters)),
  });

  const recommendedQuery = useQuery({
    queryKey: studentKeys.recommendations(3, false),
    queryFn: () => recommendationsApi.jobs(3, false),
  });

  const saveMutation = useMutation({
    mutationFn: ({ job }: { job: Job }) =>
      job.is_saved ? jobsApi.unsave(job.id) : jobsApi.save(job.id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["student", "jobs"] });
      void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
      void queryClient.invalidateQueries({ queryKey: studentKeys.recommendations(3, false) });
    },
  });

  function applyFilters(event: React.FormEvent) {
    event.preventDefault();
    setApplied({
      q: qInput,
      location: locationInput,
      remote: remoteInput,
      employment_type: employmentInput,
      experience_level: experienceInput,
      sort: sortInput,
    });
    setPage(1);
    setSavedOnly(false);
  }

  function clearFilters() {
    setQInput("");
    setLocationInput("");
    setRemoteInput(false);
    setEmploymentInput("");
    setExperienceInput("");
    setSortInput("newest");
    setApplied({
      q: "",
      location: "",
      remote: false,
      employment_type: "",
      experience_level: "",
      sort: "newest",
    });
    setPage(1);
  }

  const activeFilterCount =
    (applied.q ? 1 : 0) +
    (applied.location ? 1 : 0) +
    (applied.remote ? 1 : 0) +
    (applied.employment_type ? 1 : 0) +
    (applied.experience_level ? 1 : 0);

  const jobs = jobsQuery.data?.items ?? [];
  const recommended = recommendedQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Find jobs"
        description="Search published roles, filter by what matters and apply with a resume you control."
        actions={
          <Button
            variant={savedOnly ? "default" : "outline"}
            onClick={() => {
              setSavedOnly((value) => !value);
              setPage(1);
            }}
          >
            <Bookmark className="h-4 w-4" aria-hidden />
            {savedOnly ? "Showing saved" : "Saved jobs"}
          </Button>
        }
      />

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-primary" aria-hidden /> Filters
          </CardTitle>
          {activeFilterCount || savedOnly ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearFilters();
                setSavedOnly(false);
              }}
            >
              <X className="h-4 w-4" aria-hidden /> Clear
            </Button>
          ) : null}
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 lg:grid-cols-12" onSubmit={applyFilters}>
            <div className="space-y-2 lg:col-span-4">
              <Label htmlFor="job-q">Keywords</Label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />
                <Input
                  id="job-q"
                  className="pl-9"
                  placeholder="Job title, company or skill"
                  value={qInput}
                  onChange={(event) => setQInput(event.target.value)}
                />
              </div>
            </div>
            <div className="space-y-2 lg:col-span-3">
              <Label htmlFor="job-location">Location</Label>
              <Input
                id="job-location"
                placeholder="City or region"
                value={locationInput}
                onChange={(event) => setLocationInput(event.target.value)}
              />
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label htmlFor="job-employment">Employment</Label>
              <Select
                id="job-employment"
                value={employmentInput}
                onChange={(event) => setEmploymentInput(event.target.value as EmploymentType | "")}
              >
                <option value="">Any</option>
                <option value="full_time">Full time</option>
                <option value="part_time">Part time</option>
                <option value="contract">Contract</option>
                <option value="internship">Internship</option>
                <option value="temporary">Temporary</option>
              </Select>
            </div>
            <div className="space-y-2 lg:col-span-2">
              <Label htmlFor="job-experience">Level</Label>
              <Select
                id="job-experience"
                value={experienceInput}
                onChange={(event) => setExperienceInput(event.target.value as ExperienceLevel | "")}
              >
                <option value="">Any</option>
                <option value="intern">Intern</option>
                <option value="entry">Entry</option>
                <option value="mid">Mid</option>
                <option value="senior">Senior</option>
                <option value="lead">Lead</option>
              </Select>
            </div>
            <div className="space-y-2 lg:col-span-1">
              <Label htmlFor="job-sort">Sort</Label>
              <Select
                id="job-sort"
                value={sortInput}
                onChange={(event) => setSortInput(event.target.value as Sort)}
              >
                <option value="newest">Newest</option>
                <option value="salary">Salary</option>
              </Select>
            </div>
            <div className="flex flex-col gap-3 lg:col-span-12 lg:flex-row lg:items-center">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input"
                  checked={remoteInput}
                  onChange={(event) => setRemoteInput(event.target.checked)}
                />
                Remote only
              </label>
              <div className="flex gap-2 lg:ml-auto">
                <Button type="submit">
                  <Search className="h-4 w-4" aria-hidden /> Apply filters
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              {jobsQuery.data
                ? `${jobsQuery.data.total} ${savedOnly ? "saved " : ""}role${jobsQuery.data.total === 1 ? "" : "s"}`
                : "Loading roles…"}
            </p>
          </div>

          {jobsQuery.isLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-52" />
              ))}
            </div>
          ) : jobsQuery.isError ? (
            <ErrorState
              title="Jobs unavailable"
              message={normalizeError(jobsQuery.error).message}
              onRetry={() => void jobsQuery.refetch()}
            />
          ) : jobs.length === 0 ? (
            <EmptyState
              icon={savedOnly ? Bookmark : Search}
              title={savedOnly ? "No saved jobs yet" : "No roles match those filters"}
              description={
                savedOnly
                  ? "Save interesting roles while browsing and they will appear here."
                  : "Try fewer filters, a broader location or different keywords."
              }
              action={
                <Button variant="outline" onClick={clearFilters}>
                  Reset filters
                </Button>
              }
            />
          ) : (
            <>
              <div className="space-y-4">
                {jobs.map((job) => (
                  <JobCard
                    key={job.id}
                    job={job}
                    onToggleSave={(item) => saveMutation.mutate({ job: item })}
                    savePending={
                      saveMutation.isPending && saveMutation.variables?.job.id === job.id
                    }
                  />
                ))}
              </div>
              <Pagination
                page={jobsQuery.data?.page ?? page}
                pages={jobsQuery.data?.pages ?? 1}
                total={jobsQuery.data?.total ?? 0}
                onPageChange={setPage}
                label="jobs"
              />
            </>
          )}
        </div>

        <aside className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden /> Recommended for you
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Scored from your real profile skills and experience.
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              {recommendedQuery.isLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-16" />
                  <Skeleton className="h-16" />
                </div>
              ) : recommended.length ? (
                recommended.map((item) => (
                  <Link
                    key={item.job.id}
                    to={`/student/jobs/${item.job.id}`}
                    className="block rounded-md border border-border p-3 transition-colors hover:bg-accent"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{item.job.title}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {item.job.company.name}
                        </p>
                      </div>
                      <Badge variant="success">{Math.round(item.score)}</Badge>
                    </div>
                    {item.matched_skills.length ? (
                      <p className="mt-2 line-clamp-1 text-xs text-muted-foreground">
                        Matches: {item.matched_skills.slice(0, 3).join(", ")}
                      </p>
                    ) : null}
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  Add skills and experience to your profile to unlock personalised matches.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Application tips</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="list-disc space-y-2 pl-4 text-sm text-muted-foreground">
                <li>Keep a primary resume that matches the roles you target.</li>
                <li>Tailor the cover letter to the company, not just the title.</li>
                <li>Track status updates from the applications page.</li>
              </ul>
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
