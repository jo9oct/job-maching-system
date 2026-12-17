import { authClient } from "./authApi";

export type FeedbackCategory =
  | "feature_suggestion"
  | "bug_report"
  | "user_experience"
  | "general_suggestion";

export type FeedbackStatus = "pending" | "under_review" | "resolved" | "rejected";

export interface FeedbackSubmission {
  category: FeedbackCategory;
  subject: string;
  message: string;
  name?: string;
  email?: string;
  website?: string;
}

export interface FeedbackUser {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
}

export interface FeedbackItem {
  _id: string;
  submitterId?: string | FeedbackUser | null;
  submitterName?: string;
  contactEmail?: string | null;
  category: FeedbackCategory;
  subject: string;
  message: string;
  status: FeedbackStatus;
  adminResponse?: string;
  respondedBy?: FeedbackUser | null;
  respondedAt?: string | null;
  statusUpdatedBy?: FeedbackUser | null;
  statusUpdatedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface FeedbackListResponse {
  success: boolean;
  message: string;
  data: FeedbackItem[];
  meta: FeedbackPagination;
}

export const feedbackApi = {
  async submit(payload: FeedbackSubmission): Promise<{ success: boolean; message: string }> {
    const response = await authClient.post<{ success: boolean; message: string }>("/feedback", payload);
    return response.data;
  },

  async listMine(params: { page?: number; limit?: number } = {}): Promise<FeedbackListResponse> {
    const response = await authClient.get<FeedbackListResponse>("/feedback/mine", { params });
    return response.data;
  },

  async listAdmin(params: {
    page?: number;
    limit?: number;
    category?: FeedbackCategory;
    status?: FeedbackStatus;
  } = {}): Promise<FeedbackListResponse> {
    const response = await authClient.get<FeedbackListResponse>("/feedback/admin", { params });
    return response.data;
  },

  async updateAdmin(
    feedbackId: string,
    payload: { status: FeedbackStatus; adminResponse: string },
  ): Promise<{ success: boolean; message: string; data: FeedbackItem }> {
    const response = await authClient.patch<{ success: boolean; message: string; data: FeedbackItem }>(
      `/feedback/admin/${encodeURIComponent(feedbackId)}`,
      payload,
    );
    return response.data;
  },
};

export default feedbackApi;
