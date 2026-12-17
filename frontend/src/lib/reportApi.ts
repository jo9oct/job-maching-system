import { authClient } from "./authApi";
import type { ReportItem } from "./mockApi";

export interface BackendReport {
  _id: string;
  id?: string;
  reporterId?: string | { _id?: string; firstName?: string; lastName?: string; email?: string };
  reporter?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    avatar?: string;
    profilePicture?: string;
    role?: string;
  } | string;
  targetType: "user" | "job" | "application" | "post" | "comment" | "message" | "advertisement" | "other";
  type?: string;
  targetId: string;
  reason: string;
  description?: string;
  urgentSafety?: boolean;
  priority: "low" | "medium" | "normal" | "high" | "critical";
  status:
    | "pending"
    | "investigating"
    | "reviewing"
    | "resolved"
    | "rejected"
    | "dismissed";
  resolution?: string | null;
  resolvedAt?: string | null;
  reviewedBy?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
  } | string;
  reviewedAt?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface ReportPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface ReportListQuery {
  status?: string;
  targetType?: string;
  type?: string;
  priority?: string;
  page?: number;
  limit?: number;
}

export interface AdminReportCase {
  targetType: BackendReport["targetType"];
  targetId: string;
  targetTitle: string;
  companyName?: string;
  owner?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
  } | null;
  reportCount: number;
  isUrgent: boolean;
  priority: "low" | "normal" | "high" | "critical";
  reasons: string[];
  caseStatus: "pending" | "under_review" | "resolved" | "dismissed" | "mixed";
  firstReportedAt?: string;
  lastReportedAt?: string;
}

export interface AdminReportCaseDetails extends AdminReportCase {
  target?: {
    title?: string;
    description?: string;
    content?: string;
    parentPostId?: string;
    parentPostContent?: string;
    media?: Array<{
      url: string;
      type?: string;
      resourceType?: string;
      mimeType?: string | null;
    }>;
    visibility?: string;
    isBlocked?: boolean;
    blockReason?: string;
    reviewRequest?: {
      reason?: string;
      status?: "pending" | "approved" | "rejected";
      requestedAt?: string;
      decidedAt?: string;
      decisionReason?: string;
    };
    deletedAt?: string | null;
    moderationReason?: string;
    moderationStatus?: "removed" | "restored" | null;
    createdAt?: string;
    employerProfile?: { companyName?: string };
    firstName?: string;
    lastName?: string;
    userName?: string;
    email?: string;
    role?: string;
    status?: string;
    headline?: string;
    bio?: string;
    location?: string | { city?: string; country?: string };
  } | null;
  reports: BackendReport[];
  meta: ReportPagination;
}

export interface AdminReportCaseQuery {
  targetType?: string;
  reason?: string;
  minReports?: number;
  maxReports?: number;
  status?: string;
  page?: number;
  limit?: number;
}

