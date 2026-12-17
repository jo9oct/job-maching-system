import { authClient } from "./authApi";
import type { AuditLogItem } from "./mockApi";
import type { BackendAdvertisement } from "./advertisementApi";

export interface AdminDashboardTotals {
  users: number;
  activeUsers?: number;
  suspendedUsers?: number;
  employers?: number;
  candidates?: number;
  reports: number;
  activeAdvertisements: number;
  jobs: number;
  activeJobs?: number;
  draftJobs?: number;
  closedJobs?: number;
  applications?: number;
  activeSubscriptions?: number;
  successfulPayments?: number;
  revenue?: number;
  auditLogs: number;
}

export interface AdminPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AdminAdvertisementScheduleItem {
  _id: string;
  title: string;
  placement: string;
  status: string;
  paymentStatus: string;
  scheduleConflict?: boolean;
  startDate: string;
  endDate: string;
  startsAt?: string;
  endsAt?: string;
}

export interface AdvertisementPlacementCapacity {
  type: "exclusive" | "shared";
  maxAds: number;
}

export interface AdminPlacementAvailability {
  placement: string;
  configured: boolean;
  capacity: AdvertisementPlacementCapacity | null;
  peakOccupancy: number | null;
  remainingCapacity: number | null;
}

export interface AdminUserItem {
  _id: string;
  firstName?: string;
  lastName?: string;
  userName?: string;
  userName?: string;
  email: string;
  role: "user" | "job_seeker" | "employer" | "admin";
  status: "active" | "inactive" | "suspended" | "deleted";
  phone?: string;
  profileImage?: string | null;
  bio?: string;
  location?: {
    city?: string;
    country?: string;
    address?: string;
  };
  emailVerified?: boolean;
  lastLogin?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminJobItem {
  _id: string;
  title: string;
  description: string;
  status: "draft" | "open" | "closed" | "filled" | "archived" | "expired";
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
  employmentType?: string;
  workMode?: string;
  experienceLevel?: string;
  employerId?: string;
  employer?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    companyName?: string;
    email?: string;
  };
  location?: {
    city?: string;
    country?: string;
  };
  salary?: {
    min?: number;
    max?: number;
    currency?: string;
  };
  applicationCount?: number;
  vacancies?: number;
  featured?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AdminMediaPost {
  _id: string;
  content: string;
  media: Array<{
    url: string;
    type?: string;
    resourceType?: string;
    mimeType?: string | null;
  }>;
  visibility: "public" | "connections" | "private";
  deletedAt?: string | null;
  moderationReason?: string;
  moderationStatus?: "removed" | "restored" | null;
  isBlocked?: boolean;
  blockReason?: string;
  blockedAt?: string | null;
  reviewRequest?: {
    reason?: string;
    status?: "pending" | "approved" | "rejected";
    requestedAt?: string;
    decidedAt?: string;
    decisionReason?: string;
  };
  createdAt: string;
  updatedAt?: string;
  reportCount: number;
  owner?: {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
  } | null;
}

export interface AdminSystemSettingItem {
  _id?: string;
  key: string;
  value: unknown;
  description?: string;
  category?: string;
  isPublic?: boolean;
  updatedBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface PlatformAdvertisement {
  _id: string;
  title: string;
  description: string;
  imageUrl?: string | null;
  targetUrl: string;
  placement: "feed" | "jobs" | "sidebar" | "homepage" | "profile" | "search" | "network" | "applications" | "notifications";
  status: "active" | "paused";
  startsAt: string;
  endsAt: string;
  impressions: number;
  clicks: number;
}

export interface PlatformAdvertisementPayload {
  title: string;
  description: string;
  imageUrl?: string | null;
  targetUrl: string;
  placement: PlatformAdvertisement["placement"];
  status?: PlatformAdvertisement["status"];
  startsAt: string;
  endsAt: string;
}

export interface AdminAuditLogRecord {
  _id: string;
  actorId?: string | {
    _id?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    role?: string;
  };
  action: string;
  resourceType: string;
  resourceId?: string | null;
  status: "success" | "failure";
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
  userAgent?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export function backendAuditLogToFrontend(record: AdminAuditLogRecord): AuditLogItem {
  let actorEmail = "system@goldhire.app";
  let actorRole = "System";

  if (record.actorId) {
    if (typeof record.actorId === "object") {
      actorEmail = record.actorId.email || record.actorId.userName || record.actorId._id || actorEmail;
      actorRole = record.actorId.role === "admin" ? "Super Admin" : record.actorId.role === "employer" ? "Employer" : "Candidate";
    } else if (typeof record.actorId === "string") {
      actorEmail = `User (${record.actorId.slice(-6)})`;
    }
  }

  const targetLabel = record.resourceId
    ? `${record.resourceType} #${record.resourceId.slice(-6)}`
    : record.resourceType || "Platform Resource";

  return {
    id: record._id,
    actor: actorEmail,
    role: actorRole,
    action: record.action,
    target: targetLabel,
    ipAddress: record.ipAddress || "Not recorded",
    status: record.status === "success" ? "SUCCESS" : "FAILED",
    timestamp: record.createdAt,
    userAgent: record.userAgent || "Web Client",
  };
}

export const adminApi = {
  // 1. Dashboard Overview Stats
  async getDashboard(): Promise<{ success: boolean; data: { totals: AdminDashboardTotals } }> {
    const res = await authClient.get("/admin/dashboard");
    return res.data;
  },

  // 2. User Management
  async listUsers(params?: {
    page?: number;
    limit?: number;
    status?: string;
    role?: string;
    search?: string;
  }): Promise<{ success: boolean; data: AdminUserItem[]; meta: AdminPaginationMeta }> {
    const res = await authClient.get("/admin/users", { params });
    return res.data;
  },

  async getUser(id: string): Promise<{ success: boolean; data: AdminUserItem }> {
    const res = await authClient.get(`/admin/users/${id}`);
    return res.data;
  },

  async updateUserStatus(
    id: string,
    status: "active" | "inactive" | "suspended" | "deleted"
  ): Promise<{ success: boolean; data: AdminUserItem }> {
    const res = await authClient.patch(`/admin/users/${id}/status`, { status });
    return res.data;
  },

  async updateUserRole(
    id: string,
    role: "user" | "job_seeker" | "employer" | "admin"
  ): Promise<{ success: boolean; data: AdminUserItem }> {
    const res = await authClient.patch(`/admin/users/${id}/role`, { role });
    return res.data;
  },

  // 3. Job Management
  async listJobs(params?: {
    page?: number;
    limit?: number;
    status?: string;
    blocked?: "blocked" | "unblocked";
    approvalStatus?: "pending" | "approved" | "rejected" | "not_required";
  }): Promise<{ success: boolean; data: AdminJobItem[]; meta: AdminPaginationMeta }> {
    const res = await authClient.get("/admin/jobs", { params });
    return res.data;
  },

  async getJob(id: string): Promise<{ success: boolean; data: AdminJobItem }> {
    const res = await authClient.get(`/admin/jobs/${id}`);
    return res.data;
  },

  async updateJobStatus(
    id: string,
    status: "draft" | "open" | "closed" | "filled" | "archived"
  ): Promise<{ success: boolean; data: AdminJobItem | null }> {
    const res = await authClient.patch(`/admin/jobs/${id}/status`, { status });
    return res.data;
  },

  async setJobBlocked(
    id: string,
    blocked: boolean,
    reason?: string
  ): Promise<{ success: boolean; data: AdminJobItem }> {
    const res = await authClient.patch(`/admin/jobs/${id}/block`, { blocked, reason });
    return res.data;
  },

  async decideJobReview(
    id: string,
    decision: "approve" | "reject",
    decisionReason?: string
  ): Promise<{ success: boolean; data: AdminJobItem }> {
    const res = await authClient.patch(`/admin/jobs/${id}/review`, { decision, decisionReason });
    return res.data;
  },

  async decideJobApproval(
    id: string,
    decision: "approve" | "reject",
    decisionReason?: string
  ): Promise<{ success: boolean; data: AdminJobItem }> {
    const res = await authClient.patch(`/admin/jobs/${id}/approval`, { decision, decisionReason });
    return res.data;
  },

  async listMediaPosts(params?: {
    page?: number;
    limit?: number;
    status?: "active" | "blocked" | "review" | "removed";
    search?: string;
  }): Promise<{ success: boolean; data: AdminMediaPost[]; meta: AdminPaginationMeta }> {
    const res = await authClient.get("/admin/media/posts", { params });
    return res.data;
  },

  async setMediaPostRemoved(
    id: string,
    removed: boolean,
    reason?: string,
  ): Promise<{ success: boolean; data: AdminMediaPost }> {
    const res = await authClient.patch(`/admin/media/posts/${id}/moderation`, { removed, reason });
    return res.data;
  },

  async setMediaPostBlocked(
    id: string,
    blocked: boolean,
    reason?: string,
  ): Promise<{ success: boolean; data: AdminMediaPost }> {
    const res = await authClient.patch(`/admin/media/posts/${id}/block`, { blocked, reason });
    return res.data;
  },

  async decideMediaPostReview(
    id: string,
    decision: "approve" | "reject",
    decisionReason?: string,
  ): Promise<{ success: boolean; data: AdminMediaPost }> {
    const res = await authClient.patch(`/admin/media/posts/${id}/review`, { decision, decisionReason });
    return res.data;
  },

  // 4. Advertisements Moderation
  async activateAdvertisement(id: string): Promise<{ success: boolean; data: BackendAdvertisement }> {
    const res = await authClient.post(`/admin/advertisements/${id}/activate`);
    return res.data;
  },

  async rejectAdvertisement(id: string): Promise<{ success: boolean; data: BackendAdvertisement }> {
    const res = await authClient.post(`/admin/advertisements/${id}/reject`);
    return res.data;
  },

  async rescheduleAdvertisement(id: string, startDate: string): Promise<{ success: boolean; data: BackendAdvertisement }> {
    const res = await authClient.patch(`/admin/advertisements/${id}/schedule`, { startDate });
    return res.data;
  },

  async listAdvertisementSchedule(params: {
    startDate: string;
    endDate: string;
  }): Promise<{
    success: boolean;
    data: AdminAdvertisementScheduleItem[];
    meta?: { placements?: AdminPlacementAvailability[] };
  }> {
    const res = await authClient.get("/admin/advertisements/schedule", { params });
    return res.data;
  },

  async listAdvertisements(params?: {
    page?: number;
    limit?: number;
    status?: string;
    placement?: string;
  }): Promise<{ success: boolean; data: BackendAdvertisement[]; meta: AdminPaginationMeta }> {
    const res = await authClient.get("/admin/advertisements", { params });
    return res.data;
  },

  async getAdvertisementPricing(): Promise<{
    prices: Record<string, Record<string, number>> | null;
    capacities: Record<string, AdvertisementPlacementCapacity> | null;
    proDiscountPercent: number;
    currency: string;
    packageDays: number[];
    placements: string[];
  }> {
    const res = await authClient.get("/admin/advertisements/pricing");
    return res.data.data;
  },

  async saveAdvertisementPricing(
    prices: Record<string, Record<string, number>>,
    capacities: Record<string, AdvertisementPlacementCapacity>,
    proDiscountPercent: number,
  ): Promise<{
    prices: Record<string, Record<string, number>> | null;
    capacities: Record<string, AdvertisementPlacementCapacity> | null;
    proDiscountPercent: number;
    currency: string;
    packageDays: number[];
    placements: string[];
  }> {
    const res = await authClient.put("/admin/advertisements/pricing", {
      prices,
      capacities,
      proDiscountPercent,
    });
    return res.data.data;
  },

  async listPlatformAdvertisements(): Promise<{ success: boolean; data: PlatformAdvertisement[] }> {
    const res = await authClient.get("/admin/platform-advertisements");
    return res.data;
  },

  async createPlatformAdvertisement(payload: PlatformAdvertisementPayload): Promise<{ success: boolean; data: PlatformAdvertisement }> {
    const res = await authClient.post("/admin/platform-advertisements", payload);
    return res.data;
  },

  async updatePlatformAdvertisement(id: string, payload: Partial<PlatformAdvertisementPayload>): Promise<{ success: boolean; data: PlatformAdvertisement }> {
    const res = await authClient.patch(`/admin/platform-advertisements/${id}`, payload);
    return res.data;
  },

  async deletePlatformAdvertisement(id: string): Promise<{ success: boolean }> {
    const res = await authClient.delete(`/admin/platform-advertisements/${id}`);
    return res.data;
  },

  // 5. Audit Logs
  async listAuditLogs(params?: {
    page?: number;
    limit?: number;
    action?: string;
    resource?: string;
    resourceType?: string;
    user?: string;
    actorId?: string;
    status?: "success" | "failure";
    search?: string;
  }): Promise<{ success: boolean; data: AdminAuditLogRecord[]; meta: AdminPaginationMeta }> {
    const res = await authClient.get("/admin/audit-logs", { params });
    return res.data;
  },

  async getMyAuditLogs(params?: {
    page?: number;
    limit?: number;
  }): Promise<{ success: boolean; data: AdminAuditLogRecord[]; meta?: AdminPaginationMeta }> {
    const res = await authClient.get("/audit-logs/mine", { params });
    return res.data;
  },

  async getAuditLog(id: string): Promise<{ success: boolean; data: AdminAuditLogRecord }> {
    const res = await authClient.get(`/audit-logs/${id}`);
    return res.data;
  },

  async createAuditLog(payload: {
    action: string;
    resourceType?: string;
    resource?: string;
    resourceId?: string;
    status?: "success" | "failure";
    metadata?: Record<string, unknown>;
  }): Promise<{ success: boolean; data: AdminAuditLogRecord }> {
    const res = await authClient.post("/audit-logs", payload);
    return res.data;
  },

  async deleteAuditLog(id: string): Promise<{ success: boolean; data: { id: string; deleted: boolean } }> {
    const res = await authClient.delete(`/audit-logs/${id}`);
    return res.data;
  },

  async getAuditLogStats(): Promise<{
    success: boolean;
    data: {
      total: number;
      success: number;
      failure: number;
      topActions: Array<{ _id: string; count: number }>;
    };
  }> {
    const res = await authClient.get("/audit-logs/stats");
    return res.data;
  },

  // 6. System Settings
  async listSystemSettings(params?: {
    page?: number;
    limit?: number;
  }): Promise<{ success: boolean; data: AdminSystemSettingItem[]; meta: AdminPaginationMeta }> {
    const res = await authClient.get("/admin/settings", { params });
    return res.data;
  },

  async getSystemSetting(key: string): Promise<{ success: boolean; data: AdminSystemSettingItem }> {
    const res = await authClient.get(`/admin/settings/${encodeURIComponent(key)}`);
    return res.data;
  },

  async createSystemSetting(payload: {
    key: string;
    value: unknown;
    description?: string;
    category?: string;
    isPublic?: boolean;
  }): Promise<{ success: boolean; data: AdminSystemSettingItem }> {
    const res = await authClient.post("/admin/settings", payload);
    return res.data;
  },

  async updateSystemSetting(
    key: string,
    payload: {
      value: unknown;
      description?: string;
      category?: string;
      isPublic?: boolean;
    }
  ): Promise<{ success: boolean; data: AdminSystemSettingItem }> {
    const res = await authClient.patch(`/admin/settings/${encodeURIComponent(key)}`, payload);
    return res.data;
  },

  async saveSystemSetting(
    key: string,
    payload: {
      value: unknown;
      description?: string;
      category?: string;
      isPublic?: boolean;
    }
  ): Promise<{ success: boolean; data: AdminSystemSettingItem }> {
    const res = await authClient.put(`/admin/settings/${encodeURIComponent(key)}`, payload);
    return res.data;
  },

  async deleteSystemSetting(key: string): Promise<{ success: boolean; data: { deleted: boolean; key: string } }> {
    const res = await authClient.delete(`/admin/settings/${encodeURIComponent(key)}`);
    return res.data;
  },
};
