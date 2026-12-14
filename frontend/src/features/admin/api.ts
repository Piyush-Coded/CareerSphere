import { api } from "@/lib/api/client";
import type {
  AdminAnalytics,
  AdminUser,
  AdminUserUpdate,
  Application,
  ApplicationStatus,
  AuditLog,
  Company,
  Job,
  JobStatus,
  Page,
  PublicStudentProfile,
  StudentSkill,
  UserRole,
} from "@/lib/api/types";

export interface AdminUserFilters {
  q?: string;
  role?: UserRole;
  active?: boolean;
  page?: number;
  size?: number;
}

export interface AdminCompanyFilters {
  q?: string;
  verified?: boolean;
  owner_id?: string;
  page?: number;
  size?: number;
}

export interface AdminJobFilters {
  q?: string;
  status?: JobStatus;
  recruiter_id?: string;
  company_id?: string;
  page?: number;
  size?: number;
}

export interface AdminApplicationFilters {
  q?: string;
  status?: ApplicationStatus;
  job_id?: string;
  student_id?: string;
  recruiter_id?: string;
  company_id?: string;
  page?: number;
  size?: number;
}

export interface AuditLogFilters {
  action?: string;
  entity_type?: string;
  page?: number;
  size?: number;
}

export const adminKeys = {
  stats: ["admin", "stats"] as const,
  users: (filters: AdminUserFilters) => ["admin", "users", filters] as const,
  user: (userId: string) => ["admin", "users", "detail", userId] as const,
  companies: (filters: AdminCompanyFilters) => ["admin", "companies", filters] as const,
  jobs: (filters: AdminJobFilters) => ["admin", "jobs", filters] as const,
  job: (jobId: string) => ["admin", "jobs", "detail", jobId] as const,
  applications: (filters: AdminApplicationFilters) => ["admin", "applications", filters] as const,
  application: (applicationId: string) =>
    ["admin", "applications", "detail", applicationId] as const,
  audit: (filters: AuditLogFilters) => ["admin", "audit-logs", filters] as const,
  studentProfile: (userId: string) => ["admin", "student", userId, "profile"] as const,
  studentSkills: (userId: string) => ["admin", "student", userId, "skills"] as const,
};

export const adminApi = {
  async stats(): Promise<AdminAnalytics> {
    const { data } = await api.get<AdminAnalytics>("/admin/stats");
    return data;
  },

  async users(filters: AdminUserFilters): Promise<Page<AdminUser>> {
    const { data } = await api.get<Page<AdminUser>>("/admin/users", {
      params: {
        q: filters.q,
        role: filters.role,
        active: filters.active,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async user(userId: string): Promise<AdminUser> {
    const { data } = await api.get<AdminUser>(`/admin/users/${userId}`);
    return data;
  },

  async updateUser(userId: string, payload: AdminUserUpdate): Promise<AdminUser> {
    const { data } = await api.patch<AdminUser>(`/admin/users/${userId}`, payload);
    return data;
  },

  async companies(filters: AdminCompanyFilters): Promise<Page<Company>> {
    const { data } = await api.get<Page<Company>>("/admin/companies", {
      params: {
        q: filters.q,
        verified: filters.verified,
        owner_id: filters.owner_id,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async verifyCompany(companyId: string, isVerified: boolean): Promise<Company> {
    const { data } = await api.patch<Company>(`/admin/companies/${companyId}/verify`, {
      is_verified: isVerified,
    });
    return data;
  },

  async jobs(filters: AdminJobFilters): Promise<Page<Job>> {
    const { data } = await api.get<Page<Job>>("/admin/jobs", {
      params: {
        q: filters.q,
        status: filters.status,
        recruiter_id: filters.recruiter_id,
        company_id: filters.company_id,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async job(jobId: string): Promise<Job> {
    const { data } = await api.get<Job>(`/admin/jobs/${jobId}`);
    return data;
  },

  async setJobStatus(jobId: string, status: JobStatus): Promise<Job> {
    const { data } = await api.patch<Job>(`/admin/jobs/${jobId}/status`, { status });
    return data;
  },

  async applications(filters: AdminApplicationFilters): Promise<Page<Application>> {
    const { data } = await api.get<Page<Application>>("/admin/applications", {
      params: {
        q: filters.q,
        status: filters.status,
        job_id: filters.job_id,
        student_id: filters.student_id,
        recruiter_id: filters.recruiter_id,
        company_id: filters.company_id,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async application(applicationId: string): Promise<Application> {
    const { data } = await api.get<Application>(`/applications/${applicationId}`);
    return data;
  },

  async auditLogs(filters: AuditLogFilters): Promise<Page<AuditLog>> {
    const { data } = await api.get<Page<AuditLog>>("/admin/audit-logs", {
      params: {
        action: filters.action,
        entity_type: filters.entity_type,
        page: filters.page,
        size: filters.size,
      },
    });
    return data;
  },

  async studentProfile(userId: string): Promise<PublicStudentProfile> {
    const { data } = await api.get<PublicStudentProfile>(`/students/${userId}/profile`);
    return data;
  },

  async studentSkills(userId: string): Promise<StudentSkill[]> {
    const { data } = await api.get<StudentSkill[]>(`/students/${userId}/skills`);
    return data;
  },
};
