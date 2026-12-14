// Types mirror the FastAPI OpenAPI contract in docs/openapi.json.

export type UserRole = "student" | "recruiter" | "admin";

export type JobStatus = "draft" | "published" | "closed";
export type EmploymentType = "full_time" | "part_time" | "contract" | "internship" | "temporary";
export type ExperienceLevel = "intern" | "entry" | "mid" | "senior" | "lead";
export type ApplicationStatus =
  "applied" | "screening" | "interview" | "offer" | "hired" | "rejected" | "withdrawn";
export type ResumeStatus = "uploaded" | "parsed" | "failed";
export type InterviewStatus = "in_progress" | "completed";
export type NotificationType = "application" | "status" | "interview" | "system" | "job";

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
  pages: number;
}

export interface MessageResponse {
  message: string;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  has_profile: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  full_name: string;
  role: Exclude<UserRole, "admin">;
}

export interface ChangePasswordRequest {
  current_password: string;
  new_password: string;
}

// Companies
export interface CompanySummary {
  id: string;
  name: string;
  slug: string;
  logo_url?: string | null;
  location?: string | null;
  is_verified: boolean;
}

export interface Company extends CompanySummary {
  owner_id: string;
  owner_name?: string | null;
  tagline?: string | null;
  description?: string | null;
  industry?: string | null;
  company_size?: string | null;
  website?: string | null;
  jobs_count?: number;
  created_at: string;
}

export interface CompanyCreate {
  name: string;
  tagline?: string;
  description?: string;
  industry?: string;
  company_size?: string;
  website?: string;
  location?: string;
  logo_url?: string;
}

export type CompanyUpdate = Partial<CompanyCreate>;

// Jobs
export interface JobSkill {
  skill: { id: number; name: string; category?: string | null };
  is_required: boolean;
  weight: number;
}

export interface Job {
  id: string;
  company_id: string;
  recruiter_id: string;
  title: string;
  description: string;
  responsibilities?: string | null;
  requirements?: string | null;
  location?: string | null;
  is_remote: boolean;
  employment_type: EmploymentType;
  experience_level: ExperienceLevel;
  salary_min?: number | null;
  salary_max?: number | null;
  currency: string;
  status: JobStatus;
  expires_at?: string | null;
  view_count: number;
  company: CompanySummary;
  job_skills: JobSkill[];
  created_at: string;
  updated_at: string;
  is_saved?: boolean;
  has_applied?: boolean;
  application_count?: number | null;
}

export interface JobSkillInput {
  skill_name: string;
  is_required?: boolean;
  weight?: number;
}

export interface JobCreate {
  title: string;
  description: string;
  responsibilities?: string;
  requirements?: string;
  location?: string;
  is_remote?: boolean;
  employment_type?: EmploymentType;
  experience_level?: ExperienceLevel;
  salary_min?: number;
  salary_max?: number;
  currency?: string;
  expires_at?: string | null;
  skills?: JobSkillInput[];
  company_id: string;
}

export type JobUpdate = Partial<Omit<JobCreate, "company_id">>;

export interface JobFilters {
  q?: string;
  location?: string;
  remote?: boolean;
  employment_type?: EmploymentType;
  experience_level?: ExperienceLevel;
  skills?: string;
  company_id?: string;
  page?: number;
  size?: number;
  sort?: string;
}

// Students
export interface Education {
  id: string;
  institution: string;
  degree: string;
  field_of_study?: string | null;
  start_year?: number | null;
  end_year?: number | null;
  grade?: string | null;
  description?: string | null;
}

export interface EducationCreate {
  institution: string;
  degree: string;
  field_of_study?: string | null;
  start_year?: number | null;
  end_year?: number | null;
  grade?: string | null;
  description?: string | null;
}

export type EducationUpdate = Partial<EducationCreate>;

export interface Experience {
  id: string;
  company: string;
  title: string;
  start_date: string;
  end_date?: string | null;
  is_current: boolean;
  description?: string | null;
}

export interface ExperienceCreate {
  company: string;
  title: string;
  start_date: string;
  end_date?: string | null;
  is_current?: boolean;
  description?: string | null;
}

