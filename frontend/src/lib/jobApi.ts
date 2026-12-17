import { authClient } from "./authApi";
import type { Job } from "./mockData";
import type { BackendApplication } from "./applicationApi";

export interface JobSearchMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
  hasNextPage?: boolean;
}

export interface BackendJobSalary {
  min?: number | null;
  max?: number | null;
  currency?: string;
  period?: string;
}

export interface BackendJobLocation {
  country?: string;
  city?: string;
  address?: string;
}

export interface BackendJob {
  _id: string;
  title: string;
  normalizedTitle?: string;
  description: string;
  requirements?: string[];
  responsibilities?: string[];
  skills?: string[];
  benefits?: string[];
  employmentType: "full_time" | "part_time" | "contract" | "temporary" | "internship" | "freelance";
  workMode: "onsite" | "remote" | "hybrid";
  experienceLevel: "entry" | "junior" | "mid" | "senior" | "lead" | "executive";
  location?: BackendJobLocation;
  salary?: BackendJobSalary;
  status: "draft" | "open" | "published" | "paused" | "closed" | "filled" | "archived" | "expired";
  approvalStatus?: "not_required" | "pending" | "approved" | "rejected";
  approvalDecisionReason?: string;
  autoCloseAt?: string | null;
  isBlocked?: boolean;
  blockReason?: string;
  reviewRequest?: {
    reason?: string;
    status?: "pending" | "approved" | "rejected";
    requestedAt?: string;
    decidedAt?: string;
    decisionReason?: string;
  };
  employer?: {
    _id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    avatarUrl?: string;
  };
  employerId?: string;
  employerProfile?: {
    _id: string;
    companyName: string;
    companyDescription?: string;
    industry?: string;
    website?: string;
    logo?: string;
    companyLogo?: string;
    location?: BackendJobLocation;
    verified?: boolean;
  };
  employerProfileId?: string;
  applicationCount?: number;
  viewCount?: number;
  featured?: boolean;
  publishedAt?: string;
  applicationDeadline?: string;
  vacancies?: number;
  createdAt: string;
  updatedAt: string;
}

