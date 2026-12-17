import axios, { AxiosError } from "axios";

// Environment-aware API base URL (uses relative /api/v1 in browser for seamless Vite proxying, or explicit VITE_API_URL)
const resolveBaseUrl = (): string => {
  if (import.meta.env.VITE_API_URL) {
    return import.meta.env.VITE_API_URL as string;
  }
  if (typeof window !== "undefined") {
    return "/api/v1";
  }
  return "http://localhost:4090/api/v1";
};

const API_BASE_URL = resolveBaseUrl();

export const getGoogleAuthUrl = (): string => {
  const baseUrl = API_BASE_URL.replace(/\/+$/, "");
  return new URL(`${baseUrl}/auth/google`, window.location.origin).toString();
};

export interface BackendUser {
  _id: string;
  firstName: string;
  lastName: string;
  userName?: string;
  email: string;
  phone?: string;
  role: "job_seeker" | "employer" | "admin" | "superAdmin" | "user";
  roles?: Array<"job_seeker" | "employer" | "admin" | "superAdmin" | "user">;
  roleSelected?: boolean;
  avatar?: string;
  avatarUrl?: string;
  coverImage?: string;
  cover?: string;
  profileImage?: string;
  bio?: string;
  headline?: string;
  followedCompanies?: string[];
  notificationPreferences?: {
    jobRecommendations?: boolean;
  };
  advertisementPreferences?: {
    showAds?: boolean;
  };
  emailVerified: boolean;
  status: string;
  profileViews?: number;
  location?: {
    country?: string;
    city?: string;
    address?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  success: boolean;
  message?: string;
  token?: string;
  requiresEmailVerification?: boolean;
  user?: BackendUser;
  data?: {
    requiresEmailVerification?: boolean;
    [key: string]: unknown;
  };
}

export interface AuthApiError extends Error {
  code?: string;
}

// Convert backend role to frontend representation ("job_seeker" -> "user")
export function backendRoleToFrontend(
  role?: string
): "user" | "employer" | "admin" {
  if (!role) return "user";
  const r = role.toLowerCase();
  if (r === "admin" || r === "superadmin") return "admin";
  if (r === "employer") return "employer";
  return "user";
}

// Convert frontend role to backend schema ("user" -> "job_seeker")
export function frontendRoleToBackend(
  role?: "user" | "employer" | "admin" | string
): "job_seeker" | "employer" | "admin" {
  if (role === "admin") return "admin";
  if (role === "employer") return "employer";
  return "job_seeker";
}

// Axios instance specifically wired for Auth APIs
export const authClient = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

// Request interceptor to attach bearer token
authClient.interceptors.request.use(
  (config) => {
    const token =
      localStorage.getItem("token") ||
      localStorage.getItem("accessToken") ||
      localStorage.getItem("jwt");
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to extract clean error messages
authClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string; error?: string; code?: string; errors?: unknown }>) => {
    const errorData = error.response?.data;
    if (errorData?.code === "SESSION_REVOKED" && typeof window !== "undefined") {
      tokenStorage.clear();
    }
    let message =
      errorData?.message ||
      errorData?.error ||
      (Array.isArray(errorData?.errors) ? errorData.errors.join(", ") : null);

    if (!message) {
      if (error.message === "Network Error") {
        message = "Unable to connect to the backend server. Please verify the server is running.";
      } else {
        message = error.message || "An unexpected authentication error occurred";
      }
    }
    const apiError: AuthApiError = new Error(message);
    apiError.code = errorData?.code;
    return Promise.reject(apiError);
  }
);

// Token persistence utilities
export const AUTH_STATE_CHANGED_EVENT = "goldhire:auth-state-changed";

const notifyAuthStateChanged = () => {
  window.dispatchEvent(new Event(AUTH_STATE_CHANGED_EVENT));
};

export const tokenStorage = {
  get: () =>
    localStorage.getItem("token") || localStorage.getItem("accessToken"),
  set: (token: string) => {
    localStorage.setItem("token", token);
    localStorage.setItem("accessToken", token);
  },
  clear: () => {
    localStorage.removeItem("token");
    localStorage.removeItem("accessToken");
    localStorage.removeItem("auth_user");
    localStorage.removeItem("current_user");
    notifyAuthStateChanged();
  },
};

