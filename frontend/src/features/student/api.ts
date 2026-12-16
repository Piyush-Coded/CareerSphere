import { api } from "@/lib/api/client";
import type {
  Application,
  ApplicationCreate,
  ApplicationStatus,
  Interview,
  Job,
  JobFilters,
  MessageResponse,
  Notification,
  Page,
  Resume,
  RecommendationResponse,
  RecommendedJob,
  ResumeAnalysis,
  ResumeDetail,
  SkillGap,
  StudentAnalytics,
  StudentProfile,
  StudentProfileUpdate,
  StudentSkill,
  Education,
  EducationCreate,
  EducationUpdate,
  Experience,
  ExperienceCreate,
  ExperienceUpdate,
} from "@/lib/api/types";

export interface ResumeUploadOptions {
  syncSkills?: boolean;
}

export const studentKeys = {
  analytics: ["student", "analytics"] as const,
  profile: ["student", "profile"] as const,
  resumes: ["student", "resumes"] as const,
  resumeAnalyses: (resumeId: string) => ["student", "resumes", resumeId, "analyses"] as const,
  jobs: (filters: JobFilters) => ["student", "jobs", filters] as const,
  savedJobs: (page: number, size: number) => ["student", "jobs", "saved", page, size] as const,
  job: (jobId: string) => ["student", "jobs", "detail", jobId] as const,
  applications: (status: ApplicationStatus | "all", page: number, size: number) =>
    ["student", "applications", status, page, size] as const,
  application: (applicationId: string) =>
    ["student", "applications", "detail", applicationId] as const,
  interviews: (page: number, size: number) => ["student", "interviews", page, size] as const,
  interview: (sessionId: string) => ["student", "interviews", "detail", sessionId] as const,
  notifications: (unreadOnly: boolean, page: number, size: number) =>
    ["student", "notifications", unreadOnly, page, size] as const,
  unreadNotifications: ["student", "notifications", "unread-count"] as const,
  recommendations: (limit: number, includeApplied: boolean) =>
    ["student", "recommendations", limit, includeApplied] as const,
  jobScore: (jobId: string) => ["student", "recommendations", "score", jobId] as const,
  skillGap: (jobId: string) => ["student", "skill-gap", jobId] as const,
};

export const profileApi = {
  async get(): Promise<StudentProfile> {
    const { data } = await api.get<StudentProfile>("/students/me/profile");
    return data;
  },

  async update(payload: StudentProfileUpdate): Promise<StudentProfile> {
    const { data } = await api.put<StudentProfile>("/students/me/profile", payload);
    return data;
  },

  async addEducation(payload: EducationCreate): Promise<Education> {
    const { data } = await api.post<Education>("/students/me/education", payload);
    return data;
  },

  async updateEducation(id: string, payload: EducationUpdate): Promise<Education> {
    const { data } = await api.put<Education>(`/students/me/education/${id}`, payload);
    return data;
  },

  async deleteEducation(id: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/students/me/education/${id}`);
    return data;
  },

  async addExperience(payload: ExperienceCreate): Promise<Experience> {
    const { data } = await api.post<Experience>("/students/me/experience", payload);
    return data;
  },

  async updateExperience(id: string, payload: ExperienceUpdate): Promise<Experience> {
    const { data } = await api.put<Experience>(`/students/me/experience/${id}`, payload);
    return data;
  },

  async deleteExperience(id: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/students/me/experience/${id}`);
    return data;
  },

  async addSkill(payload: {
    skill_name: string;
    proficiency: number;
    years_experience: number;
  }): Promise<StudentSkill> {
    const { data } = await api.post<StudentSkill>("/students/me/skills", payload);
    return data;
  },

  async updateSkill(
    skillId: number,
    payload: { proficiency: number; years_experience: number },
  ): Promise<StudentSkill> {
    const { data } = await api.put<StudentSkill>(`/students/me/skills/${skillId}`, payload);
    return data;
  },

  async deleteSkill(skillId: number): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/students/me/skills/${skillId}`);
    return data;
  },
};

export const analyticsApi = {
  async student(): Promise<StudentAnalytics> {
    const { data } = await api.get<StudentAnalytics>("/analytics/student");
    return data;
  },
};

export const resumesApi = {
  async list(): Promise<Resume[]> {
    const { data } = await api.get<Resume[]>("/resumes");
    return data;
  },

  async upload(file: File, options: ResumeUploadOptions = {}): Promise<ResumeDetail> {
    const form = new FormData();
    form.append("file", file);
    form.append("sync_skills", String(Boolean(options.syncSkills)));
    // Let the browser set the multipart boundary automatically.
    const { data } = await api.post<ResumeDetail>("/resumes", form, { timeout: 60_000 });
    return data;
  },

  async download(id: string): Promise<{ blob: Blob; filename: string }> {
    const response = await api.get<Blob>(`/resumes/${id}/download`, { responseType: "blob" });
    const disposition = response.headers["content-disposition"] as string | undefined;
    const match = disposition?.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    const filename = match ? decodeURIComponent(match[1]) : "resume";
    return { blob: response.data, filename };
  },

  async remove(id: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/resumes/${id}`);
    return data;
  },

  async setPrimary(id: string): Promise<Resume> {
    const { data } = await api.put<Resume>(`/resumes/${id}/primary`);
    return data;
  },

  async parse(id: string): Promise<ResumeDetail> {
    const { data } = await api.post<ResumeDetail>(`/resumes/${id}/parse`);
    return data;
  },

  async syncSkills(id: string): Promise<MessageResponse> {
    const { data } = await api.post<MessageResponse>(`/resumes/${id}/sync-skills`);
    return data;
  },

  async analyze(id: string, jobId?: string): Promise<ResumeAnalysis> {
    const { data } = await api.post<ResumeAnalysis>(`/resumes/${id}/analyze`, {
      job_id: jobId ?? null,
    });
    return data;
  },

  async analyses(id: string): Promise<ResumeAnalysis[]> {
    const { data } = await api.get<ResumeAnalysis[]>(`/resumes/${id}/analyses`);
    return data;
  },
};