export interface JobSearchParams {
  keyword?: string;
  location?: string;
  employmentType?: string;
  workMode?: string;
  experienceLevel?: string;
  skills?: string;
  employer?: string;
  status?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface CreateJobPayload {
  title: string;
  description: string;
  location?: BackendJobLocation;
  employmentType: "full_time" | "part_time" | "contract" | "temporary" | "internship" | "freelance";
  workMode: "onsite" | "remote" | "hybrid";
  experienceLevel: "entry" | "junior" | "mid" | "senior" | "lead";
  skills?: string[];
  salary?: BackendJobSalary;
  requirements?: string[];
  responsibilities?: string[];
  benefits?: string[];
  applicationDeadline?: string | Date | null;
  openings?: number;
  vacancies?: number;
  status?: "draft" | "open";
}

export interface UpdateJobPayload extends Partial<Omit<CreateJobPayload, "status">> {
  status?: "draft" | "open" | "closed" | "filled" | "archived";
}

// Map backend employment type to frontend representation
export function mapEmploymentTypeToFrontend(
  t?: string
): "Full-time" | "Part-time" | "Internship" | "Contract" | "Temporary" | "Freelance" {
  switch (t?.toLowerCase()) {
    case "part_time":
    case "part-time":
      return "Part-time";
    case "internship":
      return "Internship";
    case "contract":
      return "Contract";
    case "temporary":
      return "Temporary";
    case "freelance":
      return "Freelance";
    default:
      return "Full-time";
  }
}

// Map frontend type to backend valid enum
export function mapEmploymentTypeToBackend(
  t?: string
): "full_time" | "part_time" | "contract" | "temporary" | "internship" | "freelance" {
  switch (t?.toLowerCase()) {
    case "part-time":
    case "part_time":
      return "part_time";
    case "contract":
      return "contract";
    case "temporary":
      return "temporary";
    case "internship":
      return "internship";
    case "freelance":
      return "freelance";
    default:
      return "full_time";
  }
}

// Map backend work mode to frontend
export function mapWorkModeToFrontend(
  w?: string
): "remote" | "hybrid" | "on-site" {
  if (!w) return "remote";
  const lower = w.toLowerCase();
  if (lower.includes("hybrid")) return "hybrid";
  if (lower.includes("onsite") || lower.includes("on-site")) return "on-site";
  return "remote";
}

// Convert Backend Job Document into Frontend Job Shape
export function backendJobToFrontend(b: BackendJob): Job {
  const companyName =
    b.employerProfile?.companyName ||
    `${b.employer?.firstName || ""} ${b.employer?.lastName || ""}`.trim() ||
    "Employer";

  const companyLogo =
    b.employerProfile?.companyLogo ||
    b.employerProfile?.logo ||
    "";

  const locationStr =
    b.workMode === "remote"
      ? "Remote"
      : b.location && (b.location.city || b.location.country)
      ? [b.location.city, b.location.country].filter(Boolean).join(", ")
      : "Not specified";

  let salaryStr = "Not specified";
  if (b.salary && (b.salary.min || b.salary.max)) {
    const curr =
      b.salary.currency === "USD"
        ? "$"
        : b.salary.currency === "EUR"
        ? "€"
        : `${b.salary.currency || "ETB"} `;
    const periodSuffix = b.salary.period ? ` / ${b.salary.period}` : "";
    if (b.salary.min && b.salary.max) {
      salaryStr = `${curr}${b.salary.min.toLocaleString()} – ${curr}${b.salary.max.toLocaleString()}${periodSuffix}`;
    } else if (b.salary.min) {
      salaryStr = `From ${curr}${b.salary.min.toLocaleString()}${periodSuffix}`;
    } else if (b.salary.max) {
      salaryStr = `Up to ${curr}${b.salary.max.toLocaleString()}${periodSuffix}`;
    }
  }

  // Calculate relative posted time
  let postedStr = "Recent";
  if (b.createdAt) {
    const diffHours = Math.floor(
      (Date.now() - new Date(b.createdAt).getTime()) / (1000 * 60 * 60)
    );
    if (diffHours < 1) postedStr = "Just now";
    else if (diffHours < 24) postedStr = `${diffHours}h ago`;
    else postedStr = `${Math.floor(diffHours / 24)}d ago`;
  }

  return {
    id: b._id,
    status: b.status,
    approvalStatus: b.approvalStatus,
    approvalDecisionReason: b.approvalDecisionReason,
    autoCloseAt: b.autoCloseAt,
    employerId: b.employer?._id || b.employerId,
    applicationDeadline: b.applicationDeadline || null,
    title: b.title,
    company: companyName,
    companyLogo,
    location: locationStr,
    type: mapEmploymentTypeToFrontend(b.employmentType),
    workMode: mapWorkModeToFrontend(b.workMode),
    salary: salaryStr,
    posted: postedStr,
    match: 0,
    skills: b.skills || [],
    description: b.description || "",
    companyDescription: b.employerProfile?.companyDescription,
    companyWebsite: b.employerProfile?.website,
    requirements: b.requirements || [],
    responsibilities: b.responsibilities || [],
    benefits: b.benefits || [],
    experienceLevel: b.experienceLevel || "Not specified",
    industry: b.employerProfile?.industry || "Not specified",
    applicants: b.applicationCount || 0,
    views: b.viewCount || 0,
  };
}

export const jobApi = {
  /**
   * Search / list all jobs with optional filters
   * GET /api/v1/jobs
   */
  async searchJobs(params: JobSearchParams = {}): Promise<{ jobs: Job[]; meta?: JobSearchMeta; rawJobs?: BackendJob[] }> {
    const cleanParams: Record<string, string | number> = {};
    if (params.keyword) cleanParams.keyword = params.keyword.trim();
    if (params.location) cleanParams.location = params.location.trim();
    if (params.employmentType) cleanParams.employmentType = params.employmentType;
    if (params.workMode) cleanParams.workMode = params.workMode;
    if (params.experienceLevel) cleanParams.experienceLevel = params.experienceLevel;
    if (params.skills) cleanParams.skills = params.skills;
    if (params.employer) cleanParams.employer = params.employer;
    if (params.status) cleanParams.status = params.status;
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;
    if (params.sortBy) cleanParams.sortBy = params.sortBy;

    const response = await authClient.get<{ statusCode: number; message: string; data: BackendJob[]; meta?: JobSearchMeta }>(
      "/jobs",
      { params: cleanParams }
    );

    const rawList = response.data?.data || [];
    const mapped = rawList.map(backendJobToFrontend);
    return {
      jobs: mapped,
      meta: response.data?.meta,
      rawJobs: rawList,
    };
  },

  async getMyJobs(params: { page?: number; limit?: number; status?: string } = {}): Promise<{ jobs: BackendJob[]; meta?: JobSearchMeta }> {
    const response = await authClient.get<{ statusCode: number; message: string; data: BackendJob[]; meta?: JobSearchMeta }>(
      "/jobs/mine",
      { params }
    );
    return {
      jobs: response.data?.data || [],
      meta: response.data?.meta,
    };
  },

  async createJobReviewRequest(
    jobId: string,
    reason: string
  ): Promise<{ success: boolean; data: { job: BackendJob } }> {
    const response = await authClient.post<{ success: boolean; data: { job: BackendJob } }>(
      `/jobs/${jobId}/review-request`,
      { reason }
    );
    return response.data;
  },

  /**
   * Get single job by ID
   * GET /api/v1/jobs/:jobId
   */
  async getJobById(jobId: string): Promise<Job> {
    const response = await authClient.get<{ statusCode: number; message: string; data: { job: BackendJob } }>(
      `/jobs/${jobId}`
    );
    return backendJobToFrontend(response.data.data.job);
  },

  /**
   * Post a new job (Employer only)
   * POST /api/v1/jobs
   */
  async createJob(payload: CreateJobPayload): Promise<Job> {
    const response = await authClient.post<{ statusCode: number; message: string; data: { job: BackendJob } }>(
      "/jobs",
      payload
    );
    return backendJobToFrontend(response.data.data.job);
  },

  /**
   * Update an existing job (Employer only)
   * PATCH /api/v1/jobs/:jobId
   */
  async updateJob(jobId: string, payload: UpdateJobPayload): Promise<Job> {
    const response = await authClient.patch<{ statusCode: number; message: string; data: { job: BackendJob } }>(
      `/jobs/${jobId}`
      , payload
    );
    return backendJobToFrontend(response.data.data.job);
  },

  /**
   * Delete job posting (Employer only)
   * DELETE /api/v1/jobs/:jobId
   */
  async deleteJob(jobId: string): Promise<{ message: string }> {
    const response = await authClient.delete<{ statusCode: number; message: string }>(
      `/jobs/${jobId}`
    );
    return { message: response.data?.message || "Job deleted successfully." };
  },

  /**
   * Change job lifecycle status (draft, open, closed, filled, archived)
   * PATCH /api/v1/jobs/:jobId/status
   */
  async changeJobStatus(
    jobId: string,
    status: "draft" | "open" | "closed" | "filled" | "archived"
  ): Promise<Job> {
    const response = await authClient.patch<{ statusCode: number; message: string; data: { job: BackendJob } }>(
      `/jobs/${jobId}/status`,
      { status }
    );
    return backendJobToFrontend(response.data.data.job);
  },

  /**
   * Get applications submitted for a job (Employer only)
   * GET /api/v1/jobs/:jobId/applications
   */
  async getEmployerApplications(jobId: string): Promise<BackendApplication[]> {
    const response = await authClient.get<{ statusCode: number; message: string; data: BackendApplication[] }>(
      `/jobs/${jobId}/applications`
    );
    return response.data?.data || [];
  },
};

export default jobApi;
