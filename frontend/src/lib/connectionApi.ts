import { authClient } from "./authApi";

export interface ConnectionUser {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  profilePicture?: string | null;
  avatar?: string | null;
  headline?: string;
  company?: string;
}

export interface BackendConnection {
  _id: string;
  requesterId: string | ConnectionUser;
  recipientId: string | ConnectionUser;
  requester?: ConnectionUser;
  recipient?: ConnectionUser;
  status: "pending" | "accepted" | "rejected" | "cancelled" | "blocked";
  acceptedAt?: string | null;
  rejectedAt?: string | null;
  cancelledAt?: string | null;
  blockedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  id?: string;
}

export interface ConnectionStatusResult {
  status: "accepted" | "pending" | "none" | "rejected" | "cancelled" | "blocked";
  connected: boolean;
  connection: BackendConnection | null;
}

export interface ConnectionPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ConnectionsQueryParams {
  status?: "pending" | "accepted" | "rejected" | "cancelled" | "blocked";
  type?: "sent" | "received" | "all";
  page?: number;
  limit?: number;
}

export interface ConnectionRecommendation {
  userId: string;
  firstName: string;
  lastName: string;
  role: string;
  roles: Array<"job_seeker" | "employer">;
  profileImage: string | null;
  headline: string;
  company: string;
  location: { city?: string; country?: string } | string | null;
  mutualConnections: number;
  sharedSkills: string[];
}

export interface ConnectionRecommendationsPage {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const connectionApi = {
  /**
   * 1. Get current user's connections (with optional status & type filter, pagination)
   * GET /api/v1/connections
   */
  async getMyConnections(params: ConnectionsQueryParams = {}): Promise<{
    success: boolean;
    data: { connections: BackendConnection[] };
    meta?: { pagination: ConnectionPagination };
    message: string;
  }> {
    const res = await authClient.get("/connections", { params });
    return res.data;
  },

  async getRecommendations(params: { page?: number; limit?: number } = {}): Promise<{
    success: boolean;
    data: { recommendations: ConnectionRecommendation[] };
    meta: { pagination: ConnectionRecommendationsPage };
    message: string;
  }> {
    const res = await authClient.get("/connections/recommendations", { params });
    return res.data;
  },

  async dismissRecommendation(userId: string): Promise<{
    success: boolean;
    data: { dismissedUserId: string };
    message: string;
  }> {
    const res = await authClient.post(`/connections/recommendations/${userId}/dismiss`);
    return res.data;
  },

  /**
   * 2. Send a connection request to target user
   * POST /api/v1/connections
   */
  async sendRequest(recipientId: string): Promise<{
    success: boolean;
    data: { connection: BackendConnection };
    message: string;
  }> {
    const res = await authClient.post("/connections", { recipientId });
    return res.data;
  },

  /**
   * 3. Check connection status between current user and target user
   * GET /api/v1/connections/status/:userId
   */
  async getConnectionStatus(userId: string): Promise<{
    success: boolean;
    data: ConnectionStatusResult;
    message: string;
  }> {
    const res = await authClient.get(`/connections/status/${userId}`);
    return res.data;
  },

  /**
   * 4. Get connection by connection ID
   * GET /api/v1/connections/:connectionId
   */
  async getConnection(connectionId: string): Promise<{
    success: boolean;
    data: { connection: BackendConnection };
    message: string;
  }> {
    const res = await authClient.get(`/connections/${connectionId}`);
    return res.data;
  },

  /**
   * 5. Accept pending connection request
   * PATCH /api/v1/connections/:connectionId/accept
   */
  async acceptRequest(connectionId: string): Promise<{
    success: boolean;
    data: { connection: BackendConnection };
    message: string;
  }> {
    const res = await authClient.patch(`/connections/${connectionId}/accept`);
    return res.data;
  },

  /**
   * 6. Reject pending connection request
   * PATCH /api/v1/connections/:connectionId/reject
   */
  async rejectRequest(connectionId: string): Promise<{
    success: boolean;
    data: { connection: BackendConnection };
    message: string;
  }> {
    const res = await authClient.patch(`/connections/${connectionId}/reject`);
    return res.data;
  },

  /**
   * 7. Cancel pending connection request (sent by current user)
   * PATCH /api/v1/connections/:connectionId/cancel
   */
  async cancelRequest(connectionId: string): Promise<{
    success: boolean;
    data: { connection: BackendConnection };
    message: string;
  }> {
    const res = await authClient.patch(`/connections/${connectionId}/cancel`);
    return res.data;
  },

  /**
   * 8. Remove connection or delete connection request
   * DELETE /api/v1/connections/:connectionId
   */
  async removeConnection(connectionId: string): Promise<{
    success: boolean;
    data: { connection: BackendConnection };
    message: string;
  }> {
    const res = await authClient.delete(`/connections/${connectionId}`);
    return res.data;
  },
};

export default connectionApi;