export const authApi = {
  async selectRole(role: "job_seeker" | "employer"): Promise<AuthResponse> {
    const response = await authClient.patch<AuthResponse>("/auth/select-role", {
      role,
    });
    if (response.data.user) {
      localStorage.setItem("auth_user", JSON.stringify(response.data.user));
    }
    notifyAuthStateChanged();
    return response.data;
  },

  /**
   * Register a new account
   * POST /api/v1/auth/register
   */
  async register(payload: {
    firstName: string;
    lastName: string;
    userName?: string;
    email: string;
    password: string;
    phone?: string;
    role?: "user" | "employer";
  }): Promise<AuthResponse> {
    const backendRole = frontendRoleToBackend(payload.role);
    const body: Record<string, unknown> = {
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
      role: backendRole,
    };
    if (payload.userName) body.userName = payload.userName.trim();
    if (payload.phone) body.phone = payload.phone.trim();

    const response = await authClient.post<AuthResponse>("/auth/register", body);
    if (response.data.token) {
      tokenStorage.set(response.data.token);
    }
    if (response.data.user) {
      localStorage.setItem("auth_user", JSON.stringify(response.data.user));
    }
    notifyAuthStateChanged();
    return response.data;
  },

  /**
   * Log into existing account
   * POST /api/v1/auth/login
   */
  async login(payload: {
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    const response = await authClient.post<AuthResponse>("/auth/login", {
      email: payload.email.trim().toLowerCase(),
      password: payload.password,
    });
    if (response.data.token) {
      tokenStorage.set(response.data.token);
    }
    if (response.data.user) {
      localStorage.setItem("auth_user", JSON.stringify(response.data.user));
    }
    notifyAuthStateChanged();
    return response.data;
  },

  /**
   * Verify email with 6-digit code or token
   * POST /api/v1/auth/verify-email
   */
  async verifyEmail(payload: {
    email?: string;
    verificationCode: string;
  }): Promise<AuthResponse> {
    const code = payload.verificationCode.trim();
    const body: Record<string, unknown> = {
      verificationToken: code,
      code,
      token: code,
    };
    if (payload.email) {
      body.email = payload.email.trim().toLowerCase();
    }
    const response = await authClient.post<AuthResponse>(
      "/auth/verify-email",
      body
    );
    if (response.data.token) {
      tokenStorage.set(response.data.token);
    }
    if (response.data.user) {
      localStorage.setItem("auth_user", JSON.stringify(response.data.user));
    }
    notifyAuthStateChanged();
    return response.data;
  },

  /**
   * Resend verification email code
   * POST /api/v1/auth/resend-verification-code
   */
  async resendVerificationCode(email: string): Promise<{ success: boolean; message: string }> {
    const response = await authClient.post<{ success: boolean; message: string }>(
      "/auth/resend-verification-code",
      { email: email.trim().toLowerCase() }
    );
    return response.data;
  },

  /**
   * Send password reset email instructions
   * POST /api/v1/auth/forgot-password
   */
  async forgotPassword(payload: {
    email: string;
  }): Promise<{ success: boolean; message: string }> {
    const response = await authClient.post<{ success: boolean; message: string }>(
      "/auth/forgot-password",
      { email: payload.email.trim().toLowerCase() }
    );
    return response.data;
  },

  /**
   * Reset password with reset token
   * POST /api/v1/auth/reset-password
   */
  async resetPassword(payload: {
    token: string;
    newPassword: string;
    email?: string;
  }): Promise<{ success: boolean; message: string }> {
    const response = await authClient.post<{ success: boolean; message: string }>(
      "/auth/reset-password",
      {
        token: payload.token.trim(),
        resetToken: payload.token.trim(),
        email: payload.email?.trim().toLowerCase(),
        password: payload.newPassword,
        newPassword: payload.newPassword,
      }
    );
    return response.data;
  },

  /**
   * Change current account password
   * POST /api/v1/auth/change-password
   */
  async changePassword(payload: {
    currentPassword?: string;
    oldPassword?: string;
    newPassword: string;
  }): Promise<{ success: boolean; message: string }> {
    const pwd = payload.currentPassword || payload.oldPassword;
    const response = await authClient.post<{ success: boolean; message: string }>(
      "/auth/change-password",
      {
        currentPassword: pwd,
        oldPassword: pwd,
        newPassword: payload.newPassword,
      }
    );
    return response.data;
  },

  /**
   * Check authenticated session & get current user
   * GET /api/v1/auth/check-auth
   */
  async checkAuth(): Promise<AuthResponse> {
    const response = await authClient.get<AuthResponse>("/auth/check-auth");
    if (response.data.token) {
      tokenStorage.set(response.data.token);
    }
    if (response.data.user) {
      localStorage.setItem("auth_user", JSON.stringify(response.data.user));
    }
    notifyAuthStateChanged();
    return response.data;
  },

  /**
   * Fetch full profile (including jobSeekerProfile / employerProfile details)
   * GET /api/v1/auth/profile
   */
  async getProfile(): Promise<AuthResponse> {
    const response = await authClient.get<AuthResponse>("/auth/profile");
    return response.data;
  },

  /**
   * Update basic profile info (names, phone, bio, location)
   * PUT /api/v1/auth/update-profile
   */
  async updateProfile(payload: {
    firstName?: string;
    lastName?: string;
    phone?: string;
    bio?: string;
    location?: {
      country?: string;
      city?: string;
      address?: string;
    };
    profileImage?: string;
  }): Promise<AuthResponse> {
    const response = await authClient.put<AuthResponse>(
      "/auth/update-profile",
      payload
    );
    if (response.data.user) {
      localStorage.setItem("auth_user", JSON.stringify(response.data.user));
    }
    return response.data;
  },

  /**
   * Update Job Seeker Profile
   * PATCH /api/v1/auth/job-seeker-profile
   */
  async updateJobSeekerProfile<T extends object>(payload: T): Promise<AuthResponse> {
    const response = await authClient.patch<AuthResponse>(
      "/auth/job-seeker-profile",
      payload
    );
    return response.data;
  },

  /**
   * Update Employer Profile
   * PATCH /api/v1/auth/employer-profile
   */
  async updateEmployerProfile<T extends object>(payload: T): Promise<AuthResponse> {
    const response = await authClient.patch<AuthResponse>(
      "/auth/employer-profile",
      payload
    );
    return response.data;
  },

  /**
   * Log out current session
   * POST /api/v1/auth/logout
   */
  async logout(): Promise<{ success: boolean; message: string }> {
    try {
      const response = await authClient.post<{ success: boolean; message: string }>(
        "/auth/logout"
      );
      tokenStorage.clear();
      return response.data;
    } catch {
      tokenStorage.clear();
      return { success: true, message: "Logged out successfully." };
    }
  },

  /**
   * Remove / delete current account permanently
   * DELETE /api/v1/auth/remove-account
   */
  async deleteAccount(password: string): Promise<{ success: boolean; message: string }> {
    const response = await authClient.delete<{ success: boolean; message: string }>(
      "/auth/remove-account",
      { data: { password } }
    );
    tokenStorage.clear();
    return response.data;
  },

  /**
   * Admin: List all registered users
   * GET /api/v1/auth/get-all-user
   */
  async getAllUsers(): Promise<{ success: boolean; users: BackendUser[] }> {
    const response = await authClient.get<{ success: boolean; users: BackendUser[] }>(
      "/auth/get-all-user"
    );
    return response.data;
  },

  /**
   * Admin: Update user status or role
   * PUT /api/v1/auth/update-user/:_id
   */
  async updateUser(
    userId: string,
    payload: { role?: string; status?: string }
  ): Promise<AuthResponse> {
    const response = await authClient.put<AuthResponse>(
      `/auth/update-user/${userId}`,
      payload
    );
    return response.data;
  },

  /**
   * Admin: Delete user
   * DELETE /api/v1/auth/delete-user/:_id
   */
  async deleteUser(userId: string): Promise<{ success: boolean; message: string }> {
    const response = await authClient.delete<{ success: boolean; message: string }>(
      `/auth/delete-user/${userId}`
    );
    return response.data;
  },
};

export default authApi;
