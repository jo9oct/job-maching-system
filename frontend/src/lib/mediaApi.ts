import { authClient } from "./authApi";
import type { MediaFileItem } from "./mockApi";

export interface BackendMedia {
  _id: string;
  id?: string;
  user: string;
  publicId: string;
  url: string;
  resourceType: "image" | "video" | "raw";
  format?: string | null;
  mimeType: string;
  originalName: string;
  bytes: number;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface MediaPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface MediaQuery {
  page?: number;
  limit?: number;
  type?: "image" | "video" | "raw" | "document";
}

export function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

export function backendMediaToFrontend(m: BackendMedia): MediaFileItem {
  let type: MediaFileItem["type"] = "document";
  if (m.resourceType === "image" || m.mimeType?.startsWith("image/")) {
    type = "image";
  } else if (m.resourceType === "video" || m.mimeType?.startsWith("video/")) {
    type = "video";
  } else {
    type = "document";
  }

  const uploadedAt = m.createdAt
    ? new Date(m.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })
    : "Recently";

  return {
    id: m._id,
    name: m.originalName || "Uploaded File",
    url: m.url,
    type,
    size: formatBytes(m.bytes),
    uploadedAt,
    publicId: m.publicId,
    mimeType: m.mimeType,
    bytes: m.bytes,
    width: m.width,
    height: m.height,
    duration: m.duration,
  };
}

export const mediaApi = {
  /**
   * 1. Get user's media gallery (with pagination & type filter)
   * GET /api/v1/media
   */
  async getMyMedia(query: MediaQuery = {}): Promise<{
    success: boolean;
    data: BackendMedia[];
    meta?: MediaPagination;
    message: string;
  }> {
    const res = await authClient.get("/media", { params: query });
    return res.data;
  },

  /**
   * 2. Upload media file via multipart/form-data
   * POST /api/v1/media
   */
  async uploadMedia(
    file: File | Blob,
    originalFilename?: string,
    onUploadProgress?: (percentage: number) => void
  ): Promise<{
    success: boolean;
    data: BackendMedia;
    message: string;
  }> {
    const formData = new FormData();
    const filename = originalFilename || (file as File).name || "uploaded-file";
    formData.append("file", file, filename);

    const res = await authClient.post("/media", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 120_000,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          onUploadProgress?.(Math.round((progressEvent.loaded / progressEvent.total) * 100));
        }
      },
    });
    return res.data;
  },

  /**
   * 3. Get single media item by ID
   * GET /api/v1/media/:mediaId
   */
  async getMedia(mediaId: string): Promise<{
    success: boolean;
    data: BackendMedia;
    message: string;
  }> {
    const res = await authClient.get(`/media/${mediaId}`);
    return res.data;
  },

  async updateMedia(
    mediaId: string,
    payload: { originalName: string },
  ): Promise<{
    success: boolean;
    data: BackendMedia;
    message: string;
  }> {
    const res = await authClient.patch(`/media/${mediaId}`, payload);
    return res.data;
  },

  async replaceMedia(
    mediaId: string,
    file: File,
    originalFilename: string,
    onUploadProgress?: (percentage: number) => void,
  ): Promise<{
    success: boolean;
    data: BackendMedia;
    message: string;
  }> {
    const formData = new FormData();
    formData.append("file", file, file.name);
    formData.append("originalName", originalFilename);

    const res = await authClient.put(`/media/${mediaId}`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      timeout: 120_000,
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          onUploadProgress?.(Math.round((progressEvent.loaded / progressEvent.total) * 100));
        }
      },
    });
    return res.data;
  },

  /**
   * 4. Delete media item by ID
   * DELETE /api/v1/media/:mediaId
   */
  async deleteMedia(mediaId: string): Promise<{
    success: boolean;
    data: null;
    message: string;
  }> {
    const res = await authClient.delete(`/media/${mediaId}`);
    return res.data;
  },
};

export default mediaApi;
