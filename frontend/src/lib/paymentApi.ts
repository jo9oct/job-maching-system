import { authClient } from "./authApi";

export interface BackendPayment {
  _id: string;
  user?: string | { _id?: string; firstName?: string; lastName?: string; email?: string };
  userId?: string;
  txRef: string;
  chapaTransactionId?: string | null;
  chapaReference?: string | null;
  paymentMethod?: string | null;
  checkoutUrl?: string | null;
  amount: number;
  currency: string;
  description?: string;
  paymentType: "subscription" | "advertisement" | "other";
  status:
    | "pending"
    | "processing"
    | "successful"
    | "success"
    | "completed"
    | "failed"
    | "cancelled"
    | "refunded";
  verificationStatus: "pending" | "verified" | "failed";
  metadata?: Record<string, unknown>;
  providerResponse?: Record<string, unknown>;
  initiatedAt?: string;
  completedAt?: string | null;
  verifiedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface InitializePaymentPayload {
  amount: number;
  currency?: "ETB" | "USD";
  email?: string;
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  description?: string;
  paymentType?: "subscription" | "advertisement" | "other";
  subscriptionId?: string;
  metadata?: Record<string, unknown>;
}

export const paymentApi = {
  /**
   * Initialize a new payment transaction with Chapa
   * POST /api/v1/payments/initialize
   */
  async initializePayment(payload: InitializePaymentPayload): Promise<BackendPayment> {
    const cleanPayload: Record<string, unknown> = {
      amount: Number(payload.amount),
      currency: payload.currency || "ETB",
      paymentType: payload.paymentType || "other",
    };

    if (payload.email) cleanPayload.email = payload.email.trim();
    if (payload.firstName) cleanPayload.firstName = payload.firstName.trim();
    if (payload.lastName) cleanPayload.lastName = payload.lastName.trim();
    if (payload.phoneNumber) cleanPayload.phoneNumber = payload.phoneNumber.trim();
    if (payload.description) cleanPayload.description = payload.description.trim();
    if (payload.subscriptionId) cleanPayload.subscriptionId = payload.subscriptionId;
    if (payload.metadata) cleanPayload.metadata = payload.metadata;

    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: BackendPayment;
    }>("/payments/initialize", cleanPayload);

    return response.data?.data;
  },

  /**
   * Get user payment history
   * GET /api/v1/payments
   */
  async getMyPayments(params: {
    page?: number;
    limit?: number;
  } = {}): Promise<{
    payments: BackendPayment[];
    meta?: Record<string, unknown>;
  }> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: BackendPayment[];
      meta: Record<string, unknown>;
    }>("/payments", { params });

    return {
      payments: response.data?.data || [],
      meta: response.data?.meta,
    };
  },

  /**
   * Get specific payment by ID
   * GET /api/v1/payments/:paymentId
   */
  async getPaymentById(paymentId: string): Promise<BackendPayment> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: BackendPayment;
    }>(`/payments/${paymentId}`);

    return response.data?.data;
  },

  /**
   * Verify transaction with Chapa / backend
   * GET /api/v1/payments/verify/:txRef
   */
  async verifyPayment(txRef: string): Promise<BackendPayment> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: BackendPayment;
    }>(`/payments/verify/${encodeURIComponent(txRef)}`);

    return response.data?.data;
  },
};

export default paymentApi;
