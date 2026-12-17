import { authClient } from "./authApi";

export interface SubscriptionPlanItem {
  name: string;
  amount: number;
  currency: string;
  durationDays: number;
  billingCycle: "monthly" | "yearly";
  enabled?: boolean;
  features?: Record<string, boolean>;
  limits?: Record<string, number>;
}

export interface SubscriptionAccess {
  plan: "free" | "pro";
  features: Record<string, boolean>;
  limits: Record<string, number>;
  usage: {
    askAi: { used: number; limit: number; remaining: number };
    attachments: { used: number; limit: number; remaining: number };
    resumeScreeningJobs: {
      used: number;
      limit: number;
      remaining: number;
      jobIds: string[];
    };
    periodStartsAt: string;
    resetsAt: string;
  };
}

export const defaultProPlans: SubscriptionPlanItem[] = [
  { name: "pro", amount: 500, currency: "ETB", durationDays: 30, billingCycle: "monthly" },
  { name: "pro", amount: 4800, currency: "ETB", durationDays: 365, billingCycle: "yearly" },
];

export interface BackendSubscription {
  _id: string;
  user?: string | { _id?: string; firstName?: string; lastName?: string; email?: string };
  userId?: string;
  plan: string;
  status: "pending" | "active" | "expired" | "cancelled" | "suspended";
  amount: number;
  currency: string;
  billingCycle: string;
  durationDays: number;
  payment?: string | {
    _id?: string;
    txRef?: string;
    status?: string;
    verificationStatus?: string;
  };
  paymentId?: string | null;
  txRef?: string | null;
  checkoutUrl?: string | null;
  startDate?: string | null;
  startedAt?: string | null;
  endDate?: string | null;
  expiresAt?: string | null;
  activatedAt?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  autoRenew?: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSubscriptionPayload {
  plan: "pro";
  billingCycle?: "monthly" | "yearly";
  phoneNumber?: string;
  phone_number?: string;
  email?: string;
}

export interface VerifySubscriptionPayload {
  txRef: string;
  tx_ref?: string;
  trx_ref?: string;
}

export interface SubscriptionHistoryParams {
  page?: number;
  limit?: number;
  status?: "pending" | "active" | "expired" | "cancelled" | "suspended";
}

export interface SubscriptionHistoryResponse {
  success: boolean;
  message: string;
  data: BackendSubscription[];
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface VerifySubscriptionResponse {
  success: boolean;
  message: string;
  data: {
    payment: string | {
      _id?: string;
      txRef?: string;
      status?: string;
      verificationStatus?: string;
    };
    subscription: BackendSubscription | null;
  };
}

export const subscriptionApi = {
  /**
   * 1. Get available subscription plans and pricing
   * GET /api/v1/subscriptions/plans
   */
  async getPlans(): Promise<{ success: boolean; data: { plans: SubscriptionPlanItem[] } }> {
    const res = await authClient.get("/subscriptions/plans");
    return res.data;
  },

  /**
   * 2. Get current active or latest subscription for logged-in user
   * GET /api/v1/subscriptions/current
   */
  async getMySubscription(): Promise<{ success: boolean; data: BackendSubscription | null; message: string }> {
    const res = await authClient.get("/subscriptions/current");
    return res.data;
  },

  async getAccess(): Promise<{ success: boolean; data: SubscriptionAccess }> {
    const res = await authClient.get("/subscriptions/access");
    return res.data;
  },

  /**
   * 3. Get subscription history (paginated)
   * GET /api/v1/subscriptions/history
   */
  async getMySubscriptions(params: SubscriptionHistoryParams = {}): Promise<SubscriptionHistoryResponse> {
    const query = new URLSearchParams();
    if (params.page) query.append("page", String(params.page));
    if (params.limit) query.append("limit", String(params.limit));
    if (params.status) query.append("status", params.status);

    const qs = query.toString() ? `?${query.toString()}` : "";
    const res = await authClient.get(`/subscriptions/history${qs}`);
    return res.data;
  },

  /**
   * 4. Initialize subscription creation and obtain Chapa checkout URL
   * POST /api/v1/subscriptions
   */
  async createSubscription(payload: CreateSubscriptionPayload): Promise<{ success: boolean; data: BackendSubscription; message: string }> {
    const cleanPayload: Record<string, unknown> = {
      plan: payload.plan.toLowerCase().trim(),
    };
    if (payload.billingCycle) cleanPayload.billingCycle = payload.billingCycle;
    if (payload.phoneNumber) cleanPayload.phoneNumber = payload.phoneNumber;
    if (payload.phone_number) cleanPayload.phoneNumber = payload.phone_number;
    if (payload.email) cleanPayload.email = payload.email;

    const res = await authClient.post("/subscriptions", cleanPayload);
    return res.data;
  },

  /**
   * 5. Verify subscription payment and activate subscription
   * POST /api/v1/subscriptions/verify
   */
  async verifySubscription(payload: VerifySubscriptionPayload): Promise<VerifySubscriptionResponse> {
    const res = await authClient.post("/subscriptions/verify", {
      txRef: payload.txRef || payload.tx_ref || payload.trx_ref,
    });
    return res.data;
  },

  /**
   * 6. Get a specific subscription by ID
   * GET /api/v1/subscriptions/:subscriptionId
   */
  async getSubscription(subscriptionId: string): Promise<{ success: boolean; data: BackendSubscription; message: string }> {
    const res = await authClient.get(`/subscriptions/${subscriptionId}`);
    return res.data;
  },

  /**
   * 7. Cancel an active or pending subscription
   * PATCH /api/v1/subscriptions/:subscriptionId/cancel
   */
  async cancelSubscription(subscriptionId: string): Promise<{ success: boolean; data: BackendSubscription; message: string }> {
    const res = await authClient.patch(`/subscriptions/${subscriptionId}/cancel`);
    return res.data;
  },
};