export type ExperienceUpdate = Partial<ExperienceCreate>;

export interface StudentSkill {
  proficiency: number;
  years_experience: number;
  skill: { id: number; name: string; category?: string | null };
}

export interface StudentProfile {
  user_id: string;
  full_name: string;
  email: string;
  headline?: string | null;
  bio?: string | null;
  location?: string | null;
  phone?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  current_title?: string | null;
  years_experience: number;
  education_level?: string | null;
  profile_completeness: number;
  education: Education[];
  experience: Experience[];
  skills: StudentSkill[];
  created_at: string;
  updated_at: string;
}

export interface StudentProfileUpdate {
  headline?: string | null;
  bio?: string | null;
  location?: string | null;
  phone?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  current_title?: string | null;
  years_experience?: number | null;
  education_level?: string | null;
}

export interface PublicStudentProfile {
  user_id: string;
  full_name: string;
  headline?: string | null;
  bio?: string | null;
  location?: string | null;
  linkedin_url?: string | null;
  github_url?: string | null;
  portfolio_url?: string | null;
  current_title?: string | null;
  years_experience: number;
  education_level?: string | null;
  profile_completeness: number;
  education: Education[];
  experience: Experience[];
  skills: StudentSkill[];
}

export interface Skill {
  id: number;
  name: string;
  category?: string | null;
}

// Resumes
export interface Resume {
  id: string;
  filename: string;
  mime_type: string;
  size_bytes: number;
  status: ResumeStatus;
  is_primary: boolean;
  created_at: string;
}

export interface ResumeDetail extends Resume {
  raw_text?: string | null;
  parsed_data?: Record<string, unknown> | null;
}

export interface ResumeAnalysis {
  id: string;
  resume_id: string;
  job_id?: string | null;
  overall_score: number;
  ats_score: number;
  keyword_match_score: number;
  completeness_score: number;
  impact_score: number;
  strengths: string[];
  weaknesses: string[];
  suggestions: string[];
  summary: string;
  provider: string;
  created_at: string;
}

// Applications
export interface ApplicationEvent {
  id: string;
  from_status?: ApplicationStatus | null;
  to_status: ApplicationStatus;
  note?: string | null;
  actor_name?: string | null;
  created_at: string;
}

export interface ApplicationJobBrief {
  id: string;
  title: string;
  company_name: string;
  location?: string | null;
  employment_type: EmploymentType;
  is_remote: boolean;
  status: JobStatus;
}

export interface StudentBrief {
  id: string;
  full_name: string;
  email: string;
  headline?: string | null;
  location?: string | null;
}

export interface Application {
  id: string;
  job: ApplicationJobBrief;
  student: StudentBrief;
  resume_id?: string | null;
  cover_letter?: string | null;
  status: ApplicationStatus;
  match_score?: number | null;
  events: ApplicationEvent[];
  created_at: string;
  updated_at: string;
}

export interface ApplicationCreate {
  job_id: string;
  resume_id?: string;
  cover_letter?: string;
}

export interface ApplicationStatusUpdate {
  status: ApplicationStatus;
  note?: string;
}

// Interviews
export interface InterviewQuestion {
  id: number;
  question: string;
  category?: string | null;
  focus?: string[] | null;
  guidance?: string | null;
}

export interface InterviewAnswer {
  question_id: number;
  answer: string;
  submitted_at?: string | null;
}

export interface InterviewQuestionFeedback {
  question_id: number;
  question: string;
  category: string;
  score: number;
  strengths: string[];
  improvements: string[];
  guidance?: string | null;
}

export interface InterviewFeedback {
  overall_score: number;
  summary: string;
  provider: string;
  per_question: InterviewQuestionFeedback[];
  next_steps: string[];
  completed_at?: string | null;
}

export interface Interview {
  id: string;
  job_id?: string | null;
  role_title: string;
  difficulty: string;
  status: InterviewStatus;
  questions: InterviewQuestion[];
  answers: InterviewAnswer[];
  feedback?: InterviewFeedback | null;
  overall_score?: number | null;
  created_at: string;
  updated_at: string;
}

