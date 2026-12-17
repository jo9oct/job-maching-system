import { authClient } from "./authApi";
import type { Notification } from "./mockData";

export interface NotificationSender {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  profilePicture?: string | null;
  avatar?: string | null;
  role?: string;
  headline?: string;
  company?: string;
}

export interface BackendNotification {
  _id: string;
  id?: string;
  recipientId: string;
  user?: string;
  senderId?: string | NotificationSender | null;
  type: string;
  title: string;
  message: string;
  resourceType?: string | null;
  resourceId?: string | null;
  data?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  readAt?: string | null;
  expiresAt?: string | null;
  isRead?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateNotificationPayload {
  recipientId?: string;
  type: string;
  title: string;
  message: string;
  resourceType?: string | null;
  resourceId?: string | null;
  data?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface NotificationPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface NotificationQueryParams {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
}

function formatTimeAgo(isoString?: string): string {
  if (!isoString) return "just now";
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays > 7) return date.toLocaleDateString([], { month: "short", day: "numeric" });
  if (diffDays > 0) return `${diffDays}d ago`;
  if (diffHours > 0) return `${diffHours}h ago`;
  if (diffMin > 0) return `${diffMin}m ago`;
  return "just now";
}

export function backendNotificationToFrontend(n: BackendNotification): Notification {
  let frontendType: Notification["type"] = "match";
  const t = (n.type || "").toLowerCase();

  if (t.includes("message")) frontendType = "message";
  else if (t.includes("application")) frontendType = "application";
  else if (t.includes("interview")) frontendType = "interview";
  else if (t.includes("connection")) frontendType = "connection";
  else if (t.includes("job") || t.includes("match") || t.includes("recommendation")) frontendType = "match";

  const isRead = Boolean(n.readAt || n.isRead);

  return {
    id: n._id,
    type: frontendType,
    title: n.title,
    description: n.message,
    time: formatTimeAgo(n.createdAt),
    read: isRead,
    rawType: n.type,
    resourceType: n.resourceType,
    resourceId: n.resourceId,
    data: n.data || n.metadata,
    createdAt: n.createdAt,
  };
}

export const notificationApi = {
  /**
   * 1. Get notifications list (paginated, unreadOnly filter)
   * GET /api/v1/notifications
   */
  async getNotifications(params: NotificationQueryParams = {}): Promise<{
    success: boolean;
    data: BackendNotification[];
    meta?: NotificationPagination;
    message: string;
  }> {
    const res = await authClient.get("/notifications", { params });
    return res.data;
  },

  /**
   * 2. Get unread notification count
   * GET /api/v1/notifications/unread-count
   */
  async getUnreadCount(): Promise<{
    success: boolean;
    data: { unreadCount: number };
    message: string;
  }> {
    const res = await authClient.get("/notifications/unread-count");
    return res.data;
  },

  /**
   * 3. Get single notification by ID
   * GET /api/v1/notifications/:notificationId
   */
  async getNotification(notificationId: string): Promise<{
    success: boolean;
    data: BackendNotification;
    message: string;
  }> {
    const res = await authClient.get(`/notifications/${notificationId}`);
    return res.data;
  },

  /**
   * 4. Create notification
   * POST /api/v1/notifications
   */
  async createNotification(payload: CreateNotificationPayload): Promise<{
    success: boolean;
    data: BackendNotification;
    message: string;
  }> {
    const res = await authClient.post("/notifications", payload);
    return res.data;
  },

  /**
   * 5. Mark single notification as read
   * PATCH /api/v1/notifications/:notificationId/read
   */
  async markAsRead(notificationId: string): Promise<{
    success: boolean;
    data: BackendNotification;
    message: string;
  }> {
    const res = await authClient.patch(`/notifications/${notificationId}/read`);
    return res.data;
  },

  /**
   * 6. Mark all notifications as read
   * PATCH /api/v1/notifications/read-all
   */
  async markAllAsRead(): Promise<{
    success: boolean;
    data: unknown;
    message: string;
  }> {
    const res = await authClient.patch("/notifications/read-all");
    return res.data;
  },

  /**
   * 7. Delete notification
   * DELETE /api/v1/notifications/:notificationId
   */
  async deleteNotification(notificationId: string): Promise<{
    success: boolean;
    data: null;
    message: string;
  }> {
    const res = await authClient.delete(`/notifications/${notificationId}`);
    return res.data;
  },
};

export default notificationApi;
