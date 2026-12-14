import { z } from "zod";

const currentYear = new Date().getFullYear();

const optionalUrl = z
  .string()
  .trim()
  .max(500, "URL is too long")
  .refine((value) => value === "" || /^https?:\/\/\S+$/i.test(value), {
    message: "Enter a full URL starting with http:// or https://",
  });

export const profileSchema = z.object({
  headline: z.string().max(160, "Headline is too long"),
  bio: z.string().max(4000, "Bio is too long"),
  location: z.string().max(120, "Location is too long"),
  phone: z.string().max(32, "Phone number is too long"),
  linkedin_url: optionalUrl,
  github_url: optionalUrl,
  portfolio_url: optionalUrl,
  current_title: z.string().max(160, "Title is too long"),
  years_experience: z.coerce
    .number({ invalid_type_error: "Enter a number between 0 and 60" })
    .min(0, "Cannot be negative")
    .max(60, "Maximum is 60 years"),
  education_level: z.string().max(80, "Value is too long"),
});

export type ProfileValues = z.infer<typeof profileSchema>;

const yearField = z
  .number({ invalid_type_error: "Enter a year" })
  .int("Use a whole year")
  .min(1950, "Year must be 1950 or later")
  .max(currentYear + 10, "Year is too far in the future")
  .optional();

export const educationSchema = z
  .object({
    institution: z.string().trim().min(2, "Institution is required").max(200, "Too long"),
    degree: z.string().trim().min(2, "Degree is required").max(160, "Too long"),
    field_of_study: z.string().max(160, "Too long"),
    start_year: yearField,
    end_year: yearField,
    grade: z.string().max(40, "Too long"),
    description: z.string().max(2000, "Description is too long"),
  })
  .refine(
    (values) =>
      !values.start_year || !values.end_year || values.end_year >= values.start_year,
    { message: "End year cannot be earlier than start year", path: ["end_year"] },
  );

export type EducationValues = z.infer<typeof educationSchema>;

export const experienceSchema = z
  .object({
    company: z.string().trim().min(1, "Company is required").max(200, "Too long"),
    title: z.string().trim().min(1, "Title is required").max(160, "Too long"),
    start_date: z.string().min(1, "Start date is required"),
    end_date: z.string(),
    is_current: z.boolean(),
    description: z.string().max(4000, "Description is too long"),
  })
  .refine((values) => !values.is_current || values.end_date === "", {
    message: "Current roles cannot have an end date",
    path: ["end_date"],
  })
  .refine(
    (values) =>
      values.end_date === "" || !values.start_date || values.end_date >= values.start_date,
    { message: "End date cannot be earlier than start date", path: ["end_date"] },
  );

export type ExperienceValues = z.infer<typeof experienceSchema>;

export const skillSchema = z.object({
  skill_name: z.string().trim().min(1, "Skill name is required").max(80, "Too long"),
  proficiency: z.coerce
    .number({ invalid_type_error: "Choose a proficiency level" })
    .int()
    .min(1, "Minimum is 1")
    .max(5, "Maximum is 5"),
  years_experience: z.coerce
    .number({ invalid_type_error: "Enter a number" })
    .min(0, "Cannot be negative")
    .max(60, "Maximum is 60 years"),
});

export type SkillValues = z.infer<typeof skillSchema>;

export const skillEditSchema = skillSchema.omit({ skill_name: true });
export type SkillEditValues = z.infer<typeof skillEditSchema>;

export const applySchema = z.object({
  resume_id: z.string(),
  cover_letter: z.string().max(4000, "Cover letter must be 4000 characters or fewer"),
});

export type ApplyValues = z.infer<typeof applySchema>;

export const withdrawSchema = z.object({
  note: z.string().max(2000, "Note must be 2000 characters or fewer"),
});

export type WithdrawValues = z.infer<typeof withdrawSchema>;

export const interviewStartSchema = z.object({
  role_title: z.string().trim().min(2, "Role title is required").max(160, "Too long"),
  difficulty: z.enum(["entry", "mid", "senior"]),
  job_id: z.string(),
});

export type InterviewStartValues = z.infer<typeof interviewStartSchema>;

export const interviewAnswerSchema = z.object({
  answer: z
    .string()
    .trim()
    .min(1, "Write an answer before submitting")
    .max(8000, "Answer must be 8000 characters or fewer"),
});

export type InterviewAnswerValues = z.infer<typeof interviewAnswerSchema>;

/** Trim strings and drop empty values so the API receives clean optional fields. */
export function cleanOptional<T extends Record<string, unknown>>(values: T): T {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(values)) {
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed !== "") result[key] = trimmed;
      continue;
    }
    if (value !== undefined) result[key] = value;
  }
  return result as T;
}
