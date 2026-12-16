import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BriefcaseBusiness,
  GraduationCap,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/data/PageHeader";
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
import { Progress } from "@/components/ui/progress";
import { Select } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { normalizeError } from "@/lib/api/errors";
import type {
  Education,
  EducationCreate,
  Experience,
  ExperienceCreate,
  StudentProfile,
  StudentProfileUpdate,
  StudentSkill,
} from "@/lib/api/types";
import { formatDate } from "@/lib/utils";
import { profileApi, studentKeys } from "../api";
import { ConfirmDialog } from "@/components/feedback/ConfirmDialog";
import {
  educationSchema,
  experienceSchema,
  profileSchema,
  skillEditSchema,
  skillSchema,
  type EducationValues,
  type ExperienceValues,
  type ProfileValues,
  type SkillEditValues,
  type SkillValues,
} from "../schemas";

function text(value?: string | null): string {
  return value ?? "";
}

function blankToNull(value?: string | null): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function educationPayload(values: EducationValues): EducationCreate {
  return {
    institution: values.institution.trim(),
    degree: values.degree.trim(),
    field_of_study: blankToNull(values.field_of_study),
    start_year: values.start_year ?? null,
    end_year: values.end_year ?? null,
    grade: blankToNull(values.grade),
    description: blankToNull(values.description),
  };
}

function experiencePayload(values: ExperienceValues): ExperienceCreate {
  return {
    company: values.company.trim(),
    title: values.title.trim(),
    start_date: values.start_date,
    end_date: values.is_current ? null : blankToNull(values.end_date),
    is_current: values.is_current,
    description: blankToNull(values.description),
  };
}

function useInvalidateProfile() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: studentKeys.profile });
    void queryClient.invalidateQueries({ queryKey: studentKeys.analytics });
  };
}

