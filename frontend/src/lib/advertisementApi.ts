import { authClient } from "./authApi";
import type { AdvertisementItem } from "./mockApi";

export interface BackendAdvertisement {
  _id: string;
  id?: string;
  advertiserId?: string | { _id?: string; firstName?: string; lastName?: string; email?: string };
  advertiser?: string | { _id?: string; firstName?: string; lastName?: string; email?: string };
  title: string;
  description: string;
  mediaUrl?: string | null;
  image?: string | null;
  mediaPublicId?: string | null;
  targetUrl: string;
  placement:
    | "feed"
    | "jobs"
    | "sidebar"
    | "homepage"
    | "profile"
    | "search"
    | "network"
    | "applications"
    | "notifications"
    | "sidebar"
    | "banner";
  status:
    | "draft"
    | "pending_payment"
    | "payment_failed"
    | "pending_approval"
    | "scheduled"
    | "active"
    | "paused"
    | "completed"
    | "expired"
    | "rejected"
    | "cancelled";
  budget: number;
  packageDays: 7 | 15 | 30;
  paymentStatus: "unpaid" | "pending" | "verified" | "failed";
  approvedAt?: string | null;
  approvedBy?: string | null;
  scheduleConflict?: boolean;
  spentAmount?: number;
  amountSpent?: number;
  currency?: string;
  startDate: string;
  startsAt?: string;
  endDate: string;
  endsAt?: string;
  impressions: number;
  clicks: number;
  metadata?: {
    targetRoles?: string[];
    targetLocations?: string[];
    [key: string]: unknown;
  };
  paymentId?: string | {
    _id?: string;
    txRef?: string;
    amount?: number;
    currency?: string;
    status?: string;
    verificationStatus?: string;
    chapaReference?: string | null;
  } | null;
  source?: "advertiser" | "platform";
  createdAt: string;
  updatedAt: string;
}

export interface AdvertisementPagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage?: boolean;
  hasPreviousPage?: boolean;
}

export interface PlacementCapacity {
  type: "exclusive" | "shared";
  maxAds: number;
}

export interface AdvertisementAvailability {
  available: boolean;
  placement: string;
  capacity: PlacementCapacity;
  peakOccupancy: number;
  remainingCapacity: number;
  startDate: string;
  endDate: string;
  alternatives: Array<{ startDate: string; endDate: string }>;
}

export function canDeleteAdvertisement(
  advertisement: Pick<AdvertisementItem, "status" | "paymentStatus">,
): boolean {
  if (["active", "paused", "pending_approval"].includes(advertisement.status)) {
    return false;
  }

  return (
    advertisement.status === "payment_failed" ||
    advertisement.status === "completed" ||
    advertisement.paymentStatus === "unpaid" ||
    advertisement.paymentStatus === "failed" ||
    advertisement.paymentStatus === "pending"
  );
}

export interface ListAdsQuery {
  status?: string;
  placement?: string;
  page?: number;
  limit?: number;
  sortBy?: "createdAt" | "updatedAt" | "startDate" | "endDate" | "budget";
  sortOrder?: "asc" | "desc";
}

export interface ActiveAdsQuery {
  placement?: string;
  page?: number;
  limit?: number;
}

export interface CreateAdvertisementPayload {
  title: string;
  description: string;
  targetUrl: string;
  placement?: "feed" | "jobs" | "sidebar";
  packageDays: 7 | 15 | 30;
  startDate?: string;
  startsAt?: string;
  endDate?: string;
  endsAt?: string;
  image?: string | null;
  mediaUrl?: string | null;
  metadata?: Record<string, unknown>;
}

