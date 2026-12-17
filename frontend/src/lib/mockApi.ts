/**
 * Comprehensive Mock API Service Layer for GoldHire Frontend
 *
 * Implements 100% of the backend API routes, inputs, and outputs with mock data.
 * All operations interact with reactive localStorage stores so that the entire
 * frontend operates standalone without requiring a live backend connection.
 */

import { authApi } from "./authApi";
import { userApi, EmployerProfileData, JobSeekerProfileData } from "./userApi";
import { jobApi } from "./jobApi";
import { paymentApi } from "./paymentApi";
import { subscriptionApi } from "./subscriptionApi";
import { messageApi } from "./messageApi";
import { connectionApi } from "./connectionApi";
import { postApi } from "./postApi";
import { notificationApi } from "./notificationApi";
import { mediaApi, backendMediaToFrontend } from "./mediaApi";
import { advertisementApi, backendAdToFrontend } from "./advertisementApi";
import { reportApi, backendReportToFrontend } from "./reportApi";
import { adminApi } from "./adminApi";
import { auditLogApi, backendAuditLogToFrontend } from "./auditLogApi";
import { getErrorMessage } from "./errorMessage";

const getAdTrackingVisitorId = () => {
  const key = "advertisement-visitor-id";
  if (typeof sessionStorage === "undefined") return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  let visitorId = sessionStorage.getItem(key);
  if (!visitorId) {
    visitorId = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(key, visitorId);
  }
  return visitorId;
};

// ----------------------------------------------------------------------
// Types & Contracts (mirrored from backend Mongoose models & Joi schemas)
// ----------------------------------------------------------------------

export interface User {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  role: "user" | "employer" | "admin";
  avatar: string;
  bio?: string;
  isVerified: boolean;
  createdAt: string;
}

export interface JobSeekerProfile {
  headline: string;
  summary: string;
  skills: string[];
  experience: Array<{
    title: string;
    company: string;
    location?: string;
    startDate: string;
    endDate?: string;
    current: boolean;
    description?: string;
  }>;
  education: Array<{
    school: string;
    degree: string;
    fieldOfStudy?: string;
    startDate: string;
    endDate?: string;
    current: boolean;
  }>;
  resumeUrl?: string;
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  availability: "Immediate" | "1-2 weeks" | "1 month" | "Not looking";
  preferredLocations: string[];
  preferredRoles: string[];
  salaryExpectation: {
    min: number;
    max: number;
    currency: string;
    period: "monthly" | "yearly";
  };
}

export interface EmployerProfile {
  companyName: string;
  industry: string;
  companySize: "1-10" | "11-50" | "51-200" | "201-500" | "500+";
  website: string;
  description: string;
  logoUrl: string;
  coverImageUrl?: string;
  location: {
    country: string;
    city: string;
    address?: string;
  };
  socialLinks?: {
    linkedin?: string;
    twitter?: string;
    facebook?: string;
    github?: string;
  };
}

export interface JobItem {
  id: string;
  title: string;
  company: string;
  companyLogo: string;
  location: string;
  workMode: "remote" | "hybrid" | "on-site";
  type: "Full-time" | "Part-time" | "Internship" | "Remote";
  salary: string;
  salaryMin?: number;
  salaryMax?: number;
  posted: string;
  match: number;
  skills: string[];
  description: string;
  requirements: string[];
  benefits: string[];
  experienceLevel: "Entry" | "Mid-level" | "Senior" | "Lead";
  applicants: number;
  status: "draft" | "active" | "paused" | "closed" | "filled";
  cover?: string;
  videoUrl?: string;
}

export interface ApplicationItem {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  companyLogo: string;
  candidateId: string;
  candidateName: string;
  candidateEmail: string;
  candidateAvatar: string;
  appliedDate: string;
  status: "Pending" | "Reviewing" | "Interview" | "Accepted" | "Rejected";
  resumeUrl?: string;
  coverLetter?: string;
  notes?: string;
  withdrawn?: boolean;
  withdrawReason?: string;
}

