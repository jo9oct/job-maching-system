import { authClient } from "./authApi";

export interface MessageAttachment {
  url?: string | null;
  publicId?: string | null;
  name?: string | null;
  mimeType?: string | null;
  size?: number | null;
}

export interface MessageUserEntity {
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

export interface BackendMessageReply {
  _id: string;
  content: string;
  senderId: string | MessageUserEntity;
  messageType: "text" | "image" | "file" | "system";
  attachment?: MessageAttachment | null;
}

export interface BackendMessage {
  _id: string;
  conversationId?: string | null;
  senderId: string | MessageUserEntity;
  recipientId: string | MessageUserEntity;
  sender?: string | MessageUserEntity;
  recipient?: string | MessageUserEntity;
  content: string;
  messageType: "text" | "image" | "file" | "system";
  attachment?: MessageAttachment | null;
  replyTo?: string | BackendMessageReply | null;
  readAt?: string | null;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  id?: string;
}

export interface ConversationPartner {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  role?: string;
  profilePicture?: string | null;
  avatar?: string | null;
}

export interface ConversationSummary {
  partnerId: string;
  partner?: ConversationPartner;
  lastMessage: {
    _id: string;
    content: string;
    messageType: string;
    createdAt: string;
    readAt: string | null;
    senderId: string;
    recipientId: string;
  };
  unreadCount: number;
  totalMessages: number;
}

export interface SendMessagePayload {
  recipientId: string;
  content: string;
  messageType?: "text" | "image" | "file" | "system";
  attachment?: MessageAttachment | null;
  replyToId?: string;
}

export interface ConversationPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const messageApi = {
  /**
   * 1. Send a direct message to a user
   * POST /api/v1/messages
   */
  async sendMessage(payload: SendMessagePayload): Promise<{ success: boolean; data: { message: BackendMessage }; message: string }> {
    const res = await authClient.post("/messages", {
      recipientId: payload.recipientId,
      content: payload.content.trim(),
      messageType: payload.messageType || "text",
      attachment: payload.attachment || null,
      replyToId: payload.replyToId,
    });
    return res.data;
  },

  /**
   * 2. Get list of all conversation threads
   * GET /api/v1/messages/conversations
   */
  async getConversations(): Promise<{ success: boolean; data: { conversations: ConversationSummary[] }; message: string }> {
    const res = await authClient.get("/messages/conversations");
    return res.data;
  },

  /**
   * 3. Get paginated messages in a conversation with a specific user
   * GET /api/v1/messages/conversation/:userId
   */
  async getConversation(
    userId: string,
    params: { page?: number; limit?: number } = {}
  ): Promise<{
    success: boolean;
    data: { messages: BackendMessage[] };
    meta?: { pagination: ConversationPagination };
    message: string;
  }> {
    const query = new URLSearchParams();
    if (params.page) query.append("page", String(params.page));
    if (params.limit) query.append("limit", String(params.limit));

    const qs = query.toString() ? `?${query.toString()}` : "";
    const res = await authClient.get(`/messages/conversation/${userId}${qs}`);
    return res.data;
  },

  /**
   * 4. Mark all messages in a conversation as read
   * PATCH /api/v1/messages/conversation/:userId/read
   */
  async markConversationAsRead(userId: string): Promise<{ success: boolean; message: string }> {
    const res = await authClient.patch(`/messages/conversation/${userId}/read`);
    return res.data;
  },

  async markConversationAsUnread(userId: string): Promise<{ success: boolean; message: string }> {
    const res = await authClient.patch(`/messages/conversation/${userId}/unread`);
    return res.data;
  },

  async deleteConversation(userId: string): Promise<{ success: boolean; message: string }> {
    const res = await authClient.delete(`/messages/conversation/${userId}`);
    return res.data;
  },

  /**
   * 5. Get unread messages count across all conversations
   * GET /api/v1/messages/unread-count
   */
  async getUnreadCount(): Promise<{ success: boolean; data: { unreadCount: number }; message: string }> {
    const res = await authClient.get("/messages/unread-count");
    return res.data;
  },

  /**
   * 6. Get inbox messages (paginated)
   * GET /api/v1/messages/inbox
   */
  async getInbox(params: { page?: number; limit?: number; unreadOnly?: boolean } = {}): Promise<{
    success: boolean;
    data: { messages: BackendMessage[]; unreadCount: number };
    meta?: { pagination: ConversationPagination };
    message: string;
  }> {
    const query = new URLSearchParams();
    if (params.page) query.append("page", String(params.page));
    if (params.limit) query.append("limit", String(params.limit));
    if (params.unreadOnly) query.append("unreadOnly", "true");

    const qs = query.toString() ? `?${query.toString()}` : "";
    const res = await authClient.get(`/messages/inbox${qs}`);
    return res.data;
  },

  /**
   * 7. Get single message by ID
   * GET /api/v1/messages/:messageId
   */
  async getMessageById(messageId: string): Promise<{ success: boolean; data: { message: BackendMessage }; message: string }> {
    const res = await authClient.get(`/messages/${messageId}`);
    return res.data;
  },

  async getMessageAttachmentPreview(
    messageId: string
  ): Promise<{ kind: "pdf"; blob: Blob } | { kind: "other" }> {
    const res = await authClient.get<Blob>(`/messages/${messageId}/attachment`, {
      responseType: "blob",
      validateStatus: (status) => status < 500,
    });
    if (res.status === 415) return { kind: "other" };
    if (res.status !== 200) {
      let message = `Unable to open attachment (HTTP ${res.status}).`;
      if (res.data instanceof Blob) {
        try {
          const errorData = JSON.parse(await res.data.text()) as { message?: string };
          if (errorData.message) message = errorData.message;
        } catch {
          // Keep the explicit status message when the response is not JSON.
        }
      }
      throw new Error(message);
    }
    return { kind: "pdf", blob: res.data };
  },

  async getPdfViewUrl(messageId: string): Promise<string> {
    const res = await authClient.get(`/messages/${messageId}/attachment/view-url`);
    return res.data.data.url;
  },

  async downloadMessageAttachment(messageId: string): Promise<Blob> {
    const res = await authClient.get(`/messages/${messageId}/attachment`, {
      params: { download: true },
      responseType: "blob",
    });
    return res.data;
  },

  /**
   * 8. Mark single message as read
   * PATCH /api/v1/messages/:messageId/read
   */
  async markAsRead(messageId: string): Promise<{ success: boolean; data: { message: BackendMessage }; message: string }> {
    const res = await authClient.patch(`/messages/${messageId}/read`);
    return res.data;
  },

  /**
   * 9. Delete a message (sender only)
   * DELETE /api/v1/messages/:messageId
   */
  async deleteMessage(messageId: string): Promise<{ success: boolean; data: { message: BackendMessage }; message: string }> {
    const res = await authClient.delete(`/messages/${messageId}`);
    return res.data;
  },
};
