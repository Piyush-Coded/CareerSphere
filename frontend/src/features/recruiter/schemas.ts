import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .max(500, "URL is too long")
  .refine((value) => value === "" || /^https?:\/\/\S+$/i.test(value), {
    message: "Enter a full URL starting with http:// or https://",
  });

export const companySchema = z.object({
  name: z.string().trim().min(2, "Company name is required").max(160, "Too long"),
  tagline: z.string().max(200, "Too long"),
  description: z.string().max(8000, "Too long"),
  industry: z.string().max(100, "Too long"),
  company_size: z.string().max(40, "Too long"),
  website: optionalUrl,
  location: z.string().max(120, "Too long"),
  logo_url: optionalUrl,
});

export type CompanyValues = z.infer<typeof companySchema>;

export const accountSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, "Enter your full name")
    .max(120, "Name must be 120 characters or fewer"),
});

export type AccountValues = z.infer<typeof accountSchema>;

const optionalMoney = z.preprocess(
  (value) => (value === "" || value === null || value === undefined ? "" : value),
  z.union([
    z.literal(""),
    z.coerce.number().int().min(0, "Cannot be negative").max(100_000_000),
  ]),
);

export const jobSchema = z
  .object({
    company_id: z.string().min(1, "Choose a company"),
    title: z.string().trim().min(3, "Title must be at least 3 characters").max(180, "Too long"),
    description: z
      .string()
      .trim()
      .min(20, "Describe the role in at least 20 characters")
      .max(20000, "Too long"),
    responsibilities: z.string().max(10000, "Too long"),
    requirements: z.string().max(10000, "Too long"),
    location: z.string().max(160, "Too long"),
    is_remote: z.boolean(),
    employment_type: z.enum([
      "full_time",
      "part_time",
      "contract",
      "internship",
      "temporary",
    ]),
    experience_level: z.enum(["intern", "entry", "mid", "senior", "lead"]),
    salary_min: optionalMoney,
    salary_max: optionalMoney,
    currency: z
      .string()
      .trim()
      .length(3, "Use a 3-letter currency code")
      .regex(/^[A-Za-z]{3}$/, "Use letters only"),
    expires_at: z.string(),
    skills: z.string().trim().max(2000, "Too many skills"),
  })
  .refine(
    (values) =>
      values.salary_min === "" ||
      values.salary_min === undefined ||
      values.salary_max === "" ||
      values.salary_max === undefined ||
      Number(values.salary_max) >= Number(values.salary_min),
    { message: "Maximum salary cannot be lower than the minimum", path: ["salary_max"] },
  )
  .refine(
    (values) =>
      values.expires_at === "" || new Date(values.expires_at).getTime() > Date.now(),
    { message: "Expiry must be in the future", path: ["expires_at"] },
  );

export type JobValues = z.infer<typeof jobSchema>;

export const scheduleSchema = z.object({
  application_id: z.string().min(1, "Choose the application to interview"),
  scheduled_at: z
    .string()
    .min(1, "Choose a date and time")
    .refine((value) => new Date(value).getTime() > Date.now(), {
      message: "Choose a time in the future",
    }),
  duration_minutes: z.coerce
    .number({ invalid_type_error: "Enter a duration" })
    .int()
    .min(15, "Minimum is 15 minutes")
    .max(480, "Maximum is 8 hours"),
  mode: z.enum(["video", "phone", "onsite"]),
  location: z.string().max(500, "Too long"),
  notes: z.string().max(2000, "Too long"),
});

export type ScheduleValues = z.infer<typeof scheduleSchema>;

export const statusUpdateSchema = z.object({
  status: z.enum(["screening", "interview", "offer", "hired", "rejected"]),
  note: z.string().max(2000, "Note must be 2000 characters or fewer"),
});

export type StatusUpdateValues = z.infer<typeof statusUpdateSchema>;