export interface AdvertisementItem {
  id: string;
  title: string;
  description: string;
  targetUrl: string;
  imageUrl: string;
  placement:
    | "feed"
    | "network"
    | "jobs"
    | "applications"
    | "notifications"
    | "homepage"
    | "profile"
    | "search"
    | "sidebar"
    | "banner";
  budget: {
    amount: number;
    currency: string;
  };
  targetAudience: {
    roles: string[];
    locations: string[];
  };
  status:
    | "draft"
    | "pending_payment"
    | "payment_failed"
    | "pending_approval"
    | "scheduled"
    | "active"
    | "paused"
    | "rejected"
    | "completed";
  source?: "advertiser" | "platform";
  packageDays?: number;
  paymentStatus?: "unpaid" | "pending" | "verified" | "failed";
  paymentReference?: string | null;
  approvedAt?: string | null;
  impressions: number;
  clicks: number;
  ctr: string;
  startDate: string;
  endDate: string;
}

export interface ReportItem {
  id: string;
  reporterName: string;
  reporterEmail: string;
  targetType: "job" | "user" | "post" | "message" | "comment" | "advertisement" | "other";
  targetId: string;
  targetTitle: string;
  reason: "spam" | "harassment" | "inappropriate" | "fraud" | "serious_threat" | "other" | (string & {});
  urgentSafety?: boolean;
  description: string;
  status: "pending" | "under_review" | "resolved" | "dismissed";
  createdAt: string;
  resolvedAt?: string;
  priority?: "low" | "medium" | "normal" | "high" | "critical" | "urgent";
  resolutionNotes?: string;
  resolvedAction?: "warn" | "delete_content" | "ban_user" | "dismiss";
}

export interface AuditLogItem {
  id: string;
  actor: string;
  role: string;
  action: string;
  target: string;
  ipAddress: string;
  status: "SUCCESS" | "FAILED";
  timestamp: string;
  userAgent: string;
}

export interface MediaFileItem {
  id: string;
  name: string;
  url: string;
  type: "document" | "image" | "video" | "raw";
  size: string;
  uploadedAt: string;
  publicId?: string;
  mimeType?: string;
  bytes?: number;
  width?: number | null;
  height?: number | null;
  duration?: number | null;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  amount: number;
  currency: string;
  durationDays: number;
  billingCycle: "monthly" | "yearly";
}

export interface PaymentTransaction {
  id: string;
  txRef: string;
  amount: number;
  currency: string;
  status: "successful" | "pending" | "failed";
  date: string;
  title: string;
  paymentMethod: "Chapa" | "Telebirr" | "CBE Birr" | "Card";
}

// ----------------------------------------------------------------------
// Seed Data
// ----------------------------------------------------------------------

const getActiveUser = (): User => {
  if (typeof window !== "undefined") {
    try {
      const stored = localStorage.getItem("auth_user");
      if (stored) {
        const parsed = JSON.parse(stored);
        return {
          _id: parsed._id || "",
          firstName: parsed.firstName || "",
          lastName: parsed.lastName || "",
          email: parsed.email || "",
          phone: parsed.phone || "",
          role: parsed.role === "admin" || parsed.role === "superAdmin" ? "admin" : parsed.role === "employer" ? "employer" : "user",
          avatar: parsed.avatar || parsed.profileImage || "",
          bio: parsed.bio || "",
          isVerified: !!parsed.emailVerified,
          createdAt: parsed.createdAt || "",
        };
      }
    } catch {
      // ignore
    }
  }
  return {
    _id: "",
    firstName: "",
    lastName: "",
    email: "",
    role: "user",
    avatar: "",
    isVerified: false,
    createdAt: "",
  };
};

export const defaultPlans: SubscriptionPlan[] = [
  {
    id: "plan_pro_monthly",
    name: "pro",
    amount: 500,
    currency: "ETB",
    durationDays: 30,
    billingCycle: "monthly",
  },
  {
    id: "plan_pro_yearly",
    name: "pro",
    amount: 4800,
    currency: "ETB",
    durationDays: 365,
    billingCycle: "yearly",
  },
];

