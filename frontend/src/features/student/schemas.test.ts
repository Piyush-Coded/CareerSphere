import { describe, expect, it } from "vitest";
import {
  applySchema,
  cleanOptional,
  educationSchema,
  experienceSchema,
  interviewAnswerSchema,
  interviewStartSchema,
  profileSchema,
  skillSchema,
} from "./schemas";

const validProfile = {
  headline: "Frontend developer",
  bio: "",
  location: "London",
  phone: "",
  linkedin_url: "",
  github_url: "https://github.com/alex",
  portfolio_url: "",
  current_title: "Developer",
  years_experience: 2,
  education_level: "BSc",
};

describe("profileSchema", () => {
  it("accepts a valid profile including blank optional fields", () => {
    expect(profileSchema.safeParse(validProfile).success).toBe(true);
  });

  it("rejects malformed URLs", () => {
    const result = profileSchema.safeParse({ ...validProfile, linkedin_url: "not a url" });
    expect(result.success).toBe(false);
  });

  it("rejects out-of-range experience", () => {
    expect(profileSchema.safeParse({ ...validProfile, years_experience: 61 }).success).toBe(false);
    expect(profileSchema.safeParse({ ...validProfile, years_experience: -1 }).success).toBe(false);
  });
});

describe("educationSchema", () => {
  const base = {
    institution: "University of Kent",
    degree: "BSc Computer Science",
    field_of_study: "Computer Science",
    start_year: 2021,
    end_year: 2024,
    grade: "First",
    description: "",
  };

  it("accepts valid years", () => {
    expect(educationSchema.safeParse(base).success).toBe(true);
  });

  it("rejects an end year before the start year", () => {
    expect(educationSchema.safeParse({ ...base, end_year: 2020 }).success).toBe(false);
  });

  it("allows missing years", () => {
    expect(
      educationSchema.safeParse({ ...base, start_year: undefined, end_year: undefined }).success,
    ).toBe(true);
  });
});

describe("experienceSchema", () => {
  const base = {
    company: "Acme",
    title: "Intern",
    start_date: "2023-06-01",
    end_date: "2023-09-01",
    is_current: false,
    description: "",
  };

  it("accepts a completed role", () => {
    expect(experienceSchema.safeParse(base).success).toBe(true);
  });

  it("rejects an end date before the start date", () => {
    expect(experienceSchema.safeParse({ ...base, end_date: "2023-01-01" }).success).toBe(false);
  });

  it("rejects an end date on a current role", () => {
    expect(experienceSchema.safeParse({ ...base, is_current: true }).success).toBe(false);
  });

  it("accepts a current role without an end date", () => {
    expect(
      experienceSchema.safeParse({ ...base, is_current: true, end_date: "" }).success,
    ).toBe(true);
  });
});

describe("application and interview schemas", () => {
  it("limits cover letters to 4000 characters", () => {
    expect(
      applySchema.safeParse({ resume_id: "", cover_letter: "a".repeat(4000) }).success,
    ).toBe(true);
    expect(
      applySchema.safeParse({ resume_id: "", cover_letter: "a".repeat(4001) }).success,
    ).toBe(false);
  });

  it("validates interview difficulty values", () => {
    expect(
      interviewStartSchema.safeParse({ role_title: "Engineer", difficulty: "mid", job_id: "" })
        .success,
    ).toBe(true);
    expect(
      interviewStartSchema.safeParse({ role_title: "Engineer", difficulty: "expert", job_id: "" })
        .success,
    ).toBe(false);
  });

  it("requires a non-empty interview answer", () => {
    expect(interviewAnswerSchema.safeParse({ answer: "   " }).success).toBe(false);
    expect(interviewAnswerSchema.safeParse({ answer: "A real answer" }).success).toBe(true);
  });

  it("validates skill proficiency", () => {
    expect(
      skillSchema.safeParse({ skill_name: "SQL", proficiency: 5, years_experience: 2 }).success,
    ).toBe(true);
    expect(
      skillSchema.safeParse({ skill_name: "SQL", proficiency: 6, years_experience: 2 }).success,
    ).toBe(false);
  });
});

describe("cleanOptional", () => {
  it("trims strings and drops empty values", () => {
    expect(cleanOptional({ a: "  x ", b: "  ", c: 0, d: null })).toEqual({
      a: "x",
      c: 0,
      d: null,
    });
  });
});