export interface CreateReportPayload {
  targetType: "user" | "job" | "application" | "post" | "comment" | "message" | "advertisement" | "other";
  type?: string;
  targetId: string;
  reason: string;
  description?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateReportPayload {
  status?: "pending" | "investigating" | "reviewing" | "resolved" | "rejected" | "dismissed";
  priority?: "low" | "medium" | "high" | "critical";
  resolution?: string;
  metadata?: Record<string, unknown>;
}

/**
 * Adapter converting Backend Report document to frontend ReportItem
 */
export function backendReportToFrontend(b: BackendReport): ReportItem {
  let reporterName = "Anonymous Reporter";
  let reporterEmail = "user@platform.app";

  if (b.reporter && typeof b.reporter === "object") {
    const full = `${b.reporter.firstName || ""} ${b.reporter.lastName || ""}`.trim();
    reporterName = full || b.reporter.email || "Platform User";
    reporterEmail = b.reporter.email || reporterEmail;
  } else if (typeof b.metadata?.reporterName === "string") {
    reporterName = b.metadata.reporterName;
    reporterEmail = typeof b.metadata.reporterEmail === "string"
      ? b.metadata.reporterEmail
      : reporterEmail;
  }

  let statusMapped: ReportItem["status"] = "pending";
  if (b.status === "resolved") statusMapped = "resolved";
  else if (b.status === "dismissed" || b.status === "rejected") statusMapped = "dismissed";
  else if (b.status === "reviewing" || b.status === "investigating") statusMapped = "under_review";
  else statusMapped = "pending";

  const metadataTitle = b.metadata?.targetTitle ?? b.metadata?.title;
  const targetTitle = typeof metadataTitle === "string" && metadataTitle
    ? metadataTitle
    : `${b.targetType.toUpperCase()} #${(b.targetId || "").slice(-6)}`;

  let targetTypeMapped: ReportItem["targetType"] = "other";
  switch (b.targetType) {
    case "user":
    case "job":
    case "post":
    case "comment":
    case "message":
    case "advertisement":
      targetTypeMapped = b.targetType;
      break;
  }

  let resolvedActionMapped: ReportItem["resolvedAction"] = undefined;
  if (b.status === "resolved") {
    const action = b.metadata?.action;
    resolvedActionMapped =
      action === "warn" || action === "delete_content" || action === "ban_user" || action === "dismiss"
        ? action
        : "warn";
  } else if (b.status === "dismissed" || b.status === "rejected") {
    resolvedActionMapped = "dismiss";
  }

  return {
    id: b._id || b.id || `rep_${Date.now()}`,
    targetType: targetTypeMapped,
    targetId: b.targetId,
    targetTitle,
    reason: b.reason,
    urgentSafety: b.urgentSafety,
    description: b.description || "",
    reporterName,
    reporterEmail,
    status: statusMapped,
    createdAt: b.createdAt || new Date().toISOString(),
    resolvedAt: b.resolvedAt || undefined,
    resolutionNotes: b.resolution || undefined,
    resolvedAction: resolvedActionMapped,
  };
}

export const reportApi = {
  /**
   * 1. Create a new incident report
   * POST /api/v1/reports
   */
  async createReport(payload: CreateReportPayload): Promise<{
    success: boolean;
    data: BackendReport;
    message: string;
  }> {
    const res = await authClient.post("/reports", {
      ...payload,
      targetType: payload.targetType || payload.type || "other",
      type: payload.type || payload.targetType || "other",
    });
    return res.data;
  },

  /**
   * 2. List current user's submitted reports
   * GET /api/v1/reports/mine
   */
  async getMyReports(query: ReportListQuery = {}): Promise<{
    success: boolean;
    data: BackendReport[];
    meta?: ReportPagination;
    message: string;
  }> {
    const res = await authClient.get("/reports/mine", { params: query });
    return res.data;
  },

  /**
   * 3. List all reports (Admins see all reports; regular users see their own)
   * GET /api/v1/reports
   */
  async getReports(query: ReportListQuery = {}): Promise<{
    success: boolean;
    data: BackendReport[];
    meta?: ReportPagination;
    message: string;
  }> {
    const res = await authClient.get("/reports", { params: query });
    return res.data;
  },

  async getAdminReportCases(query: AdminReportCaseQuery = {}): Promise<{
    success: boolean;
    data: AdminReportCase[];
    meta?: ReportPagination;
  }> {
    const res = await authClient.get("/admin/reports/cases", { params: query });
    return res.data;
  },

  async getAdminReportCase(
    targetType: string,
    targetId: string,
    query: { page?: number; limit?: number } = {}
  ): Promise<{ success: boolean; data: AdminReportCaseDetails }> {
    const res = await authClient.get(
      `/admin/reports/cases/${targetType}/${targetId}`,
      { params: query }
    );
    return res.data;
  },

  async moderateAdminReportCase(
    targetType: string,
    targetId: string,
    payload: {
      status: "under_review" | "resolved" | "dismissed";
      action?: "none" | "warn_user" | "restrict_account" | "remove_content";
      resolution?: string;
    }
  ): Promise<{ success: boolean; data: AdminReportCaseDetails }> {
    const res = await authClient.patch(
      `/admin/reports/cases/${targetType}/${targetId}`,
      payload
    );
    return res.data;
  },

  /**
   * 4. Get a single report by ID
   * GET /api/v1/reports/:id
   */
  async getReport(reportId: string): Promise<{
    success: boolean;
    data: BackendReport;
    message: string;
  }> {
    const res = await authClient.get(`/reports/${reportId}`);
    return res.data;
  },

  /**
   * 5. Update a report
   * PATCH /api/v1/reports/:id
   */
  async updateReport(reportId: string, payload: UpdateReportPayload): Promise<{
    success: boolean;
    data: BackendReport;
    message: string;
  }> {
    const res = await authClient.patch(`/reports/${reportId}`, payload);
    return res.data;
  },

  /**
   * 6. Start reviewing report (moves status to 'reviewing')
   * POST /api/v1/reports/:id/review
   */
  async startReview(reportId: string): Promise<{
    success: boolean;
    data: BackendReport;
    message: string;
  }> {
    const res = await authClient.post(`/reports/${reportId}/review`);
    return res.data;
  },

  /**
   * 7. Resolve report with formal outcome
   * POST /api/v1/reports/:id/resolve
   */
  async resolveReport(reportId: string, resolution?: string): Promise<{
    success: boolean;
    data: BackendReport;
    message: string;
  }> {
    const res = await authClient.post(`/reports/${reportId}/resolve`, { resolution });
    return res.data;
  },

  /**
   * 8. Reject report
   * POST /api/v1/reports/:id/reject
   */
  async rejectReport(reportId: string, resolution?: string): Promise<{
    success: boolean;
    data: BackendReport;
    message: string;
  }> {
    const res = await authClient.post(`/reports/${reportId}/reject`, { resolution });
    return res.data;
  },

  /**
   * 9. Dismiss report
   * POST /api/v1/reports/:id/dismiss
   */
  async dismissReport(reportId: string, resolution?: string): Promise<{
    success: boolean;
    data: BackendReport;
    message: string;
  }> {
    const res = await authClient.post(`/reports/${reportId}/dismiss`, { resolution });
    return res.data;
  },

  /**
   * 10. Delete pending report
   * DELETE /api/v1/reports/:id
   */
  async deleteReport(reportId: string): Promise<{
    success: boolean;
    data: null;
    message: string;
  }> {
    const res = await authClient.delete(`/reports/${reportId}`);
    return res.data;
  },
};

export default reportApi;