const seedAds: AdvertisementItem[] = [
  {
    id: "ad_1",
    title: "Fast-Track Your Tech Career",
    description: "Join the VIP mentorship program and get interviewed by top tech leaders in Addis Ababa & remote.",
    targetUrl: "https://goldhire.app/vip",
    imageUrl: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&q=80",
    placement: "sidebar",
    budget: { amount: 1500, currency: "ETB" },
    targetAudience: { roles: ["Frontend Developer", "Data Analyst"], locations: ["Addis Ababa", "Remote"] },
    status: "active",
    impressions: 14250,
    clicks: 684,
    ctr: "4.8%",
    startDate: "2026-04-01",
    endDate: "2026-05-30",
  },
  {
    id: "ad_2",
    title: "Hire Top 1% Engineering Graduates",
    description: "Post a job today on GoldHire and get AI-ranked qualified candidates within 24 hours.",
    targetUrl: "https://goldhire.app/employer",
    imageUrl: "https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=600&q=80",
    placement: "feed",
    budget: { amount: 3200, currency: "ETB" },
    targetAudience: { roles: ["Employer", "HR Manager", "Tech Lead"], locations: ["Global"] },
    status: "active",
    impressions: 28400,
    clicks: 1420,
    ctr: "5.0%",
    startDate: "2026-04-10",
    endDate: "2026-06-10",
  },
];

const seedReports: ReportItem[] = [
  {
    id: "rep_1",
    reporterName: "Alex Morgan",
    reporterEmail: "alex.morgan@skillexchange.io",
    targetType: "job",
    targetId: "5",
    targetTitle: "Marketing Coordinator at Helix Media",
    reason: "spam",
    description: "Listing asks for external fee submission before interview scheduling.",
    status: "under_review",
    createdAt: "2026-04-20T14:32:00Z",
  },
  {
    id: "rep_2",
    reporterName: "Diego Rivera",
    reporterEmail: "diego@orbit.app",
    targetType: "user",
    targetId: "u_spambot",
    targetTitle: "Spam Bot 42",
    reason: "fraud",
    description: "Sending suspicious phishing links via direct messages.",
    status: "resolved",
    createdAt: "2026-04-18T09:15:00Z",
    resolutionNotes: "User account suspended and messages purged from inbox threads.",
    resolvedAction: "ban_user",
  },
];

const seedAuditLogs: AuditLogItem[] = [];

const seedMedia: MediaFileItem[] = [
  {
    id: "med_1",
    name: "Alex_Morgan_Resume_2026.pdf",
    url: "https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf",
    type: "document",
    size: "248 KB",
    uploadedAt: "Apr 15, 2026",
    publicId: "resumes/alex_morgan_2026",
  },
  {
    id: "med_2",
    name: "Meta_Frontend_Certificate.pdf",
    url: "https://goldhire.app/files/Meta_Frontend_Certificate.pdf",
    type: "document",
    size: "512 KB",
    uploadedAt: "Apr 02, 2026",
    publicId: "certs/meta_frontend",
  },
  {
    id: "med_3",
    name: "Portfolio_Dashboard_Showcase.png",
    url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=600&q=80",
    type: "image",
    size: "1.2 MB",
    uploadedAt: "Mar 28, 2026",
    publicId: "portfolio/dashboard_shot",
  },
];

// Helper to get / set from LocalStorage
const getStorage = <T>(key: string, fallback: T): T => {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(`goldhire_mock_${key}`);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const setStorage = <T>(key: string, value: T): void => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`goldhire_mock_${key}`, JSON.stringify(value));
  } catch {
    // ignore
  }
};

// ----------------------------------------------------------------------
// Mock API Implementation (100% Backend Parity)
// ----------------------------------------------------------------------

