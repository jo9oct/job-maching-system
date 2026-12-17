import { authClient } from "./authApi";
import type { Application } from "./mockData";

export interface ApplicationPaginationMeta {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

export interface BackendApplication {
  _id: string;
  job?: {
    _id: string;
    title?: string;
    status?: string;
    location?: string | {
      city?: string;
      country?: string;
      address?: string;
    };
    employmentType?: string;
    workMode?: string;
    salary?: {
      min?: number;
      max?: number;
      currency?: string;
      period?: string;
    };
    applicationDeadline?: string;
    employer?: {
      _id: string;
      firstName?: string;
      lastName?: string;
      avatarUrl?: string;
    };
    employerProfile?: {
      _id: string;
      companyName?: string;
      industry?: string;
      logo?: string;
      companyLogo?: string;
      website?: string;
    };
  };
  jobId?: string;
  applicant?: {
    _id: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    avatarUrl?: string;
    profileImage?: string;
    role?: string;
  };
  applicantId?: string;
  employer?: string | {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
  };
  employerId?: string;
  resumeUrl?: string;
  resumePublicId?: string;
  resume?: {
    fileName?: string;
    originalName?: string;
    mimeType?: string;
    size?: number;
    text?: string;
    extractedText?: string;
  };
  coverLetter?: string;
  status:
    | "submitted"
    | "reviewing"
    | "shortlisted"
    | "interview"
    | "accepted"
    | "offered"
    | "hired"
    | "rejected"
    | "withdrawn";
  aiScreening?: {
    score?: number;
    summary?: string;
    matchedSkills?: string[];
    missingSkills?: string[];
    processedAt?: string;
  };
  notes?: string;
  employerNotes?: string;
  interviewAt?: string;
  createdAt?: string;
  updatedAt?: string;
}

export function mapBackendStatusToFrontend(
  backendStatus: string
): Application["status"] {
  switch (backendStatus?.toLowerCase()) {
    case "submitted":
      return "Pending";
    case "reviewing":
    case "shortlisted":
      return "Reviewing";
    case "interview":
      return "Interview";
    case "accepted":
    case "offered":
    case "hired":
      return "Accepted";
    case "rejected":
    case "withdrawn":
      return "Rejected";
    default:
      return "Pending";
  }
}

export function mapFrontendStatusToBackend(
  frontendStatus: Application["status"]
): "submitted" | "reviewing" | "interview" | "accepted" | "rejected" {
  switch (frontendStatus) {
    case "Pending":
      return "submitted";
    case "Reviewing":
      return "reviewing";
    case "Interview":
      return "interview";
    case "Accepted":
      return "accepted";
    case "Rejected":
      return "rejected";
    default:
      return "submitted";
  }
}

export function backendApplicationToFrontend(b: BackendApplication): Application {
  const companyName =
    b.job?.employerProfile?.companyName ||
    `${b.job?.employer?.firstName || ""} ${b.job?.employer?.lastName || ""}`.trim() ||
    "Acme Technologies";

  const companyLogo =
    b.job?.employerProfile?.logo ||
    b.job?.employerProfile?.companyLogo ||
    `https://api.dicebear.com/7.x/shapes/svg?seed=${encodeURIComponent(companyName)}&backgroundColor=f59e0b`;

  const candidateName = b.applicant
    ? `${b.applicant.firstName || ""} ${b.applicant.lastName || ""}`.trim() || "Candidate"
    : "Candidate";

  const candidateAvatar =
    b.applicant?.avatarUrl ||
    b.applicant?.profileImage ||
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(candidateName)}`;

  let appliedDateStr = "Recent";
  if (b.createdAt) {
    try {
      appliedDateStr = new Date(b.createdAt).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    } catch {
      appliedDateStr = "Recent";
    }
  }

  return {
    id: b._id,
    candidateId: b.applicant?._id || b.applicantId,
    jobId: b.job?._id || b.jobId || "",
    jobTitle: b.job?.title || "Job Listing",
    company: companyName,
    companyLogo,
    appliedDate: appliedDateStr,
    status: mapBackendStatusToFrontend(b.status),
    withdrawn: b.status === "withdrawn",
    candidateName,
    candidateAvatar,
    candidateRole: "Software Engineer",
    matchScore: b.aiScreening?.score || 90,
    resumeUrl: b.resumeUrl || undefined,
    hasReadableResume: Boolean(b.resume?.extractedText?.trim() || b.resume?.text?.trim()),
    aiScreening: b.aiScreening,
    coverLetter: b.coverLetter || undefined,
    notes: b.employerNotes || b.notes || undefined,
  };
}

export const applicationApi = {
  /**
   * Get applications submitted by current job seeker
   * GET /api/v1/applications/my
   */
  async getMyApplications(params: {
    status?: string;
    job?: string;
    page?: number;
    limit?: number;
    sortOrder?: "asc" | "desc";
  } = {}): Promise<{
    applications: Application[];
    meta?: ApplicationPaginationMeta;
    rawApplications: BackendApplication[];
  }> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: BackendApplication[];
      meta: ApplicationPaginationMeta;
    }>("/applications/my", { params });

    const rawList = response.data?.data || [];
    const mapped = rawList.map(backendApplicationToFrontend);

    return {
      applications: mapped,
      meta: response.data?.meta,
      rawApplications: rawList,
    };
  },

  /**
   * Get applications received by employer
   * GET /api/v1/applications/received
   */
  async getEmployerApplications(params: {
    status?: string;
    job?: string;
    page?: number;
    limit?: number;
    sortOrder?: "asc" | "desc";
  } = {}): Promise<{
    applications: Application[];
    meta?: ApplicationPaginationMeta;
    rawApplications: BackendApplication[];
  }> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: BackendApplication[];
      meta: ApplicationPaginationMeta;
    }>("/applications/received", { params });

    const rawList = response.data?.data || [];
    const mapped = rawList.map(backendApplicationToFrontend);

    return {
      applications: mapped,
      meta: response.data?.meta,
      rawApplications: rawList,
    };
  },

  /**
   * Get specific application by ID
   * GET /api/v1/applications/:applicationId
   */
  async getApplicationById(applicationId: string): Promise<Application> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: { application: BackendApplication };
    }>(`/applications/${applicationId}`);

    return backendApplicationToFrontend(response.data.data.application);
  },

  /**
   * Submit job application (Job Seeker)
   * POST /api/v1/applications/jobs/:jobId
   */
  async createApplication(
    jobId: string,
    payload: {
      coverLetter: string;
      resumeUrl?: string;
      resumePublicId?: string;
      resume?: {
        fileName?: string;
        originalName?: string;
        mimeType?: string;
        size?: number;
        text?: string;
        extractedText?: string;
      };
    }
  ): Promise<Application> {
    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: { application: BackendApplication };
    }>(`/applications/jobs/${jobId}`, payload);

    return backendApplicationToFrontend(response.data.data.application);
  },

  /**
   * Update application status (Employer)
   * PATCH /api/v1/applications/:applicationId/status
   */
  async updateApplicationStatus(
    applicationId: string,
    payload: {
      status: string;
      employerNotes?: string;
      notes?: string;
      interviewAt?: string;
    }
  ): Promise<Application> {
    const response = await authClient.patch<{
      statusCode: number;
      message: string;
      data: { application: BackendApplication };
    }>(`/applications/${applicationId}/status`, payload);

    return backendApplicationToFrontend(response.data.data.application);
  },

  /**
   * Withdraw application (Job Seeker)
   * PATCH /api/v1/applications/:applicationId/withdraw
   */
  async withdrawApplication(
    applicationId: string,
    _reason?: string
  ): Promise<Application> {
    const response = await authClient.patch<{
      statusCode: number;
      message: string;
      data: { application: BackendApplication };
    }>(`/applications/${applicationId}/withdraw`);

    return backendApplicationToFrontend(response.data.data.application);
  },

  /**
   * Get applications for a specific job (Employer)
   * GET /api/v1/jobs/:jobId/applications
   */
  async getJobApplications(jobId: string): Promise<{
    applications: Application[];
    meta?: ApplicationPaginationMeta;
    rawApplications: BackendApplication[];
  }> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: BackendApplication[];
      meta: ApplicationPaginationMeta;
    }>(`/jobs/${jobId}/applications`);

    const rawList = response.data?.data || [];
    const mapped = rawList.map(backendApplicationToFrontend);

    return {
      applications: mapped,
      meta: response.data?.meta,
      rawApplications: rawList,
    };
  },
};

export default applicationApi;