export const jobsApi = {
  async list(filters: JobFilters): Promise<Page<Job>> {
    const { data } = await api.get<Page<Job>>("/jobs", { params: filters });
    return data;
  },

  async get(id: string): Promise<Job> {
    const { data } = await api.get<Job>(`/jobs/${id}`);
    return data;
  },

  async saved(page: number, size: number): Promise<Page<Job>> {
    const { data } = await api.get<Page<Job>>("/jobs/saved", { params: { page, size } });
    return data;
  },

  async save(id: string): Promise<MessageResponse> {
    const { data } = await api.post<MessageResponse>(`/jobs/${id}/save`);
    return data;
  },

  async unsave(id: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/jobs/${id}/save`);
    return data;
  },
};

export const applicationsApi = {
  async create(payload: ApplicationCreate): Promise<Application> {
    const { data } = await api.post<Application>("/applications", payload);
    return data;
  },

  async mine(params: {
    page: number;
    size: number;
    status?: ApplicationStatus;
  }): Promise<Page<Application>> {
    const { data } = await api.get<Page<Application>>("/applications/mine", { params });
    return data;
  },

  async get(id: string): Promise<Application> {
    const { data } = await api.get<Application>(`/applications/${id}`);
    return data;
  },

  async withdraw(id: string, note?: string): Promise<Application> {
    const { data } = await api.patch<Application>(`/applications/${id}/status`, {
      status: "withdrawn",
      note: note?.trim() ? note.trim() : undefined,
    });
    return data;
  },
};

export const interviewsApi = {
  async list(params: { page: number; size: number }): Promise<Page<Interview>> {
    const { data } = await api.get<Page<Interview>>("/interviews", { params });
    return data;
  },

  async get(id: string): Promise<Interview> {
    const { data } = await api.get<Interview>(`/interviews/${id}`);
    return data;
  },

  async start(payload: {
    role_title: string;
    difficulty: "entry" | "mid" | "senior";
    job_id?: string | null;
  }): Promise<Interview> {
    const { data } = await api.post<Interview>("/interviews", payload);
    return data;
  },

  async submitAnswer(
    id: string,
    payload: { question_id: number; answer: string },
  ): Promise<Interview> {
    const { data } = await api.post<Interview>(`/interviews/${id}/answers`, payload);
    return data;
  },

  async complete(id: string): Promise<Interview> {
    const { data } = await api.post<Interview>(`/interviews/${id}/complete`);
    return data;
  },

  async remove(id: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/interviews/${id}`);
    return data;
  },
};

export const notificationsApi = {
  async list(params: {
    unreadOnly?: boolean;
    page: number;
    size: number;
  }): Promise<Page<Notification>> {
    const { unreadOnly, ...rest } = params;
    const { data } = await api.get<Page<Notification>>("/notifications", {
      params: { ...rest, unread_only: unreadOnly || undefined },
    });
    return data;
  },

  async unreadCount(): Promise<number> {
    const { data } = await api.get<{ count: number }>("/notifications/unread-count");
    return data.count;
  },

  async markRead(id: string): Promise<Notification> {
    const { data } = await api.post<Notification>(`/notifications/${id}/read`);
    return data;
  },

  async markAllRead(): Promise<MessageResponse> {
    const { data } = await api.post<MessageResponse>("/notifications/read-all");
    return data;
  },

  async remove(id: string): Promise<MessageResponse> {
    const { data } = await api.delete<MessageResponse>(`/notifications/${id}`);
    return data;
  },
};

export const recommendationsApi = {
  async jobs(limit = 6, includeApplied = false): Promise<RecommendationResponse> {
    const { data } = await api.get<RecommendationResponse>("/recommendations/jobs", {
      params: { limit, include_applied: includeApplied },
    });
    return data;
  },

  async score(jobId: string): Promise<RecommendedJob> {
    const { data } = await api.get<RecommendedJob>(`/recommendations/jobs/${jobId}/score`);
    return data;
  },

  async skillGap(jobId: string): Promise<SkillGap> {
    const { data } = await api.get<SkillGap>(`/recommendations/skill-gap/${jobId}`);
    return data;
  },
};