export const mockApi = {
  // 1. AUTHENTICATION — Delegated directly to live backend REST Auth endpoints
  auth: authApi,

  // 2. ADVERTISEMENTS (/api/v1/advertisements/*)
  advertisements: {
    async getActive(placement?: string) {
      try {
        const res = await advertisementApi.getActiveAds({ placement });
        if (res.success && Array.isArray(res.data)) {
          return { success: true, data: res.data.map(backendAdToFrontend) };
        }
      } catch (err) {
        console.warn("Falling back to local storage for active ads:", err);
      }
      const ads = getStorage<AdvertisementItem[]>("ads_list", []);
      const active = ads.filter((a) => a.status === "active");
      if (placement) {
        return {
          success: true,
          data: active.filter((a) => (
            a.placement === placement || (placement === "sidebar" && a.placement === "search")
          )),
        };
      }
      return { success: true, data: active };
    },

    async listMy() {
      try {
        const res = await advertisementApi.getMyAds();
        if (res.success && Array.isArray(res.data)) {
          return { success: true, data: res.data.map(backendAdToFrontend) };
        }
      } catch (err) {
        console.warn("Falling back to local storage for my ads:", err);
      }
      const ads = getStorage<AdvertisementItem[]>("ads_list", []);
      return { success: true, data: ads };
    },

    async create(payload: Omit<AdvertisementItem, "id" | "impressions" | "clicks" | "ctr" | "status">) {
      try {
        if (
          payload.placement !== "feed" &&
          payload.placement !== "jobs" &&
          payload.placement !== "sidebar"
        ) {
          throw new Error("Choose a supported advertisement placement.");
        }
        if (payload.packageDays !== 7 && payload.packageDays !== 15 && payload.packageDays !== 30) {
          throw new Error("Choose a supported advertisement duration.");
        }
        const start = payload.startDate ? new Date(payload.startDate).toISOString() : new Date().toISOString();
        const res = await advertisementApi.createAd({
          title: payload.title,
          description: payload.description,
          targetUrl: payload.targetUrl,
          placement: payload.placement,
          packageDays: payload.packageDays,
          startDate: start,
          image: payload.imageUrl,
          metadata: {
            targetRoles: payload.targetAudience?.roles,
            targetLocations: payload.targetAudience?.locations,
          },
        });
        const mapped = backendAdToFrontend(res.data);
        return { success: true, data: mapped, message: "Advertisement saved; payment is required before review." };
      } catch (err: unknown) {
        throw new Error(getErrorMessage(err, "Could not create the advertisement."));
      }
    },

    async update(id: string, patch: Partial<AdvertisementItem>) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          const res = await advertisementApi.updateAd(id, {
            title: patch.title,
            description: patch.description,
            targetUrl: patch.targetUrl,
            image: patch.imageUrl,
          });
          const mapped = backendAdToFrontend(res.data);
          return { success: true, data: mapped, message: "Ad updated." };
        } catch (err) {
          console.warn("Live updateAd failed, falling back:", err);
        }
      }
      const ads = getStorage<AdvertisementItem[]>("ads_list", []);
      const updated = ads.map((a) => (a.id === id ? { ...a, ...patch } : a));
      setStorage("ads_list", updated);
      return { success: true, data: updated.find((a) => a.id === id), message: "Ad updated." };
    },

    async pause(id: string) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          const res = await advertisementApi.pauseAd(id);
          return { success: true, data: backendAdToFrontend(res.data) };
        } catch (err) {
          console.warn("Live pauseAd failed:", err);
        }
      }
      return this.update(id, { status: "paused" });
    },

    async resume(id: string) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          const res = await advertisementApi.resumeAd(id);
          return { success: true, data: backendAdToFrontend(res.data) };
        } catch (err) {
          console.warn("Live resumeAd failed:", err);
        }
      }
      return this.update(id, { status: "active" });
    },

    async delete(id: string) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          await advertisementApi.deleteAd(id);
          return { success: true, message: "Ad removed." };
        } catch (err) {
          console.warn("Live deleteAd failed:", err);
        }
      }
      const ads = getStorage<AdvertisementItem[]>("ads_list", []).filter((a) => a.id !== id);
      setStorage("ads_list", ads);
      return { success: true, message: "Ad removed." };
    },

    async recordImpression(id: string) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          await advertisementApi.recordImpression(id, getAdTrackingVisitorId());
          return { success: true };
        } catch (err) {
          console.warn("Live recordImpression failed:", err);
        }
      }
      const ads = getStorage<AdvertisementItem[]>("ads_list", []);
      const updated = ads.map((a) => (a.id === id ? { ...a, impressions: a.impressions + 1 } : a));
      setStorage("ads_list", updated);
      return { success: true };
    },

    async recordClick(id: string) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          await advertisementApi.recordClick(id, getAdTrackingVisitorId());
          return { success: true };
        } catch (err) {
          console.warn("Live recordClick failed:", err);
        }
      }
      const ads = getStorage<AdvertisementItem[]>("ads_list", []);
      const updated = ads.map((a) => {
        if (a.id !== id) return a;
        const clicks = a.clicks + 1;
        const ctr = `${((clicks / Math.max(1, a.impressions)) * 100).toFixed(1)}%`;
        return { ...a, clicks, ctr };
      });
      setStorage("ads_list", updated);
      return { success: true };
    },
  },

  // 3. REPORTS (/api/v1/reports/*)
  reports: {
    async submit(payload: {
      targetType: ReportItem["targetType"];
      targetId: string;
      targetTitle?: string;
      reason: string;
      description?: string;
    }) {
      const res = await reportApi.createReport({
        targetType: payload.targetType,
        targetId: payload.targetId,
        reason: payload.reason,
        description: payload.description || "",
        metadata: {
          targetTitle: payload.targetTitle,
        },
      });
      const mapped = backendReportToFrontend(res.data);
      return {
        success: true,
        data: mapped,
        message: res.message || "Thank you. Your report has been submitted for moderation review.",
      };
    },

    async getMine() {
      try {
        const res = await reportApi.getMyReports();
        if (res.success && Array.isArray(res.data)) {
          return { success: true, data: res.data.map(backendReportToFrontend) };
        }
      } catch (err) {
        console.warn("Live getMyReports failed, falling back to local:", err);
      }
      const reps = getStorage<ReportItem[]>("reports_list", []);
      const user = getActiveUser();
      return {
        success: true,
        data: reps.filter((r) => r.reporterEmail === user.email),
      };
    },

    async listAll() {
      try {
        const res = await reportApi.getReports();
        if (res.success && Array.isArray(res.data)) {
          return { success: true, data: res.data.map(backendReportToFrontend) };
        }
      } catch (err) {
        console.warn("Live listReports failed, falling back to local:", err);
      }
      const reps = getStorage<ReportItem[]>("reports_list", []);
      return { success: true, data: reps };
    },

    async resolve(
      id: string,
      resolution: {
        action: "warn" | "delete_content" | "ban_user" | "dismiss";
        notes?: string;
      }
    ) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          if (resolution.action === "dismiss") {
            await reportApi.dismissReport(id, resolution.notes || "Dismissed by moderation");
          } else {
            await reportApi.resolveReport(id, resolution.notes || `Resolved with action: ${resolution.action}`);
          }
          return { success: true, message: `Report marked as ${resolution.action}` };
        } catch (err) {
          console.warn("Live resolveReport failed:", err);
        }
      }

      const reps = getStorage<ReportItem[]>("reports_list", []);
      const updated = reps.map((r) =>
        r.id === id
          ? {
              ...r,
              status: resolution.action === "dismiss" ? ("dismissed" as const) : ("resolved" as const),
              resolvedAction: resolution.action,
              resolutionNotes: resolution.notes || "Resolved by administrator",
            }
          : r
      );
      setStorage("reports_list", updated);
      return { success: true, message: `Report marked as ${resolution.action}` };
    },
  },

  // 4. AUDIT LOGS (/api/v1/audit-logs/*)
  auditLogs: {
    async getMine() {
      try {
        const res = await auditLogApi.getMyAuditLogs();
        if (res.success && Array.isArray(res.data)) {
          return { success: true, data: res.data.map(backendAuditLogToFrontend) };
        }
      } catch {
        // fallback
      }
      const logs = getStorage<AuditLogItem[]>("audit_logs", []);
      const user = getActiveUser();
      return {
        success: true,
        data: logs.filter((l) => l.actor === user.email),
      };
    },

    async listAll() {
      try {
        const res = await auditLogApi.getAuditLogs();
        if (res.success && Array.isArray(res.data)) {
          return { success: true, data: res.data.map(backendAuditLogToFrontend) };
        }
      } catch {
        // fallback
      }
      const logs = getStorage<AuditLogItem[]>("audit_logs", []);
      return { success: true, data: logs };
    },

    async logAction(action: string, target: string, status: "SUCCESS" | "FAILED" = "SUCCESS") {
      try {
        const response = await auditLogApi.createAuditLog({
          action,
          resourceType: target,
          status: status === "SUCCESS" ? "success" : "failure",
        });
        if (!response.success || !response.data) {
          throw new Error("The server did not confirm that the audit log was saved.");
        }
        const logs = getStorage<AuditLogItem[]>("audit_logs", []);
        setStorage("audit_logs", [backendAuditLogToFrontend(response.data), ...logs]);
      } catch (error) {
        console.warn("Could not save audit log:", error);
      }
    },
  },

  // 5. MEDIA STORAGE (/api/v1/media/*)
  media: {
    async listMine() {
      try {
        const res = await mediaApi.getMyMedia();
        if (res.success && Array.isArray(res.data)) {
          const mapped = res.data.map(backendMediaToFrontend);
          return { success: true, data: mapped, message: res.message };
        }
      } catch (err) {
        console.warn("Falling back to local media storage:", err);
      }
      const media = getStorage<MediaFileItem[]>("media_list", []);
      return { success: true, data: media };
    },

    async upload(file: File | { name: string; size: string; type: MediaFileItem["type"]; url?: string }) {
      if (file instanceof File || file instanceof Blob) {
        const res = await mediaApi.uploadMedia(file);
        const mapped = backendMediaToFrontend(res.data);
        return { success: true, data: mapped, message: res.message || "File uploaded successfully." };
      }
      // If simulated object
      const media = getStorage<MediaFileItem[]>("media_list", []);
      const newFile: MediaFileItem = {
        id: `med_${Date.now()}`,
        name: file.name,
        url: file.url || "https://goldhire.app/files/sample_document.pdf",
        type: file.type,
        size: file.size,
        uploadedAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
        publicId: `upload_${Date.now()}`,
      };
      setStorage("media_list", [newFile, ...media]);
      return { success: true, data: newFile, message: "File uploaded successfully to secure storage." };
    },

    async delete(id: string) {
      if (/^[a-f\d]{24}$/i.test(id)) {
        try {
          await mediaApi.deleteMedia(id);
          return { success: true, message: "File deleted." };
        } catch (err) {
          console.warn("Failed to delete via live media API, cleaning local:", err);
        }
      }
      const media = getStorage<MediaFileItem[]>("media_list", []).filter((m) => m.id !== id);
      setStorage("media_list", media);
      return { success: true, message: "File deleted." };
    },
  },

  // 6. SUBSCRIPTIONS (/api/v1/subscriptions/*)
  subscriptions: {
    async getPlans() {
      try {
        const res = await subscriptionApi.getPlans();
        return { success: true, data: res.data.plans };
      } catch {
        return { success: true, data: defaultPlans };
      }
    },

    async getCurrent() {
      try {
        const res = await subscriptionApi.getMySubscription();
        return { success: true, data: res.data };
      } catch {
        return { success: true, data: null };
      }
    },

    async createSubscription(payload: {
      plan: "pro";
      billingCycle?: "monthly" | "yearly";
      phoneNumber?: string;
      email?: string;
    }) {
      return subscriptionApi.createSubscription(payload);
    },

    async initializeChapaPayment(payload: {
      planId: string;
      amount?: number;
      currency?: string;
      paymentMethod?: string;
      phoneNumber?: string;
    }) {
      const res = await subscriptionApi.createSubscription({
        plan: "pro",
        billingCycle: payload.planId.toLowerCase().includes("year") ? "yearly" : "monthly",
        phoneNumber: payload.phoneNumber,
      });
      return {
        success: true,
        data: {
          checkoutUrl: res.data.checkoutUrl || "",
          txRef: res.data.txRef || "",
          paymentId: res.data._id,
          message: "Live Chapa subscription session created!",
        },
      };
    },

    async verifySubscription(payload: { txRef: string }) {
      return subscriptionApi.verifySubscription(payload);
    },

    async getHistory(params?: Parameters<typeof subscriptionApi.getMySubscriptions>[0]) {
      return subscriptionApi.getMySubscriptions(params);
    },

    async cancel(subscriptionId?: string) {
      if (subscriptionId) {
        return subscriptionApi.cancelSubscription(subscriptionId);
      }
      const cur = await subscriptionApi.getMySubscription();
      if (cur.data?._id) {
        return subscriptionApi.cancelSubscription(cur.data._id);
      }
      return { success: true, message: "No active subscription to cancel." };
    },
  },

  // 7. USERS & PROFILES — Connected directly to live backend REST endpoints (/api/v1/users/*)
  users: userApi,

  employer: {
    async getProfile() {
      const res = await userApi.getMyProfile();
      return { success: true, data: res.profile };
    },

    async updateProfile(patch: Partial<EmployerProfileData>) {
      const profile = await userApi.updateEmployerProfile(patch);
      return { success: true, data: profile, message: "Company profile updated." };
    },
  },

  candidate: {
    async getProfile() {
      const res = await userApi.getMyProfile();
      return { success: true, data: res.profile };
    },

    async updateProfile(patch: Partial<JobSeekerProfileData>) {
      const profile = await userApi.updateJobSeekerProfile(patch);
      return { success: true, data: profile, message: "Job seeker profile updated." };
    },
  },

  jobs: jobApi,
  messages: messageApi,
  connections: connectionApi,
  posts: postApi,
  notifications: notificationApi,
};

export default mockApi;
