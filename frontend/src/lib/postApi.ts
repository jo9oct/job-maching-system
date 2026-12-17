import { authClient } from "./authApi";
import { mediaApi } from "./mediaApi";
import type { Post, PostAttachment } from "./mockData";

export interface PostMediaItem {
  url: string;
  publicId?: string | null;
  type?: "image" | "video" | "document" | "raw" | "file";
  resourceType?: "image" | "video" | "document" | "raw" | "file";
  mimeType?: string | null;
  originalName?: string;
}

export interface PostAuthor {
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

export interface PostComment {
  _id: string;
  userId: string | PostAuthor;
  user?: string | PostAuthor;
  content: string;
  createdAt: string;
  updatedAt?: string;
}

export interface BackendPost {
  _id: string;
  id?: string;
  authorId: string | PostAuthor;
  author?: string | PostAuthor;
  content: string;
  media: PostMediaItem[];
  visibility: "public" | "connections" | "private";
  likes: string[];
  likesCount: number;
  comments: PostComment[];
  commentsCount: number;
  sharesCount: number;
  publishedAt: string;
  editedAt?: string | null;
  deletedAt?: string | null;
  isBlocked?: boolean;
  blockReason?: string;
  reviewRequest?: {
    reason?: string;
    status?: "pending" | "approved" | "rejected";
    requestedAt?: string;
    decidedAt?: string;
    decisionReason?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface CreatePostPayload {
  content?: string;
  media?: PostMediaItem[];
  visibility?: "public" | "connections" | "private";
}

export interface UpdatePostPayload {
  content?: string;
  media?: PostMediaItem[];
  visibility?: "public" | "connections" | "private";
}

export interface PostPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PostedPostMedia {
  postId: string;
  mediaIndex: number;
  content: string;
  publishedAt: string;
  media: PostMediaItem;
}

export interface PostQueryParams {
  page?: number;
  limit?: number;
  authorId?: string;
  search?: string;
  sortBy?: "recent" | "relevant";
}

const MAX_POST_ATTACHMENTS = 10;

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

export function backendPostToFrontend(p: BackendPost): Post {
  const authorObj =
    typeof p.authorId === "object"
      ? (p.authorId as PostAuthor)
      : typeof p.author === "object"
      ? (p.author as PostAuthor)
      : null;

  const authorName = authorObj
    ? `${authorObj.firstName || ""} ${authorObj.lastName || ""}`.trim() || authorObj.email || "Platform User"
    : "Platform User";

  const authorAvatar =
    authorObj?.profilePicture ||
    authorObj?.avatar ||
    `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;

  const authorRole =
    authorObj?.headline ||
    (authorObj?.company
      ? `Team member at ${authorObj.company}`
      : authorObj?.role
      ? authorObj.role.charAt(0).toUpperCase() + authorObj.role.slice(1)
      : "GoldHire Member");

  const authorId = authorObj?._id || (typeof p.authorId === "string" ? p.authorId : "");

  const attachments: PostAttachment[] = (p.media || []).map((m) => {
    let kind: "image" | "video" | "file" = "image";
    if (m.type === "video" || m.resourceType === "video") kind = "video";
    else if (m.type === "document" || m.type === "file" || m.resourceType === "document" || m.resourceType === "file") kind = "file";
    return {
      kind,
      url: m.url,
      name: m.originalName || "Attachment",
      mime: m.mimeType || undefined,
    };
  });

  return {
    id: p._id,
    author: authorName,
    avatar: authorAvatar,
    role: authorRole,
    time: formatTimeAgo(p.publishedAt || p.createdAt),
    content: p.content || "",
    likes: p.likesCount ?? (Array.isArray(p.likes) ? p.likes.length : 0),
    comments: p.commentsCount ?? (Array.isArray(p.comments) ? p.comments.length : 0),
    attachments,
    shares: p.sharesCount ?? 0,
    visibility: p.visibility || "public",
    authorId,
    isBlocked: p.isBlocked || false,
    blockReason: p.blockReason || "",
    reviewRequest: p.reviewRequest,
  };
}

export async function uploadPostAttachments(attachments: PostAttachment[]): Promise<PostMediaItem[]> {
  if (attachments.length > MAX_POST_ATTACHMENTS) {
    throw new Error(`A post can include at most ${MAX_POST_ATTACHMENTS} attachments.`);
  }

  return Promise.all(attachments.map(async (attachment) => {
    const type: PostMediaItem["type"] = attachment.kind === "file" ? "file" : attachment.kind;

    if (attachment.file) {
      const { data: uploaded } = await mediaApi.uploadMedia(attachment.file, attachment.name);
      if (!uploaded?.url || !uploaded.publicId) {
        throw new Error(`The upload for "${attachment.name}" did not return a saved media URL.`);
      }

      return {
        url: uploaded.url,
        publicId: uploaded.publicId,
        type,
        resourceType: uploaded.resourceType,
        mimeType: uploaded.mimeType || attachment.mime || null,
        originalName: attachment.name,
      };
    }

    if (/^data:/i.test(attachment.url)) {
      throw new Error(`Please reselect "${attachment.name}" before publishing so it can be uploaded.`);
    }

    return {
      url: attachment.url,
      publicId: null,
      type,
      resourceType: attachment.kind === "file" ? "raw" : attachment.kind,
      mimeType: attachment.mime || null,
      originalName: attachment.name,
    };
  }));
}

export const postApi = {
  /**
   * 1. Get posts feed (with pagination, authorId filter, search)
   * GET /api/v1/posts
   */
  async getPosts(params: PostQueryParams = {}): Promise<{
    success: boolean;
    data: { posts: BackendPost[] };
    meta?: { pagination: PostPagination };
    message: string;
  }> {
    const res = await authClient.get("/posts", { params });
    return res.data;
  },

  async getMyPosts(params: Pick<PostQueryParams, "page" | "limit"> = {}): Promise<{
    success: boolean;
    data: { posts: BackendPost[] };
    meta?: { pagination: PostPagination };
    message: string;
  }> {
    const res = await authClient.get("/posts/mine", { params });
    return res.data;
  },

  async getMyPostMedia(params: Pick<PostQueryParams, "page" | "limit"> = {}): Promise<{
    success: boolean;
    data: { media: PostedPostMedia[] };
    meta?: { pagination: PostPagination };
    message: string;
  }> {
    const res = await authClient.get("/posts/mine/media", { params });
    return res.data;
  },

  async createReviewRequest(postId: string, reason: string): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.post(`/posts/${postId}/review-request`, { reason });
    return res.data;
  },

  /**
   * 2. Create a new post
   * POST /api/v1/posts
   */
  async createPost(payload: CreatePostPayload): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.post("/posts", payload);
    return res.data;
  },

  /**
   * 3. Get single post by ID
   * GET /api/v1/posts/:postId
   */
  async getPost(postId: string): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.get(`/posts/${postId}`);
    return res.data;
  },

  /**
   * 4. Update post by ID
   * PATCH /api/v1/posts/:postId
   */
  async updatePost(
    postId: string,
    payload: UpdatePostPayload
  ): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.patch(`/posts/${postId}`, payload);
    return res.data;
  },

  /**
   * 5. Delete post by ID
   * DELETE /api/v1/posts/:postId
   */
  async deletePost(postId: string): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.delete(`/posts/${postId}`);
    return res.data;
  },

  /**
   * 6. Like post
   * POST /api/v1/posts/:postId/like
   */
  async likePost(postId: string): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.post(`/posts/${postId}/like`);
    return res.data;
  },

  /**
   * 7. Unlike post
   * DELETE /api/v1/posts/:postId/like
   */
  async unlikePost(postId: string): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.delete(`/posts/${postId}/like`);
    return res.data;
  },

  /**
   * 8. Get comments for post
   * GET /api/v1/posts/:postId/comments
   */
  async getComments(postId: string): Promise<{
    success: boolean;
    data: { comments: PostComment[] };
    message: string;
  }> {
    const res = await authClient.get(`/posts/${postId}/comments`);
    return res.data;
  },

  /**
   * 9. Add comment to post
   * POST /api/v1/posts/:postId/comments
   */
  async addComment(
    postId: string,
    content: string
  ): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.post(`/posts/${postId}/comments`, { content: content.trim() });
    return res.data;
  },

  /**
   * 10. Delete comment from post
   * DELETE /api/v1/posts/:postId/comments/:commentId
   */
  async deleteComment(
    postId: string,
    commentId: string
  ): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.delete(`/posts/${postId}/comments/${commentId}`);
    return res.data;
  },

  /**
   * 11. Share post
   * POST /api/v1/posts/:postId/share
   */
  async sharePost(postId: string): Promise<{
    success: boolean;
    data: { post: BackendPost };
    message: string;
  }> {
    const res = await authClient.post(`/posts/${postId}/share`);
    return res.data;
  },
};

export default postApi;