// Notifications
export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string | null;
  is_read: boolean;
  created_at: string;
}

// Analytics
export interface StatusCount {
  status: string;
  count: number;
}

export interface NamedCount {
  name: string;
  count: number;
}

export interface TimePoint {
  date: string;
  count: number;
}

export interface StudentAnalytics {
  profile_completeness: number;
  resume_count: number;
  application_count: number;
  applications_by_status: StatusCount[];
  saved_jobs: number;
  interview_sessions: number;
  average_interview_score?: number | null;
  skill_count: number;
  offer_count: number;
  application_timeline: TimePoint[];
}

export interface RecruiterJobPerformance {
  job_id: string;
  title: string;
  status: JobStatus;
  views: number;
  applications: number;
}

export interface RecruiterAnalytics {
  companies: number;
  jobs: number;
  published_jobs: number;
  applications: number;
  unique_applicants: number;
  hired: number;
  average_match_score?: number | null;
  applications_by_status: StatusCount[];
  top_jobs: RecruiterJobPerformance[];
  application_timeline: TimePoint[];
}

export interface PlatformTotals {
  users: number;
  students: number;
  recruiters: number;
  companies: number;
  jobs: number;
  published_jobs: number;
  applications: number;
  resumes: number;
  interviews: number;
}

export interface AdminAnalytics {
  totals: PlatformTotals;
  users_by_role: NamedCount[];
  applications_by_status: StatusCount[];
  jobs_by_status: StatusCount[];
  top_skills: NamedCount[];
  signups_timeline: TimePoint[];
  application_timeline: TimePoint[];
}

// Recommendations
export interface RecommendedJob {
  job: Job;
  score: number;
  reasons: string[];
  matched_skills: string[];
  missing_skills: string[];
}

export interface RecommendationResponse {
  items: RecommendedJob[];
  generated_for: string;
}

export interface SkillGapItem {
  skill_id: number;
  name: string;
  required: boolean;
  proficiency?: number | null;
  gap: number;
}

export interface LearningResource {
  title: string;
  url: string;
  type: string;
}

export interface LearningPlanItem {
  skill: string;
  priority: number;
  current_proficiency: number;
  target_proficiency: number;
  estimated_weeks: number;
  resources: LearningResource[];
}

export interface SkillGap {
  job_id: string;
  job_title: string;
  company_name: string;
  readiness_score: number;
  matched: SkillGapItem[];
  weak: SkillGapItem[];
  missing: SkillGapItem[];
  learning_plan: LearningPlanItem[];
  summary: string;
}

// Admin
export interface AdminUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  has_profile: boolean;
  created_at: string;
  last_login_at?: string | null;
}

export interface AdminUserUpdate {
  role?: UserRole;
  is_active?: boolean;
  is_verified?: boolean;
}

export interface AuditLog {
  id: string;
  actor_id?: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  meta?: Record<string, unknown> | null;
  created_at: string;
}

// Recruiter scheduled interviews
export type ScheduledInterviewStatus = "scheduled" | "completed" | "cancelled" | "no_show";
export type InterviewMode = "video" | "phone" | "onsite";

export interface ScheduledInterviewApplication {
  id: string;
  status: ApplicationStatus;
  student: StudentBrief;
  job: ApplicationJobBrief;
}

export interface ScheduledInterview {
  id: string;
  application_id: string;
  recruiter_id: string;
  student_id: string;
  scheduled_at: string;
  duration_minutes: number;
  mode: InterviewMode;
  location?: string | null;
  notes?: string | null;
  status: ScheduledInterviewStatus;
  application: ScheduledInterviewApplication;
  created_at: string;
  updated_at: string;
}

export interface ScheduledInterviewCreate {
  application_id: string;
  scheduled_at: string;
  duration_minutes?: number;
  mode?: InterviewMode;
  location?: string | null;
  notes?: string | null;
}

export interface ScheduledInterviewUpdate {
  scheduled_at?: string;
  duration_minutes?: number;
  mode?: InterviewMode;
  location?: string | null;
  notes?: string | null;
  status?: ScheduledInterviewStatus;
}