export interface UpdateAdvertisementPayload {
  title?: string;
  description?: string;
  targetUrl?: string;
  placement?: "feed" | "jobs" | "sidebar";
  startDate?: string;
  startsAt?: string;
  endDate?: string;
  endsAt?: string;
  image?: string | null;
  mediaUrl?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Adapter converting Backend Advertisement document to frontend AdvertisementItem
 */
export function backendAdToFrontend(b: BackendAdvertisement): AdvertisementItem {
  const impressions = Number(b.impressions) || 0;
  const clicks = Number(b.clicks) || 0;
  const ctrVal = impressions > 0 ? ((clicks / impressions) * 100).toFixed(1) : "0.0";

  // Ensure status conforms to frontend expected statuses
  let statusMapped: AdvertisementItem["status"] = "draft";
  if (b.status === "active") statusMapped = "active";
  else if (b.status === "paused") statusMapped = "paused";
  else if (b.status === "pending_payment") statusMapped = "pending_payment";
  else if (b.status === "payment_failed") statusMapped = "payment_failed";
  else if (b.status === "pending_approval") statusMapped = "pending_approval";
  else if (b.status === "scheduled") statusMapped = "scheduled";
  else if (b.status === "rejected") statusMapped = "rejected";
  else if (b.status === "completed" || b.status === "expired") statusMapped = "completed";
  else statusMapped = "draft";

  const startDateStr = b.startDate || b.startsAt || new Date().toISOString().slice(0, 10);
  const endDateStr = b.endDate || b.endsAt || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  return {
    id: b._id || b.id || `ad_${Date.now()}`,
    title: b.title,
    description: b.description,
    targetUrl: b.targetUrl,
    imageUrl: b.image || b.mediaUrl || "",
    placement: b.placement,
    budget: {
      amount: Number(b.budget) || 0,
      currency: b.currency || "ETB",
    },
    targetAudience: {
      roles: b.metadata?.targetRoles || ["All Job Seekers", "Professionals"],
      locations: b.metadata?.targetLocations || ["Ethiopia", "Remote"],
    },
    status: statusMapped,
    source: b.source || "advertiser",
    packageDays: b.packageDays,
    paymentStatus: b.paymentStatus,
    approvedAt: b.approvedAt,
    paymentReference:
      typeof b.paymentId === "object" && b.paymentId
        ? b.paymentId.txRef || b.paymentId.chapaReference || null
        : null,
    impressions,
    clicks,
    ctr: `${ctrVal}%`,
    startDate: startDateStr.slice(0, 10),
    endDate: endDateStr.slice(0, 10),
  };
}

export const advertisementApi = {
  async getPricing(): Promise<{
    prices: Record<string, Record<string, number>> | null;
    capacities: Record<string, PlacementCapacity> | null;
    proDiscountPercent: number;
    currency: string;
    packageDays: number[];
    placements: string[];
  }> {
    const res = await authClient.get("/advertisements/pricing");
    return res.data.data;
  },

  async checkAvailability(query: {
    placement: CreateAdvertisementPayload["placement"];
    startDate: string;
    packageDays: CreateAdvertisementPayload["packageDays"];
  }): Promise<AdvertisementAvailability> {
    const res = await authClient.get("/advertisements/availability", { params: query });
    return res.data.data;
  },

  /**
   * 1. Public: Get active advertisements for a supported placement.
   * GET /api/v1/advertisements/active
   */
  async getActiveAds(query: ActiveAdsQuery = {}): Promise<{
    success: boolean;
    data: BackendAdvertisement[];
    meta?: AdvertisementPagination;
    message: string;
  }> {
    const res = await authClient.get("/advertisements/active", { params: query });
    return res.data;
  },

  /**
   * 2. Public: Record an impression on an active ad
   * POST /api/v1/advertisements/:id/impression
   */
  async recordImpression(advertisementId: string, visitorId: string): Promise<{
    success: boolean;
    data: { recorded: boolean };
    message: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/impression`, { visitorId });
    return res.data;
  },

  /**
   * 3. Public: Record a user click on an active ad
   * POST /api/v1/advertisements/:id/click
   */
  async recordClick(advertisementId: string, visitorId: string): Promise<{
    success: boolean;
    data: { recorded: boolean };
    message: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/click`, { visitorId });
    return res.data;
  },

  /**
   * 4. Authenticated: List advertisements created by current user
   * GET /api/v1/advertisements
   */
  async getMyAds(query: ListAdsQuery = {}): Promise<{
    success: boolean;
    data: BackendAdvertisement[];
    meta?: AdvertisementPagination;
    message: string;
  }> {
    const res = await authClient.get("/advertisements", { params: query });
    return res.data;
  },

  /**
   * 5. Authenticated: Get single advertisement by ID
   * GET /api/v1/advertisements/:id
   */
  async getAd(advertisementId: string): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.get(`/advertisements/${advertisementId}`);
    return res.data;
  },

  /**
   * 6. Authenticated: Create a new advertisement campaign
   * POST /api/v1/advertisements
   */
  async createAd(payload: CreateAdvertisementPayload): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.post("/advertisements", payload);
    return res.data;
  },

  async startCheckout(advertisementId: string, phoneNumber?: string): Promise<{
    _id: string;
    txRef: string;
    checkoutUrl?: string | null;
    amount: number;
    currency: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/checkout`, {
      phoneNumber,
    });
    return res.data.data;
  },

  /**
   * 7. Authenticated: Update an existing draft/pending/paused ad
   * PATCH /api/v1/advertisements/:id
   */
  async updateAd(advertisementId: string, payload: UpdateAdvertisementPayload): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.patch(`/advertisements/${advertisementId}`, payload);
    return res.data;
  },

  /**
   * 8. Authenticated: Delete an advertisement
   * DELETE /api/v1/advertisements/:id
   */
  async deleteAd(advertisementId: string): Promise<{
    success: boolean;
    data: null;
    message: string;
  }> {
    const res = await authClient.delete(`/advertisements/${advertisementId}`);
    return res.data;
  },

  /**
   * 9. Authenticated: Submit draft advertisement for review
   * POST /api/v1/advertisements/:id/submit
   */
  async submitAd(advertisementId: string): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/submit`);
    return res.data;
  },

  /**
   * 10. Authenticated: Pause an active advertisement
   * POST /api/v1/advertisements/:id/pause
   */
  async pauseAd(advertisementId: string): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/pause`);
    return res.data;
  },

  /**
   * 11. Authenticated: Resume a paused advertisement
   * POST /api/v1/advertisements/:id/resume
   */
  async resumeAd(advertisementId: string): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/resume`);
    return res.data;
  },

  /**
   * 12. Admin/Moderation: Activate an advertisement
   * POST /api/v1/advertisements/:id/activate
   */
  async activateAd(advertisementId: string): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/activate`);
    return res.data;
  },

  /**
   * 13. Admin/Moderation: Reject an advertisement
   * POST /api/v1/advertisements/:id/reject
   */
  async rejectAd(advertisementId: string): Promise<{
    success: boolean;
    data: BackendAdvertisement;
    message: string;
  }> {
    const res = await authClient.post(`/advertisements/${advertisementId}/reject`);
    return res.data;
  },
};

export default advertisementApi;
