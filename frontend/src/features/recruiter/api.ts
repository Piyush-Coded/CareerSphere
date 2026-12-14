import { api } from "@/lib/api/client";
import type {
  Application,
  ApplicationStatus,
  ApplicationStatusUpdate,
  Company,
  CompanyCreate,
  CompanyUpdate,
  EmploymentType,
  ExperienceLevel,
  Job,
  JobCreate,
  JobStatus,
  JobUpdate,
  MessageResponse,
  Page,
  PublicStudentProfile,
  RecruiterAnalytics,
  ResumeDetail,
  ScheduledInterview,
  ScheduledInterviewCreate,
  ScheduledInterviewStatus,
  ScheduledInterviewUpdate,
} from "@/lib/api/types";

export interface RecruiterJobFilters {
  status?: JobStatus;
  q?: string;
  employment_type?: EmploymentType;
  experience_level?: ExperienceLevel;
  page?: number;
  size?: number;
}

export interface ApplicantFilters {
  jobId?: string;
  status?: ApplicationStatus;
  q?: string;
  page?: number;
  size?: number;
}

export interface ScheduleFilters {
  upcoming?: boolean;
  status?: ScheduledInterviewStatus;
  applicationId?: string;
  page?: number;
  size?: number;
}

export const recruiterKeys = {
  analytics: ["recruiter", "analytics"] as const,
  companies: ["recruiter", "companies"] as const,
  jobs: (filters: RecruiterJobFilters) => ["recruiter", "jobs", filters] as const,
  jobOptions: ["recruiter", "jobs", "options"] as const,
  job: (jobId: string) => ["recruiter", "jobs", "detail", jobId] as const,
  applicants: (filters: ApplicantFilters) => ["recruiter", "applicants", filters] as const,
  applicant: (applicationId: string) => ["recruiter", "applicants", "detail", applicationId] as const,
  applicantProfile: (studentId: string) => ["recruiter", "student", studentId] as const,
  schedules: (filters: ScheduleFilters) => ["recruiter", "interview-schedules", filters] as const,
  schedule: (interviewId: string) => ["recruiter", "interview-schedules", "detail", interviewId] as const,
  upcoming: ["recruiter", "interview-schedules", "upcoming"] as const,
  notifications: (unreadOnly: boolean, page: number, size: number) =>
    ["recruiter", "notifications", unreadOnly, page, size] as const,
  unreadNotifications: ["recruiter", "notifications", "unread-count"] as const,
};

export const analyticsApi = {
  async get(): Promise<RecruiterAnalytics> {
    const { data } = await api.get<RecruiterAnalytics>("/analytics/recruiter");
    return data;
  },
};

export const companiesApi = {
  async mine(): Promise<Company[]> {
    const { data } = await api.get<Company[]>("/companies/mine");
    return data;
  },

  async create(payload: CompanyCreate): Promise<Company> {
    const { data } = await api.post<Company>("/companies", payload);
    return data;
  },

  async update(companyId: string, payload: CompanyUpdate): Promise<Company> {
    const { data } = await api.put<Company>(`/companies/${companyId}`, payload);
    return data;
  },
};

export const jobsApi = {
  async mine(filters: RecruiterJobFilters = {}): Promise<Page<Job>> {
    const { data } = await api.get<Page<Job>>("/jobs/mine", {
      params: {
        status: filters.status,
        q: filters.q,
        employment_type: filters.employment_type,
        experience_level: filters.experience_level,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async get(jobId: string): Promise<Job> {
    const { data } = await api.get<Job>(`/jobs/${jobId}`);
    return data;
  },

  async create(payload: JobCreate): Promise<Job> {
    const { data } = await api.post<Job>("/jobs", payload);
    return data;
  },

  async update(jobId: string, payload: JobUpdate): Promise<Job> {
    const { data } = await api.put<Job>(`/jobs/${jobId}`, payload);
    return data;
  },

  async setStatus(jobId: string, status: JobStatus): Promise<Job> {
    const { data } = await api.patch<Job>(`/jobs/${jobId}/status`, { status });
    return data;
  },

  async remove(jobId: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/jobs/${jobId}`);
    return data;
  },
};

export const applicantsApi = {
  async list(filters: ApplicantFilters = {}): Promise<Page<Application>> {
    const { data } = await api.get<Page<Application>>("/applications/recruiter", {
      params: {
        job_id: filters.jobId,
        status: filters.status,
        q: filters.q,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async get(applicationId: string): Promise<Application> {
    const { data } = await api.get<Application>(`/applications/${applicationId}`);
    return data;
  },

  async updateStatus(
    applicationId: string,
    payload: ApplicationStatusUpdate,
  ): Promise<Application> {
    const { data } = await api.patch<Application>(
      `/applications/${applicationId}/status`,
      payload,
    );
    return data;
  },

  async profile(studentId: string): Promise<PublicStudentProfile> {
    const { data } = await api.get<PublicStudentProfile>(`/students/${studentId}/profile`);
    return data;
  },

  async downloadResume(resumeId: string): Promise<{ blob: Blob; filename: string }> {
    const response = await api.get<Blob>(`/resumes/${resumeId}/download`, {
      responseType: "blob",
    });
    const disposition = response.headers["content-disposition"] as string | undefined;
    const match = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : "resume";
    return { blob: response.data, filename };
  },

  async resume(resumeId: string): Promise<ResumeDetail> {
    const { data } = await api.get<ResumeDetail>(`/resumes/${resumeId}`);
    return data;
  },
};

export const schedulesApi = {
  async list(filters: ScheduleFilters = {}): Promise<Page<ScheduledInterview>> {
    const { data } = await api.get<Page<ScheduledInterview>>("/interview-schedules", {
      params: {
        upcoming: filters.upcoming,
        status: filters.status,
        application_id: filters.applicationId,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async create(payload: ScheduledInterviewCreate): Promise<ScheduledInterview> {
    const { data } = await api.post<ScheduledInterview>("/interview-schedules", payload);
    return data;
  },

  async update(
    interviewId: string,
    payload: ScheduledInterviewUpdate,
  ): Promise<ScheduledInterview> {
    const { data } = await api.patch<ScheduledInterview>(
      `/interview-schedules/${interviewId}`,
      payload,
    );
    return data;
  },

  async cancel(interviewId: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/interview-schedules/${interviewId}`);
    return data;
  },
};
