import { authClient } from "./authApi";
import type { AuditLogItem } from "./mockApi";
export type { AuditLogItem } from "./mockApi";

export interface BackendAuditActor {
  _id?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  userName?: string;
  role?: string;
  profileImage?: string | null;
}

export interface BackendAuditLog {
  _id: string;
  actorId?: BackendAuditActor | string | null;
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

export interface AuditLogPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AuditLogListQuery {
  page?: number;
  limit?: number;
  action?: string;
  resourceType?: string;
  resource?: string;
  actorId?: string;
  user?: string;
  status?: "success" | "failure";
  search?: string;
  startDate?: string;
  endDate?: string;
}

export interface CreateAuditLogPayload {
  action: string;
  resourceType?: string;
  resource?: string;
  resourceId?: string | null;
  status?: "success" | "failure";
  metadata?: Record<string, unknown>;
}

export interface AuditLogStats {
  total: number;
  success: number;
  failure: number;
  topActions: Array<{ _id: string; count: number }>;
}

export function backendAuditLogToFrontend(record: BackendAuditLog): AuditLogItem {
  let actorEmail = "system@goldhire.app";
  let actorRole = "System";

  if (record.actorId) {
    if (typeof record.actorId === "object") {
      actorEmail =
        record.actorId.email ||
        record.actorId.userName ||
        (record.actorId.firstName
          ? `${record.actorId.firstName} ${record.actorId.lastName || ""}`.trim()
          : record.actorId._id) ||
        actorEmail;
      actorRole =
        record.actorId.role === "admin"
          ? "Super Admin"
          : record.actorId.role === "employer"
          ? "Employer"
          : "Candidate";
    } else if (typeof record.actorId === "string") {
      actorEmail = `User (#${record.actorId.slice(-6)})`;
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

export const auditLogApi = {
  // 1. Get authenticated user's own audit logs (/audit-logs/mine)
  async getMyAuditLogs(params?: AuditLogListQuery): Promise<{
    success: boolean;
    data: BackendAuditLog[];
    meta?: AuditLogPaginationMeta;
  }> {
    const res = await authClient.get("/audit-logs/mine", { params });
    return res.data;
  },

  // 2. Get all audit logs across platform (admin /audit-logs or /admin/audit-logs)
  async getAuditLogs(params?: AuditLogListQuery): Promise<{
    success: boolean;
    data: BackendAuditLog[];
    meta: AuditLogPaginationMeta;
  }> {
    const res = await authClient.get("/audit-logs", { params });
    return res.data;
  },

  // 3. Get single audit log details by ID (/audit-logs/:id)
  async getAuditLog(id: string): Promise<{ success: boolean; data: BackendAuditLog }> {
    const res = await authClient.get(`/audit-logs/${id}`);
    return res.data;
  },

  // 4. Record new audit log event (/audit-logs)
  async createAuditLog(payload: CreateAuditLogPayload): Promise<{ success: boolean; data: BackendAuditLog }> {
    const res = await authClient.post("/audit-logs", payload);
    return res.data;
  },

  // 5. Get audit log statistics and top event counts (/audit-logs/stats)
  async getStats(): Promise<{ success: boolean; data: AuditLogStats }> {
    const res = await authClient.get("/audit-logs/stats");
    return res.data;
  },

  // 6. Delete audit log record (/audit-logs/:id)
  async deleteAuditLog(id: string): Promise<{ success: boolean; data: { id: string; deleted: boolean } }> {
    const res = await authClient.delete(`/audit-logs/${id}`);
    return res.data;
  },
};