function EducationDialog({
  education,
  open,
  onOpenChange,
}: {
  education: Education | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const invalidate = useInvalidateProfile();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EducationValues>({
    resolver: zodResolver(educationSchema),
    defaultValues: {
      institution: "",
      degree: "",
      field_of_study: "",
      start_year: undefined,
      end_year: undefined,
      grade: "",
      description: "",
    },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      institution: text(education?.institution),
      degree: text(education?.degree),
      field_of_study: text(education?.field_of_study),
      start_year: education?.start_year ?? undefined,
      end_year: education?.end_year ?? undefined,
      grade: text(education?.grade),
      description: text(education?.description),
    });
  }, [open, education, reset]);

  const mutation = useMutation({
    mutationFn: (values: EducationValues) => {
      const payload = educationPayload(values);
      return education
        ? profileApi.updateEducation(education.id, payload)
        : profileApi.addEducation(payload);
    },
    onSuccess: () => {
      invalidate();
      onOpenChange(false);
    },
  });

  async function onSubmit(values: EducationValues) {
    setServerError(null);
    try {
      await mutation.mutateAsync(values);
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    return Array.from({ length: 45 }, (_, index) => current + 5 - index);
  }, []);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{education ? "Edit education" : "Add education"}</DialogTitle>
          <DialogDescription>
            Degrees, bootcamps and formal programmes that support your applications.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError ? <Alert>{serverError}</Alert> : null}
          <div className="space-y-2">
            <Label htmlFor="institution">Institution</Label>
            <Input
              id="institution"
              {...register("institution")}
              aria-invalid={Boolean(errors.institution)}
            />
            {errors.institution ? (
              <p className="text-xs text-destructive">{errors.institution.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="degree">Degree</Label>
            <Input
              id="degree"
              placeholder="BSc Computer Science"
              {...register("degree")}
              aria-invalid={Boolean(errors.degree)}
            />
            {errors.degree ? (
              <p className="text-xs text-destructive">{errors.degree.message}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="field_of_study">Field of study (optional)</Label>
            <Input id="field_of_study" {...register("field_of_study")} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="start_year">Start year</Label>
              <Select
                id="start_year"
                defaultValue=""
                {...register("start_year", {
                  setValueAs: (value) => (value === "" ? undefined : Number(value)),
                })}
              >
                <option value="">Not set</option>
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_year">End year</Label>
              <Select
                id="end_year"
                defaultValue=""
                {...register("end_year", {
                  setValueAs: (value) => (value === "" ? undefined : Number(value)),
                })}
                aria-invalid={Boolean(errors.end_year)}
              >
                <option value="">Not set</option>
                {yearOptions.map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </Select>
              {errors.end_year ? (
                <p className="text-xs text-destructive">{errors.end_year.message}</p>
              ) : null}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="grade">Grade (optional)</Label>
            <Input id="grade" placeholder="First class, 3.8 GPA" {...register("grade")} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="education_description">Description (optional)</Label>
            <Textarea id="education_description" rows={3} {...register("description")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {education ? "Save changes" : "Add education"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ExperienceDialog({
  experience,
  open,
  onOpenChange,
}: {
  experience: Experience | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const invalidate = useInvalidateProfile();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    formState: { errors },
  } = useForm<ExperienceValues>({
    resolver: zodResolver(experienceSchema),
    defaultValues: {
      company: "",
      title: "",
      start_date: "",
      end_date: "",
      is_current: false,
      description: "",
    },
  });

  const isCurrent = watch("is_current");

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({
      company: text(experience?.company),
      title: text(experience?.title),
      start_date: experience?.start_date?.slice(0, 10) ?? "",
      end_date: experience?.end_date?.slice(0, 10) ?? "",
      is_current: experience?.is_current ?? false,
      description: text(experience?.description),
    });
  }, [open, experience, reset]);

  const mutation = useMutation({
    mutationFn: (values: ExperienceValues) => {
      const payload = experiencePayload(values);
      return experience
        ? profileApi.updateExperience(experience.id, payload)
        : profileApi.addExperience(payload);
    },
    onSuccess: () => {
      invalidate();
      onOpenChange(false);
    },
  });

  async function onSubmit(values: ExperienceValues) {
    setServerError(null);
    try {
      await mutation.mutateAsync(values);
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{experience ? "Edit experience" : "Add experience"}</DialogTitle>
          <DialogDescription>
            Internships, part-time roles and projects with measurable outcomes.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError ? <Alert>{serverError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="company">Company</Label>
              <Input id="company" {...register("company")} aria-invalid={Boolean(errors.company)} />
              {errors.company ? (
                <p className="text-xs text-destructive">{errors.company.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="experience_title">Title</Label>
              <Input
                id="experience_title"
                {...register("title")}
                aria-invalid={Boolean(errors.title)}
              />
              {errors.title ? (
                <p className="text-xs text-destructive">{errors.title.message}</p>
              ) : null}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="start_date">Start date</Label>
              <Input
                id="start_date"
                type="date"
                {...register("start_date")}
                aria-invalid={Boolean(errors.start_date)}
              />
              {errors.start_date ? (
                <p className="text-xs text-destructive">{errors.start_date.message}</p>
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="end_date">End date</Label>
              <Input
                id="end_date"
                type="date"
                disabled={isCurrent}
                {...register("end_date")}
                aria-invalid={Boolean(errors.end_date)}
              />
              {errors.end_date ? (
                <p className="text-xs text-destructive">{errors.end_date.message}</p>
              ) : null}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-input"
              {...register("is_current")}
            />
            I currently work here
          </label>
          <div className="space-y-2">
            <Label htmlFor="experience_description">Description (optional)</Label>
            <Textarea id="experience_description" rows={4} {...register("description")} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              {experience ? "Save changes" : "Add experience"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AddSkillDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const invalidate = useInvalidateProfile();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SkillValues>({
    resolver: zodResolver(skillSchema),
    defaultValues: { skill_name: "", proficiency: 3, years_experience: 0 },
  });

  useEffect(() => {
    if (!open) return;
    setServerError(null);
    reset({ skill_name: "", proficiency: 3, years_experience: 0 });
  }, [open, reset]);

  const mutation = useMutation({
    mutationFn: profileApi.addSkill,
    onSuccess: () => {
      invalidate();
      onOpenChange(false);
    },
  });

  async function onSubmit(values: SkillValues) {
    setServerError(null);
    try {
      await mutation.mutateAsync({
        skill_name: values.skill_name.trim(),
        proficiency: values.proficiency,
        years_experience: values.years_experience,
      });
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add a skill</DialogTitle>
          <DialogDescription>
            Add the tools and technologies you want recruiters and recommendations to see.
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError ? <Alert>{serverError}</Alert> : null}
          <div className="space-y-2">
            <Label htmlFor="skill_name">Skill</Label>
            <Input
              id="skill_name"
              placeholder="TypeScript, SQL, Figma…"
              {...register("skill_name")}
              aria-invalid={Boolean(errors.skill_name)}
            />
            {errors.skill_name ? (
              <p className="text-xs text-destructive">{errors.skill_name.message}</p>
            ) : null}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="proficiency">Proficiency (1–5)</Label>
              <Select
                id="proficiency"
                {...register("proficiency", { valueAsNumber: true })}
                aria-invalid={Boolean(errors.proficiency)}
              >
                {[1, 2, 3, 4, 5].map((level) => (
                  <option key={level} value={level}>
                    {level} —{" "}
                    {["Beginner", "Learning", "Comfortable", "Strong", "Expert"][level - 1]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="years_experience">Years of experience</Label>
              <Input
                id="years_experience"
                type="number"
                min={0}
                max={60}
                step={0.5}
                {...register("years_experience", { valueAsNumber: true })}
                aria-invalid={Boolean(errors.years_experience)}
              />
              {errors.years_experience ? (
                <p className="text-xs text-destructive">{errors.years_experience.message}</p>
              ) : null}
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Add skill
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function EditSkillDialog({
  skill,
  open,
  onOpenChange,
}: {
  skill: StudentSkill | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const invalidate = useInvalidateProfile();
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<SkillEditValues>({
    resolver: zodResolver(skillEditSchema),
    defaultValues: { proficiency: 3, years_experience: 0 },
  });

  useEffect(() => {
    if (!open || !skill) return;
    setServerError(null);
    reset({ proficiency: skill.proficiency, years_experience: skill.years_experience });
  }, [open, skill, reset]);

  const mutation = useMutation({
    mutationFn: (values: SkillEditValues) => {
      if (!skill) throw new Error("No skill selected");
      return profileApi.updateSkill(skill.skill.id, values);
    },
    onSuccess: () => {
      invalidate();
      onOpenChange(false);
    },
  });

  async function onSubmit(values: SkillEditValues) {
    setServerError(null);
    try {
      await mutation.mutateAsync(values);
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {skill?.skill.name ?? "skill"}</DialogTitle>
          <DialogDescription>Update your proficiency and experience.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          {serverError ? <Alert>{serverError}</Alert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit_proficiency">Proficiency (1–5)</Label>
              <Select
                id="edit_proficiency"
                {...register("proficiency", { valueAsNumber: true })}
                aria-invalid={Boolean(errors.proficiency)}
              >
                {[1, 2, 3, 4, 5].map((level) => (
                  <option key={level} value={level}>
                    {level} —{" "}
                    {["Beginner", "Learning", "Comfortable", "Strong", "Expert"][level - 1]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit_years">Years of experience</Label>
              <Input
                id="edit_years"
                type="number"
                min={0}
                max={60}
                step={0.5}
                {...register("years_experience", { valueAsNumber: true })}
                aria-invalid={Boolean(errors.years_experience)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ProfileForm({ profile }: { profile: StudentProfile }) {
  const invalidate = useInvalidateProfile();
  const [serverError, setServerError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      headline: "",
      bio: "",
      location: "",
      phone: "",
      linkedin_url: "",
      github_url: "",
      portfolio_url: "",
      current_title: "",
      years_experience: 0,
      education_level: "",
    },
  });

  useEffect(() => {
    reset({
      headline: text(profile.headline),
      bio: text(profile.bio),
      location: text(profile.location),
      phone: text(profile.phone),
      linkedin_url: text(profile.linkedin_url),
      github_url: text(profile.github_url),
      portfolio_url: text(profile.portfolio_url),
      current_title: text(profile.current_title),
      years_experience: profile.years_experience ?? 0,
      education_level: text(profile.education_level),
    });
  }, [profile, reset]);

  const mutation = useMutation({
    mutationFn: (values: ProfileValues) => {
      const payload: StudentProfileUpdate = {
        headline: blankToNull(values.headline),
        bio: blankToNull(values.bio),
        location: blankToNull(values.location),
        phone: blankToNull(values.phone),
        linkedin_url: blankToNull(values.linkedin_url),
        github_url: blankToNull(values.github_url),
        portfolio_url: blankToNull(values.portfolio_url),
        current_title: blankToNull(values.current_title),
        years_experience: values.years_experience,
        education_level: blankToNull(values.education_level),
      };
      return profileApi.update(payload);
    },
    onSuccess: () => {
      invalidate();
      setSaved(true);
      window.setTimeout(() => setSaved(false), 4000);
    },
  });

  async function onSubmit(values: ProfileValues) {
    setServerError(null);
    setSaved(false);
    try {
      await mutation.mutateAsync(values);
    } catch (error) {
      setServerError(normalizeError(error).message);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit(onSubmit)} noValidate>
      {serverError ? <Alert>{serverError}</Alert> : null}
      {saved ? <Alert variant="success">Profile saved.</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="current_title">Current title</Label>
          <Input
            id="current_title"
            placeholder="Frontend Developer"
            {...register("current_title")}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="headline">Headline</Label>
          <Input
            id="headline"
            placeholder="CS student building accessible web apps"
            {...register("headline")}
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="bio">Bio</Label>
        <Textarea
          id="bio"
          rows={4}
          placeholder="A short summary of your focus, strengths and goals."
          {...register("bio")}
        />
        {errors.bio ? <p className="text-xs text-destructive">{errors.bio.message}</p> : null}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="location">Location</Label>
          <Input id="location" placeholder="London, UK" {...register("location")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="phone">Phone</Label>
          <Input id="phone" placeholder="+44…" {...register("phone")} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="years_experience">Years of experience</Label>
          <Input
            id="years_experience"
            type="number"
            min={0}
            max={60}
            step={0.5}
            {...register("years_experience", { valueAsNumber: true })}
            aria-invalid={Boolean(errors.years_experience)}
          />
          {errors.years_experience ? (
            <p className="text-xs text-destructive">{errors.years_experience.message}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="education_level">Education level</Label>
          <Input
            id="education_level"
            placeholder="BSc, MSc, Bootcamp"
            {...register("education_level")}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="linkedin_url">LinkedIn</Label>
          <Input
            id="linkedin_url"
            placeholder="https://linkedin.com/in/you"
            {...register("linkedin_url")}
            aria-invalid={Boolean(errors.linkedin_url)}
          />
          {errors.linkedin_url ? (
            <p className="text-xs text-destructive">{errors.linkedin_url.message}</p>
          ) : null}
        </div>
        <div className="space-y-2">
          <Label htmlFor="github_url">GitHub</Label>
          <Input
            id="github_url"
            placeholder="https://github.com/you"
            {...register("github_url")}
            aria-invalid={Boolean(errors.github_url)}
          />
          {errors.github_url ? (
            <p className="text-xs text-destructive">{errors.github_url.message}</p>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="portfolio_url">Portfolio</Label>
        <Input
          id="portfolio_url"
          placeholder="https://your-portfolio.dev"
          {...register("portfolio_url")}
          aria-invalid={Boolean(errors.portfolio_url)}
        />
        {errors.portfolio_url ? (
          <p className="text-xs text-destructive">{errors.portfolio_url.message}</p>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" loading={mutation.isPending} disabled={!isDirty}>
          Save profile
        </Button>
        {!isDirty ? (
          <span className="text-xs text-muted-foreground">No unsaved changes</span>
        ) : null}
      </div>
    </form>
  );
}

export function ProfilePage() {
  const profileQuery = useQuery({ queryKey: studentKeys.profile, queryFn: profileApi.get });

  const [educationDialog, setEducationDialog] = useState<{ open: boolean; item: Education | null }>(
    {
      open: false,
      item: null,
    },
  );
  const [experienceDialog, setExperienceDialog] = useState<{
    open: boolean;
    item: Experience | null;
  }>({
    open: false,
    item: null,
  });
  const [addSkillOpen, setAddSkillOpen] = useState(false);
  const [editSkill, setEditSkill] = useState<{ open: boolean; item: StudentSkill | null }>({
    open: false,
    item: null,
  });

  const invalidate = useInvalidateProfile();

  const deleteEducation = useMutation({
    mutationFn: profileApi.deleteEducation,
    onSuccess: invalidate,
  });
  const deleteExperience = useMutation({
    mutationFn: profileApi.deleteExperience,
    onSuccess: invalidate,
  });
  const deleteSkill = useMutation({
    mutationFn: profileApi.deleteSkill,
    onSuccess: invalidate,
  });

  if (profileQuery.isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <Skeleton className="h-[520px]" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (profileQuery.isError || !profileQuery.data) {
    return (
      <ErrorState
        title="Profile unavailable"
        message={normalizeError(profileQuery.error).message}
        onRetry={() => void profileQuery.refetch()}
      />
    );
  }

  const profile = profileQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Your profile"
        description="Keep your real profile current — it powers recommendations and recruiter context."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <div>
              <CardTitle>Profile details</CardTitle>
              <p className="mt-1 text-sm text-muted-foreground">{profile.email}</p>
            </div>
            <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              <UserRound className="h-5 w-5" aria-hidden />
            </span>
          </CardHeader>
          <CardContent>
            <ProfileForm profile={profile} />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Completeness</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-end justify-between">
                <span className="text-3xl font-bold">{profile.profile_completeness}%</span>
                <Badge variant={profile.profile_completeness === 100 ? "success" : "warning"}>
                  {profile.profile_completeness === 100 ? "Complete" : "In progress"}
                </Badge>
              </div>
              <Progress value={profile.profile_completeness} label="Profile completeness" />
              <p className="text-sm text-muted-foreground">
                Education, experience and skills all raise completeness. Everything here is loaded
                from your account.
              </p>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md border border-border p-2">
                  <p className="text-lg font-semibold">{profile.education.length}</p>
                  <p className="text-xs text-muted-foreground">Education</p>
                </div>
                <div className="rounded-md border border-border p-2">
                  <p className="text-lg font-semibold">{profile.experience.length}</p>
                  <p className="text-xs text-muted-foreground">Experience</p>
                </div>
                <div className="rounded-md border border-border p-2">
                  <p className="text-lg font-semibold">{profile.skills.length}</p>
                  <p className="text-xs text-muted-foreground">Skills</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Member since</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">{formatDate(profile.created_at)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Last updated {formatDate(profile.updated_at)}
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-primary" aria-hidden />
            <CardTitle>Education</CardTitle>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEducationDialog({ open: true, item: null })}
          >
            <Plus className="h-4 w-4" aria-hidden /> Add
          </Button>
        </CardHeader>
        <CardContent>
          {profile.education.length ? (
            <ul className="divide-y divide-border">
              {profile.education.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{item.degree}</p>
                    <p className="text-sm text-muted-foreground">{item.institution}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {[
                        item.field_of_study,
                        item.start_year && `${item.start_year}–${item.end_year ?? "present"}`,
                        item.grade,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "No additional details"}
                    </p>
                    {item.description ? (
                      <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${item.degree}`}
                      onClick={() => setEducationDialog({ open: true, item })}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </Button>
                    <ConfirmDialog
                      trigger={
                        <Button variant="ghost" size="icon" aria-label={`Delete ${item.degree}`}>
                          <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
                        </Button>
                      }
                      title="Delete this education entry?"
                      description="This cannot be undone. Your profile completeness may decrease."
                      confirmLabel="Delete"
                      dangerous
                      onConfirm={() => deleteEducation.mutateAsync(item.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">
              No education added yet. Add a degree, bootcamp or programme to strengthen your
              profile.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <BriefcaseBusiness className="h-5 w-5 text-primary" aria-hidden />
            <CardTitle>Experience</CardTitle>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setExperienceDialog({ open: true, item: null })}
          >
            <Plus className="h-4 w-4" aria-hidden /> Add
          </Button>
        </CardHeader>
        <CardContent>
          {profile.experience.length ? (
            <ul className="divide-y divide-border">
              {profile.experience.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted-foreground">{item.company}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(item.start_date)} –{" "}
                      {item.is_current ? "Present" : formatDate(item.end_date)}
                    </p>
                    {item.description ? (
                      <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${item.title}`}
                      onClick={() => setExperienceDialog({ open: true, item })}
                    >
                      <Pencil className="h-4 w-4" aria-hidden />
                    </Button>
                    <ConfirmDialog
                      trigger={
                        <Button variant="ghost" size="icon" aria-label={`Delete ${item.title}`}>
                          <Trash2 className="h-4 w-4 text-destructive" aria-hidden />
                        </Button>
                      }
                      title="Delete this experience entry?"
                      description="This cannot be undone. Your profile completeness may decrease."
                      confirmLabel="Delete"
                      dangerous
                      onConfirm={() => deleteExperience.mutateAsync(item.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">
              No experience added yet. Internships, placements and projects all count.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-primary" aria-hidden />
            <CardTitle>Skills</CardTitle>
          </div>
          <Button size="sm" variant="outline" onClick={() => setAddSkillOpen(true)}>
            <Plus className="h-4 w-4" aria-hidden /> Add
          </Button>
        </CardHeader>
        <CardContent>
          {profile.skills.length ? (
            <ul className="grid gap-3 sm:grid-cols-2">
              {profile.skills.map((item) => (
                <li
                  key={item.skill.id}
                  className="flex items-start justify-between gap-2 rounded-md border border-border p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{item.skill.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.proficiency}/5 proficiency · {item.years_experience} yrs
                      {item.skill.category ? ` · ${item.skill.category}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${item.skill.name}`}
                      onClick={() => setEditSkill({ open: true, item })}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden />
                    </Button>
                    <ConfirmDialog
                      trigger={
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Delete ${item.skill.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-destructive" aria-hidden />
                        </Button>
                      }
                      title={`Delete ${item.skill.name}?`}
                      description="Removing a skill updates your recommendations immediately."
                      confirmLabel="Delete"
                      dangerous
                      onConfirm={() => deleteSkill.mutateAsync(item.skill.id)}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-sm text-muted-foreground">
              No skills added yet. Add your strongest tools and technologies to improve matching.
            </p>
          )}
        </CardContent>
      </Card>

      <EducationDialog
        education={educationDialog.item}
        open={educationDialog.open}
        onOpenChange={(open) =>
          setEducationDialog({ open, item: open ? educationDialog.item : null })
        }
      />
      <ExperienceDialog
        experience={experienceDialog.item}
        open={experienceDialog.open}
        onOpenChange={(open) =>
          setExperienceDialog({ open, item: open ? experienceDialog.item : null })
        }
      />
      <AddSkillDialog open={addSkillOpen} onOpenChange={setAddSkillOpen} />
      <EditSkillDialog
        skill={editSkill.item}
        open={editSkill.open}
        onOpenChange={(open) => setEditSkill({ open, item: open ? editSkill.item : null })}
      />
    </div>
  );
}
