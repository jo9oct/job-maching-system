import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from "react";
import {
  notifications as seedNotifs,
  posts as seedPosts,
  candidate as seedCandidate,
  type Job,
  type Application,
  type Message,
  type Notification,
  type Post,
  type PostAttachment,
  type Experience,
  type Education,
} from "@/lib/mockData";
import {
  mockApi,
  type ReportItem,
  type AdvertisementItem,
  type AuditLogItem,
  type MediaFileItem,
  type EmployerProfile,
} from "@/lib/mockApi";
import { userApi, parseYearsToDates, type UpdateUserPayload, type JobSeekerDocumentItem, type JobSeekerProfileData } from "@/lib/userApi";
import { AUTH_STATE_CHANGED_EVENT, backendRoleToFrontend, tokenStorage } from "@/lib/authApi";
import { getPreferredProfileImage } from "@/lib/profileMedia";
import { getActiveRole } from "@/lib/authRedirect";
import { jobApi, mapEmploymentTypeToBackend } from "@/lib/jobApi";
import { applicationApi, mapFrontendStatusToBackend } from "@/lib/applicationApi";
import { recommendationApi } from "@/lib/recommendationApi";
import { subscriptionApi, type BackendSubscription } from "@/lib/subscriptionApi";
import { messageApi, type BackendMessage, type ConversationSummary } from "@/lib/messageApi";
import { connectionApi, type BackendConnection, type ConnectionStatusResult } from "@/lib/connectionApi";
import { postApi, backendPostToFrontend, uploadPostAttachments, type BackendPost } from "@/lib/postApi";
import { notificationApi, backendNotificationToFrontend, type BackendNotification } from "@/lib/notificationApi";
import { mediaApi, backendMediaToFrontend, type BackendMedia, type MediaPagination, type MediaQuery } from "@/lib/mediaApi";
import { advertisementApi, backendAdToFrontend, type BackendAdvertisement } from "@/lib/advertisementApi";
import { reportApi, backendReportToFrontend, type BackendReport } from "@/lib/reportApi";
import type { ReportListQuery } from "@/lib/reportApi";
import { translate } from "@/lib/language";
import { adminApi, type AdminSystemSettingItem } from "@/lib/adminApi";
import { platformSettingsApi } from "@/lib/platformSettingsApi";
import { auditLogApi, backendAuditLogToFrontend, type BackendAuditLog } from "@/lib/auditLogApi";
import { getErrorMessage } from "@/lib/errorMessage";
import { toast } from "sonner";

export type Role = "user" | "employer" | "admin";

const readAccountRoles = (): Role[] => {
  if (typeof window === "undefined") return [];
  try {
    const account = JSON.parse(localStorage.getItem("auth_user") || "null");
    const assignedRoles = Array.isArray(account?.roles)
      ? account.roles
      : account?.role
        ? [account.role]
        : [];
    const mappedRoles: Role[] = assignedRoles
      .filter((assignedRole: unknown): assignedRole is string => typeof assignedRole === "string")
      .map((assignedRole: string): Role => backendRoleToFrontend(assignedRole));
    return Array.from(new Set<Role>(mappedRoles));
  } catch {
    return [];
  }
};

type Connection = { name: string; status: "none" | "pending" | "connected" };
export type MessageReply = { id: string; from: "me" | "them"; text: string };
export type ConvMessage = { id?: string; from: "me" | "them"; text: string; time: string; date: string; readAt?: string | null; deliveryStatus?: "sending"; replyTo?: MessageReply; attachment?: { name: string; type: string; url?: string | null; publicId?: string | null; mimeType?: string | null; size?: number | null } };
export type Reply = { author: string; text: string; time: string };
export type Comment = { id: string; author: string; avatar?: string; text: string; time: string; replies: Reply[]; userId?: string };
export type ConnReq = {
  name: string;
  avatar: string;
  role: string;
  mutual: number;
  time: string;
  id?: string;
  connectionId?: string;
  userId?: string;
  email?: string;
  status?: string;
};

type Candidate = typeof seedCandidate;

const emptyCandidate: Candidate = {
  ...seedCandidate,
  name: "",
  title: "",
  location: "",
  avatar: "",
  cover: "",
  bio: "",
  skills: [],
  education: [],
  experience: [],
  certifications: [],
  interests: [],
  languages: [],
  profileViews: 0,
  searchAppearances: 0,
};

export type Project = { name: string; desc: string; tech: string; url?: string; repo?: string };
export type Achievement = { title: string; kind: string; year: string; detail?: string };
export type DocItem = { name: string; kind: "CV/Resume" | "Certificate" | "Portfolio" | "Document"; url?: string; added: string };
export type SkillMeta = { level: "Beginner" | "Intermediate" | "Advanced" | "Expert"; endorsements: number };
export type CertMeta = { org: string; issued: string; credId?: string; url?: string };
export type ProfessionalInfo = {
  department: string; employeeId: string; manager: string;
  joiningDate: string; employmentType: string; workStatus: string;
  email: string; phone: string; company: string; careerSummary: string;
};

const seedProfessional: ProfessionalInfo = {
  department: "Engineering",
  employeeId: "SE-10842",
  manager: "Sarah Chen",
  joiningDate: "Feb 2026",
  employmentType: "Full-time",
  workStatus: "Active",
  email: "alex.morgan@skillexchange.io",
  phone: "+1 (415) 555-0142",
  company: "Acme Studios",
  careerSummary: "Frontend-focused engineer with a product mindset, moving from internships into full-time delivery of accessible React applications.",
};

const emptyProfessional: ProfessionalInfo = {
  department: "",
  employeeId: "",
  manager: "",
  joiningDate: "",
  employmentType: "",
  workStatus: "",
  email: "",
  phone: "",
  company: "",
  careerSummary: "",
};

type Ctx = {
  role: Role; accountRoles: Role[]; setRole: (r: Role) => void;
  authUserId: string | null;
  isVip: boolean; upgradeVip: () => void;
  currentSubscription: BackendSubscription | null;
  refreshSubscription: () => Promise<void>;
  cancelSubscription: (id?: string) => Promise<void>;

  jobs: Job[]; jobsLoading: boolean; jobsError: string | null; refreshJobs: () => Promise<void>;
  savedIds: string[]; appliedIds: string[]; reportedJobs: string[];
  toggleSave: (jobId: string) => void;
  applyToJob: (jobId: string, options: { resumeUrl?: string; coverLetter: string }) => Promise<Application>;
  updateApplicationStatus: (appId: string, status: Application["status"], notes?: string) => void;
  withdrawApplication: (appId: string, reason?: string) => void;
  postJob: (job: Job) => Job;
  reportJob: (jobId: string) => void;
  removeJob: (jobId: string) => void;

  applications: Application[];
  refreshApplications: () => Promise<void>;

  reports: ReportItem[];
  reportsLoading: boolean;
  refreshReports: (query?: ReportListQuery) => Promise<void>;
  submitReport: (
    r: Omit<ReportItem, "id" | "createdAt" | "status" | "resolvedAt" | "priority" | "urgentSafety" | "resolutionNotes" | "resolvedAction" | "reporterName" | "reporterEmail">
      & { reporterName?: string; reporterEmail?: string },
  ) => Promise<ReportItem>;
  resolveReport: (id: string, action?: ReportItem["resolvedAction"], notes?: string) => Promise<void>;
  startReportReview: (id: string) => Promise<void>;
  dismissReport: (id: string, notes?: string) => Promise<void>;
  deleteReport: (id: string) => Promise<void>;

  ads: AdvertisementItem[];
  activeAds: AdvertisementItem[];
  adsLoading: boolean;
  refreshAds: (params?: Pick<import("@/lib/advertisementApi").ListAdsQuery, "status" | "placement" | "page" | "limit">) => Promise<void>;
  refreshActiveAds: (placement?: string) => Promise<void>;
  updateAd: (id: string, patch: Partial<AdvertisementItem>) => Promise<AdvertisementItem>;
  toggleAdStatus: (id: string) => Promise<void>;
  activateAd: (id: string) => Promise<void>;
  rejectAd: (id: string) => Promise<void>;
  deleteAd: (id: string) => Promise<void>;

  mediaFiles: MediaFileItem[];
  mediaLoading: boolean;
  mediaMeta: MediaPagination | null;
  refreshMedia: (query?: MediaQuery) => Promise<void>;
  uploadMediaFile: (file: File | { name: string; size: string; type: MediaFileItem["type"]; url?: string }, customName?: string) => Promise<MediaFileItem>;
  updateMediaFile: (id: string, name: string) => Promise<MediaFileItem>;
  replaceMediaFile: (id: string, file: File, name: string) => Promise<MediaFileItem>;
  deleteMediaFile: (id: string) => Promise<void>;

  auditLogs: AuditLogItem[];
  auditLogsLoading: boolean;
  refreshAuditLogs: () => Promise<void>;
  addAuditLog: (action: string, target: string) => void;

  employerProfile: EmployerProfile;
  updateEmployerProfile: (patch: Partial<EmployerProfile>) => void;

  systemSettings: Record<string, string | number | boolean>;
  systemSettingsLoading: boolean;
  refreshSystemSettings: () => Promise<void>;
  updateSystemSetting: (key: string, val: string | number | boolean) => Promise<void>;

  posts: Post[]; likedPostIds: string[];
  toggleLike: (postId: string) => Promise<void>;
  addPost: (content: string, attachments?: PostAttachment[], visibility?: "public" | "connections" | "private") => Promise<Post | null>;
  updatePost: (postId: string, content: string, visibility?: "public" | "connections" | "private") => Promise<void>;
  removePost: (postId: string) => Promise<void>;
  reportPost: (postId: string) => void;
  comments: Record<string, Comment[]>;
  addComment: (postId: string, text: string) => Promise<void>;
  deleteComment: (postId: string, commentId: string) => Promise<void>;
  addReply: (postId: string, commentId: string, text: string) => void;
  sharePost: (postId: string) => Promise<void>;
  refreshPosts: (query?: { search?: string; authorId?: string; sortBy?: "recent" | "relevant" }) => Promise<void>;

  messages: Message[]; conversations: Record<string, ConvMessage[]>;
  sendMessage: (convId: string, text: string, attachment?: File, replyTo?: MessageReply, onUploadProgress?: (percentage: number) => void) => Promise<void>;
  ensureConversation: (name: string, avatar?: string, partnerId?: string) => string;
  removeConversation: (partnerId: string) => void;
  markConvRead: (convId: string) => Promise<void>;
  refreshMessages: () => Promise<void>;
  loadConversationThread: (partnerId: string) => Promise<boolean>;
  deleteMessage: (messageId: string, convId?: string) => Promise<void>;

  notifications: Notification[];
  markAllNotifsRead: () => Promise<void>;
  markNotifRead: (id: string) => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  refreshNotifications: (query?: { unreadOnly?: boolean }) => Promise<void>;
  createNotification: (payload: { title: string; message: string; type?: string; recipientId?: string }) => Promise<void>;
  unreadNotifCount: number;

  // network — full request system
  connections: Record<string, Connection["status"]>;
  toggleConnect: (name: string) => void;
  incomingRequests: ConnReq[];
  outgoingRequests: ConnReq[];
  liveConnections: BackendConnection[];
  refreshConnections: () => Promise<void>;
  sendRequest: (p: Omit<ConnReq, "time"> | string) => Promise<void>;
  acceptRequest: (nameOrId: string) => Promise<void>;
  declineRequest: (nameOrId: string) => Promise<void>;
  withdrawRequest: (nameOrId: string) => Promise<void>;
  removeConnection: (nameOrId: string) => Promise<void>;
  getConnectionStatus: (userId: string) => Promise<ConnectionStatusResult>;

  candidate: Candidate; updateCandidate: (patch: Partial<Candidate>) => Promise<void>;
  setAvatar: (dataUrl: string) => Promise<void>;
  setCover: (url: string) => Promise<void>;
  addSkill: (s: string) => void; removeSkill: (s: string) => void;
  addExperience: (e: Experience) => void; removeExperience: (idx: number) => void;
  addEducation: (e: Education) => void; removeEducation: (idx: number) => void;
  addCertification: (c: string) => void; removeCertification: (c: string) => void;
  addInterest: (s: string) => void; removeInterest: (s: string) => void;
  addLanguage: (s: string) => void; removeLanguage: (s: string) => void;

  // saved posts (feed)
  savedPostIds: string[]; toggleSavePost: (postId: string) => void;

  // rich employee profile
  projects: Project[]; addProject: (p: Project) => void; removeProject: (idx: number) => void;
  achievements: Achievement[]; addAchievement: (a: Achievement) => void; removeAchievement: (idx: number) => void;
  documents: DocItem[]; addDocument: (d: DocItem) => Promise<void>; removeDocument: (idx: number) => void;
  skillMeta: Record<string, SkillMeta>; setSkillLevel: (skill: string, level: SkillMeta["level"]) => void; endorseSkill: (skill: string) => void;
  certMeta: Record<string, CertMeta>; setCertMeta: (name: string, meta: CertMeta) => void;
  professional: ProfessionalInfo; updateProfessional: (patch: Partial<ProfessionalInfo>) => void;
  profileCompletion: number;

  searchQuery: string; setSearchQuery: (q: string) => void;

  settings: Record<string, boolean>; toggleSetting: (key: string, val?: boolean) => void;

  feedback: { id: string; from: string; text: string; rating: number; reports: number; status: "ok" | "warning" | "blocked" | "resolved" }[];
  reportFeedback: (id: string) => void;
  resolveFeedback: (id: string) => void;
  removeFeedback: (id: string) => void;

  promotedJobs: string[]; togglePromoteJob: (id: string) => void;
};

const AppCtx = createContext<Ctx | undefined>(undefined);

const readLocalValue = <T,>(key: string, init: T): T => {
  if (typeof window === "undefined") return init;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : init;
  } catch {
    return init;
  }
};

const useLocal = <T,>(key: string, init: T): [T, (v: T | ((p: T) => T)) => void] => {
  const initRef = useRef(init);
  initRef.current = init;
  const [stored, setStored] = useState(() => ({
    key,
    value: readLocalValue(key, init),
  }));
  const value = stored.key === key ? stored.value : readLocalValue(key, init);

  useEffect(() => {
    if (stored.key !== key) {
      setStored({ key, value });
      return;
    }
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
  }, [key, stored, value]);

  const setValue = useCallback((next: T | ((p: T) => T)) => {
    setStored((current) => {
      const currentValue = current.key === key
        ? current.value
        : readLocalValue(key, initRef.current);
      const nextValue = typeof next === "function"
        ? (next as (previous: T) => T)(currentValue)
        : next;
      return { key, value: nextValue };
    });
  }, [key]);

  return [value, setValue];
};

const useAccountLocal = <T,>(key: string, init: T, userId: string | null) =>
  useLocal(`${key}:${userId || "guest"}`, init);

const readAuthUserId = (): string | null => {
  if (typeof window === "undefined") return null;
  try {
    const user = JSON.parse(localStorage.getItem("auth_user") || "null");
    const id = user?._id || user?.id;
    return typeof id === "string" && id.length > 0 ? id : null;
  } catch {
    return null;
  }
};

const todayKey = () => new Date().toDateString();

const seedIncoming: ConnReq[] = [];

export const AppStoreProvider = ({ children }: { children: ReactNode }) => {
  // ------------------------------------------------------------------
  // 1. ALL STATE HOOKS (Declared upfront to prevent TDZ reference bugs)
  // ------------------------------------------------------------------
  const [authUserId, setAuthUserId] = useState(readAuthUserId);
  const [authRevision, setAuthRevision] = useState(0);
  const [accountRoles, setAccountRoles] = useState<Role[]>(readAccountRoles);
  const useUserLocal = <T,>(key: string, init: T) =>
    useAccountLocal(key, init, authUserId);

  useEffect(() => {
    const refreshAuthState = () => {
      setAuthUserId(readAuthUserId());
      setAccountRoles(readAccountRoles());
      setAuthRevision((revision) => revision + 1);
    };
    window.addEventListener(AUTH_STATE_CHANGED_EVENT, refreshAuthState);
    return () => window.removeEventListener(AUTH_STATE_CHANGED_EVENT, refreshAuthState);
  }, []);

  const [rawRole, setRoleState] = useUserLocal<string>("jm_role", "user");
  const selectedRole: Role = rawRole === "admin" ? "admin" : rawRole === "employer" ? "employer" : "user";
  const role = getActiveRole(selectedRole, accountRoles);
  const [isVip, setVip] = useUserLocal<boolean>("jm_vip", false);
  const [currentSubscription, setCurrentSubscription] = useState<BackendSubscription | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [savedIds, setSavedIds] = useUserLocal<string[]>("jm_saved", ["1", "3"]);
  const [appliedIds, setAppliedIds] = useState<string[]>([]);
  const [reportedJobs, setReportedJobs] = useUserLocal<string[]>("jm_reported_jobs", []);
  const [applications, setApplications] = useState<Application[]>([]);
  const [posts, setPosts] = useUserLocal<Post[]>("jm_posts_v2", []);
  const [likedPostIds, setLiked] = useUserLocal<string[]>("jm_liked", []);
  const [comments, setComments] = useUserLocal<Record<string, Comment[]>>("jm_comments_v2", {});
  const [messages, setMessages] = useUserLocal<Message[]>("jm_messages", []);
  const [conversations, setConversations] = useUserLocal<Record<string, ConvMessage[]>>("jm_convs_v2", {});
  const [notifications, setNotifications] = useUserLocal<Notification[]>("jm_notifs_v2", []);
  const [connections, setConnections] = useUserLocal<Record<string, Connection["status"]>>("jm_conns", {});
  const [incomingRequests, setIncoming] = useUserLocal<ConnReq[]>("jm_incoming_v2", seedIncoming);
  const [outgoingRequests, setOutgoing] = useUserLocal<ConnReq[]>("jm_outgoing_v2", []);
  const [liveConnections, setLiveConnections] = useState<BackendConnection[]>([]);
  const [candidate, setCandidate] = useUserLocal<Candidate>(
    "jm_candidate",
    authUserId ? emptyCandidate : seedCandidate
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [settings, setSettings] = useUserLocal<Record<string, boolean>>("jm_settings", {
    "notif.matches": true, "notif.applications": true, "notif.messages": true, "notif.marketing": false,
    "privacy.visible": true, "privacy.online": true, "privacy.dm.connections": false,
    "feed.autoplay": true, "feed.suggestions": true, "ads.showAds": true,
  });
  const [feedback, setFeedback] = useUserLocal<Ctx["feedback"]>("jm_feedback", [
    { id: "f1", from: "Alex Morgan", text: "Great experience interviewing at Acme — quick and respectful.", rating: 5, reports: 0, status: "ok" },
    { id: "f2", from: "Sarah Chen", text: "Very high quality candidates from this platform!", rating: 5, reports: 0, status: "ok" },
    { id: "f3", from: "Diego Rivera", text: "Reported spam job posting — please review.", rating: 1, reports: 62, status: "warning" },
    { id: "f4", from: "Anonymous", text: "Suspicious recruiter sent phishing link.", rating: 1, reports: 112, status: "blocked" },
  ]);

  const [promotedJobs, setPromotedJobs] = useUserLocal<string[]>("jm_promoted_jobs", []);
  const [savedPostIds, setSavedPostIds] = useUserLocal<string[]>("jm_saved_posts", []);
  const [projects, setProjects] = useUserLocal<Project[]>("jm_projects", []);
  const [achievements, setAchievements] = useUserLocal<Achievement[]>("jm_achievements", []);
  const [documents, setDocuments] = useUserLocal<DocItem[]>(
    "jm_documents",
    authUserId
      ? []
      : [{ name: "Alex_Morgan_Resume_2026.pdf", kind: "CV/Resume", url: "https://goldhire.app/files/Alex_Morgan_Resume_2026.pdf", added: "Apr 2026" }]
  );
  const [skillMeta, setSkillMeta] = useUserLocal<Record<string, SkillMeta>>("jm_skill_meta", {});
  const [certMeta, setCertMetaState] = useUserLocal<Record<string, CertMeta>>("jm_cert_meta", {});
  const [professional, setProfessional] = useUserLocal<ProfessionalInfo>(
    "jm_professional",
    authUserId ? emptyProfessional : seedProfessional
  );

  const refreshJobs = useCallback(async () => {
    setJobsLoading(true);
    setJobsError(null);
    try {
      const result = await jobApi.searchJobs({ limit: 100 });
      setJobs(result.jobs);
    } catch (error) {
      setJobs([]);
      setJobsError(
        error instanceof Error ? error.message : "Unable to load jobs from the database."
      );
      throw error;
    } finally {
      setJobsLoading(false);
    }
  }, []);

  const [reports, setReports] = useUserLocal<ReportItem[]>("jm_reports_v2", []);
  const [reportsLoading, setReportsLoading] = useState(false);

  const [ads, setAds] = useUserLocal<AdvertisementItem[]>("jm_ads_v2", []);
  const [activeAds, setActiveAds] = useState<AdvertisementItem[]>([]);
  const [adsLoading, setAdsLoading] = useState(false);

  const [mediaFiles, setMediaFiles] = useUserLocal<MediaFileItem[]>("jm_media_v2", []);
  const [mediaLoading, setMediaLoading] = useState(false);
  const [mediaMeta, setMediaMeta] = useState<MediaPagination | null>(null);

  const [auditLogs, setAuditLogs] = useUserLocal<AuditLogItem[]>("jm_audit_logs_v2", []);
  const [auditLogsLoading, setAuditLogsLoading] = useState(false);

  const [employerProfile, setEmployerProfile] = useUserLocal<EmployerProfile>(
    "jm_employer_profile_v1",
    authUserId
      ? {
          companyName: "",
          industry: "",
          companySize: "1-10",
          website: "",
          description: "",
          logoUrl: "",
          coverImageUrl: "",
          location: { country: "", city: "", address: "" },
        }
      : {
          companyName: "Acme Studios",
          industry: "Technology & Software",
          companySize: "51-200",
          website: "https://acmestudios.example.com",
          description: "Next-generation digital studio building collaborative creative software used by millions worldwide.",
          logoUrl: "https://api.dicebear.com/7.x/shapes/svg?seed=acme&backgroundColor=f59e0b",
          coverImageUrl: "",
          location: {
            country: "Ethiopia / Global",
            city: "Addis Ababa",
            address: "Bole Sub-city, Woreda 03",
          },
          socialLinks: {
            linkedin: "https://linkedin.com/company/acmestudios",
            twitter: "https://twitter.com/acmestudios",
          },
        }
  );

  const [systemSettings, setSystemSettings] = useLocal<Record<string, string | number | boolean>>("jm_system_settings_v2", {
    maintenanceMode: false,
    maintenanceMessage: "The platform is in scheduled maintenance. Some features may be temporarily unavailable.",
    registrationOpen: true,
    emailVerificationRequired: true,
    platformFeePercent: 5,
    maxUploadSizeMb: 10,
    maxMessageAttachmentSizeMb: 10,
    aiModelDefault: "gemini-3-flash",
    chapaCurrency: "ETB",
    supportEmail: "support@goldhire.app",
  });
  const [systemSettingsLoading, setSystemSettingsLoading] = useState(false);

  useEffect(() => {
    setCurrentSubscription(null);
    setLiveConnections([]);
  }, [authRevision]);

  // ------------------------------------------------------------------
  // 1.5 REAL BACKEND PROFILE, JOBS & APPLICATIONS SYNC
  // ------------------------------------------------------------------
  useEffect(() => {
    let active = true;

    // 0. Fetch live posts from backend database
    postApi.getPosts({ limit: 50 })
      .then((res) => {
        if (res.data?.posts) {
          const raw = res.data.posts;
          setPosts(raw.map(backendPostToFrontend));
          const commentsMap: Record<string, Comment[]> = {};
          raw.forEach((bp) => {
            if (bp.comments && bp.comments.length > 0) {
              commentsMap[bp._id] = bp.comments.map((bc) => {
                const u = typeof bc.userId === "object" ? bc.userId : (typeof bc.user === "object" ? bc.user : null);
                const authorName = u ? `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email || "User" : "User";
                const authorAvatar = u?.profilePicture || u?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;
                return {
                  id: bc._id,
                  author: authorName,
                  avatar: authorAvatar,
                  text: bc.content,
                  time: bc.createdAt ? new Date(bc.createdAt).toLocaleDateString([], { month: "short", day: "numeric" }) : "now",
                  replies: [],
                  userId: u?._id || (typeof bc.userId === "string" ? bc.userId : undefined),
                };
              });
            }
          });
          setComments((prev) => ({ ...prev, ...commentsMap }));
        }
      })
      .catch(() => {});

    void refreshJobs().catch(() => {});

    // Fetch live active advertisements (public)
    advertisementApi.getActiveAds()
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          const mapped = res.data.map(backendAdToFrontend);
          setActiveAds(mapped);
        }
      })
      .catch(() => {});

    const token = tokenStorage.get();
    if (!token) {
      return () => {
        active = false;
      };
    }

    // Fetch live notifications
    notificationApi.getNotifications({ limit: 50 })
      .then((res) => {
        if (res.data) {
          setNotifications(res.data.map(backendNotificationToFrontend));
        }
      })
      .catch(() => {});

    // Fetch live advertisements (all advertisements for admins)
    const fetchAdvertisementsPromise = role === "admin"
      ? adminApi.listAdvertisements({ limit: 100 })
      : advertisementApi.getMyAds();
    fetchAdvertisementsPromise
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setAds(res.data.map(backendAdToFrontend));
        }
      })
      .catch(() => {});

    // Fetch live user media gallery
    mediaApi.getMyMedia({ page: 1, limit: 20 })
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setMediaFiles(res.data.map(backendMediaToFrontend));
          setMediaMeta(res.meta || null);
        }
      })
      .catch(() => {});

    // Fetch live reports & moderation tickets
    const fetchReportsPromise = role === "admin" ? reportApi.getReports() : reportApi.getMyReports();
    fetchReportsPromise
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setReports(res.data.map(backendReportToFrontend));
        }
      })
      .catch(() => {});

    // Fetch live audit logs
    const fetchAuditLogsPromise = role === "admin" ? auditLogApi.getAuditLogs() : auditLogApi.getMyAuditLogs();
    fetchAuditLogsPromise
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          setAuditLogs(res.data.map(backendAuditLogToFrontend));
        }
      })
      .catch(() => {});

    // Fetch live system settings for admin
    if (role === "admin") {
      adminApi.listSystemSettings()
        .then((res) => {
          if (res.success && Array.isArray(res.data)) {
            const mapped: Record<string, string | number | boolean> = {};
            for (const item of res.data) {
              if (typeof item.value === "string" || typeof item.value === "number" || typeof item.value === "boolean") {
                mapped[item.key] = item.value;
              }
            }
            setSystemSettings((p) => ({ ...p, ...mapped }));
          }
        })
        .catch(() => {});
    }

    // 2. Fetch live applications based on active role
    if (role === "employer") {
      applicationApi.getEmployerApplications()
        .then((res) => {
          if (res.applications) {
            setApplications(res.applications);
          }
        })
        .catch(() => {});
    } else if (role === "user") {
      applicationApi.getMyApplications()
        .then((res) => {
          if (res.applications) {
            setApplications(res.applications);
            setAppliedIds(res.applications.map((a) => a.jobId));
          }
        })
        .catch(() => {});

      // Fetch live AI job matches to replace random mock match scores with real scores
      recommendationApi.getJobMatches()
        .then((matches) => {
          if (matches && matches.length > 0) {
            setJobs((prevJobs) =>
              prevJobs.map((j) => {
                const m = matches.find((item) => item.jobId === j.id);
                return m ? { ...j, match: m.score } : j;
              })
            );
          }
        })
        .catch(() => {});
    }

    // 3. Fetch user profile
    userApi.getMyProfile()
      .then((res) => {
        if (!res || !res.user) return;
        const user = res.user;
        if (!active) return;
        if (typeof user.notificationPreferences?.jobRecommendations === "boolean") {
          setSettings((previous) => ({
            ...previous,
            "notif.matches": user.notificationPreferences!.jobRecommendations,
          }));
        }
        const showAdsPreference = user.advertisementPreferences?.showAds;
        if (typeof showAdsPreference === "boolean") {
          setSettings((previous) => ({
            ...previous,
            "ads.showAds": showAdsPreference,
          }));
        }
        const responseUserId = String(user._id || "");
        if (!responseUserId) return;
        if (responseUserId !== authUserId) {
          setAuthUserId(responseUserId);
          return;
        }
        const profile = res.profile;

        const fullName = `${user.firstName || ""} ${user.lastName || ""}`.trim() || user.userName || "";
        const locationStr = typeof user.location === "object" && user.location
          ? [user.location.city, user.location.country].filter(Boolean).join(", ")
          : (typeof user.location === "string" ? user.location : "");

        if (user.role === "job_seeker" && profile && "skills" in profile) {
          setCandidate((prev) => ({
            ...prev,
            name: fullName || prev.name,
            profileViews: user.profileViews ?? prev.profileViews,
            title: typeof profile?.headline === "string"
              ? profile.headline
              : (typeof user.headline === "string" ? user.headline : prev.title),
            bio: typeof user.bio === "string" ? user.bio : (profile?.professionalSummary ?? prev.bio),
            location: user.location != null ? locationStr : prev.location,
            skills: Array.isArray(profile?.skills) ? profile.skills : prev.skills,
            avatar: getPreferredProfileImage(user.profileImage, user.avatarUrl, user.avatar) || prev.avatar,
            cover: user.coverImage || user.cover || prev.cover,
            interests: Array.isArray(profile?.interests) ? profile.interests : (prev.interests ?? []),
            languages: Array.isArray(profile?.languages) ? profile.languages : prev.languages,
            experience: Array.isArray(profile.experience) ? profile.experience.map((e) => ({
              company: e.company || "",
              role: e.position || "",
              years: e.startDate ? `${new Date(e.startDate).getFullYear()} – ${e.current ? "Present" : (e.endDate ? new Date(e.endDate).getFullYear() : "")}` : "Present",
              desc: e.description || "",
            })) : prev.experience,
            education: Array.isArray(profile.education) ? profile.education.map((ed) => ({
              school: ed.institution || "",
              degree: ed.degree || "",
              years: ed.startDate ? `${new Date(ed.startDate).getFullYear()} – ${ed.endDate ? new Date(ed.endDate).getFullYear() : ""}` : "—",
              gpa: ed.fieldOfStudy ? `Major in ${ed.fieldOfStudy}` : "",
            })) : prev.education,
            certifications: Array.isArray(profile.certifications) ? profile.certifications.map((c) => c.name) : prev.certifications,
          }));

          if (profile?.certifications && profile.certifications.length > 0) {
            const newMeta: Record<string, CertMeta> = {};
            profile.certifications?.forEach((c) => {
              if (typeof c === "object" && c.name) {
                newMeta[c.name] = {
                  org: c.issuingOrganization || "",
                  issued: c.issueDate ? new Date(c.issueDate).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "",
                  credId: c.credentialId || "",
                  url: c.credentialUrl || "",
                };
              }
            });
            if (Object.keys(newMeta).length > 0) {
              setCertMetaState((prev) => ({ ...prev, ...newMeta }));
            }
          }

          if (Array.isArray(profile?.projects)) {
            setProjects(profile.projects.map((pr) => ({
              name: pr.title || pr.name || "",
              desc: pr.description || pr.desc || "",
              tech: (pr.tags && pr.tags.length > 0) ? pr.tags.join(", ") : (pr.role || ""),
              url: pr.link || pr.url || "",
              repo: pr.repo || "",
            })));
          }

          if (Array.isArray(profile?.achievements)) {
            setAchievements(profile.achievements.map((ac) => ({
              title: ac.title || "",
              kind: ac.badge || ac.organization || "Award",
              year: ac.issueDate ? new Date(ac.issueDate).getFullYear().toString() : (ac.date || "—"),
              detail: ac.description || ac.desc || "",
            })));
          }

          if (Array.isArray(profile?.documents) || profile?.resume?.url) {
            const profileDocuments: DocItem[] = Array.isArray(profile?.documents)
              ? profile.documents.map((d: JobSeekerDocumentItem) => {
                const documentType = String(d.type || d.kind || "").trim();
                const kind: DocItem["kind"] = /^(cv\/resume|resume|cv)$/i.test(documentType)
                  ? "CV/Resume"
                  : documentType === "Certificate"
                    ? "Certificate"
                    : documentType === "Portfolio"
                      ? "Portfolio"
                      : "Document";
                return {
                  name: d.title || d.name || "",
                  kind,
                  url: d.url || "",
                  added: d.uploadedAt ? new Date(d.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "Recently",
                };
              })
              : [];
            if (profile?.resume?.url) {
              const profileResume: DocItem = {
                name: profile.resume.originalName || "Resume",
                kind: "CV/Resume",
                url: profile.resume.url,
                added: profile.resume.uploadedAt
                  ? new Date(profile.resume.uploadedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                  : "Recently",
              };
              if (!profileDocuments.some((document) => document.url === profileResume.url)) {
                profileDocuments.unshift(profileResume);
              }
            }
            setDocuments(profileDocuments);
          }

          if (profile?.professionalInfo) {
            setProfessional((prev) => ({
              ...prev,
              email: user.email || prev.email,
              phone: user.phone || prev.phone,
              ...profile.professionalInfo,
            }));
          } else {
            setProfessional((prev) => ({
              ...prev,
              email: user.email || prev.email,
              phone: user.phone || prev.phone,
            }));
          }
        }

        if (user.role === "employer" && profile && "companyName" in profile) {
          setEmployerProfile((prev) => ({
            ...prev,
            companyName: profile.companyName || prev.companyName,
            industry: profile.industry || prev.industry,
            companySize: profile.companySize || prev.companySize,
            description: profile.description || profile.companyDescription || prev.description,
            website: profile.website || prev.website,
            logoUrl: profile.companyLogo || prev.logoUrl,
            coverImageUrl: profile.companyCoverImage || prev.coverImageUrl || "",
            location: typeof profile.location === "object" && profile.location ? {
              country: profile.location.country || prev.location.country,
              city: profile.location.city || prev.location.city,
              address: profile.location.address || prev.location.address,
            } : prev.location,
          }));
        }
      })
      .catch(() => {
        // Silently catch network or unauthenticated errors
      });
    return () => {
      active = false;
    };
  }, [
    role,
    authRevision,
    authUserId,
    refreshJobs,
    setAds,
    setAchievements,
    setApplications,
    setAppliedIds,
    setAuditLogs,
    setCandidate,
    setCertMetaState,
    setComments,
    setDocuments,
    setEmployerProfile,
    setJobs,
    setMediaFiles,
    setNotifications,
    setPosts,
    setProjects,
    setProfessional,
    setReports,
    setSystemSettings,
    setSettings,
  ]);

  // ------------------------------------------------------------------
  // 2. CALLBACKS & MUTATIONS
  // ------------------------------------------------------------------
  const setRole = useCallback((r: Role) => {
    const userId = readAuthUserId() || "guest";
    localStorage.setItem(`jm_role:${userId}`, JSON.stringify(r));
    setRoleState(r);
  }, [setRoleState]);
  const upgradeVip = useCallback(() => setVip(true), [setVip]);

  const refreshSubscription = useCallback(async () => {
    if (!tokenStorage.get()) {
      setCurrentSubscription(null);
      setVip(false);
      return;
    }

    try {
      const [res, accessRes] = await Promise.all([
        subscriptionApi.getMySubscription(),
        subscriptionApi.getAccess().catch(() => null),
      ]);
      setCurrentSubscription(res.data);
      const isActive = res.data?.status === "active" &&
        (!res.data.endDate || new Date(res.data.endDate).getTime() > Date.now());
      setVip(accessRes?.data
        ? accessRes.data.plan === "pro"
        : Boolean(isActive && res.data?.plan === "pro"));
    } catch {
      // not logged in or endpoint unavail
    }
  }, [setVip]);

  const cancelSubscription = useCallback(async (id?: string) => {
    const subId = id || currentSubscription?._id;
    if (!subId) return;
    const res = await subscriptionApi.cancelSubscription(subId);
    setCurrentSubscription(res.data);
    setVip(false);
  }, [currentSubscription?._id, setVip]);

  useEffect(() => {
    refreshSubscription();
  }, [authRevision, refreshSubscription]);

  const toggleSave = useCallback((jobId: string) => {
    setSavedIds((p) => (p.includes(jobId) ? p.filter((i) => i !== jobId) : [...p, jobId]));
  }, [setSavedIds]);

  const refreshApplications = useCallback(async () => {
    try {
      if (role === "employer") {
        const res = await applicationApi.getEmployerApplications();
        if (res.applications) {
          setApplications(res.applications);
        }
      } else if (role === "user") {
        const res = await applicationApi.getMyApplications();
        if (res.applications) {
          setApplications(res.applications);
          setAppliedIds(res.applications.map((a) => a.jobId));
        }
      }
    } catch {
      // ignore
    }
  }, [role, setApplications, setAppliedIds]);

  const applyToJob: Ctx["applyToJob"] = useCallback(async (
    jobId: string,
    options: { resumeUrl?: string; coverLetter: string },
  ) => {
    if (role !== "user") {
      throw new Error(translate("Only job seekers can apply to jobs."));
    }

    const job = jobs.find((item) => item.id === jobId);
    if (!job || !/^[0-9a-fA-F]{24}$/.test(jobId)) {
      throw new Error(translate("This job is not available in the database."));
    }
    if (appliedIds.includes(jobId)) {
      throw new Error(translate("You have already applied to this job."));
    }

    const coverLetter = options.coverLetter.trim();
    if (!coverLetter) {
      throw new Error(translate("An application description is required."));
    }

    const payload: { resumeUrl?: string; coverLetter: string } = { coverLetter };
    if (options?.resumeUrl) payload.resumeUrl = options.resumeUrl;

    const application = await applicationApi.createApplication(jobId, payload);
    setApplications((previous) => [
      application,
      ...previous.filter((item) => item.id !== application.id && item.jobId !== jobId),
    ]);
    setAppliedIds((previous) =>
      previous.includes(jobId) ? previous : [...previous, jobId]
    );
    return application;
  }, [role, jobs, appliedIds, setApplications, setAppliedIds]);

  const updateApplicationStatus: Ctx["updateApplicationStatus"] = useCallback(async (appId: string, status: Application["status"], notes?: string) => {
    setApplications((p) => p.map((a) => (a.id === appId ? { ...a, status, notes: notes ?? a.notes } : a)));
    const target = applications.find((a) => a.id === appId);
    if (target) {
      setNotifications((p) => [{
        id: `n${Date.now()}`,
        type: "application",
        title: `Application ${status}`,
        description: `${target.jobTitle} at ${target.company}`,
        time: "Just now",
        read: false,
      }, ...p]);
    }

    if (/^[0-9a-fA-F]{24}$/.test(appId)) {
      const backendStatus = mapFrontendStatusToBackend(status);
      try {
        await applicationApi.updateApplicationStatus(appId, {
          status: backendStatus,
          notes,
          employerNotes: notes,
        });
      } catch {
        // If state transition constraint requires intermediate state (e.g. submitted -> interview)
        if (backendStatus === "interview") {
          try {
            await applicationApi.updateApplicationStatus(appId, { status: "reviewing" });
            await applicationApi.updateApplicationStatus(appId, { status: "interview", notes, employerNotes: notes });
          } catch {
            // ignore
          }
        }
      }
    }
  }, [setApplications, setNotifications, applications]);

  const withdrawApplication: Ctx["withdrawApplication"] = useCallback(async (appId: string, reason?: string) => {
    setApplications((p) => p.map((a) => (a.id === appId ? { ...a, status: "Rejected", withdrawn: true, withdrawReason: reason || "Withdrawn by candidate" } : a)));
    if (/^[0-9a-fA-F]{24}$/.test(appId)) {
      try {
        await applicationApi.withdrawApplication(appId, reason);
      } catch {
        // ignore
      }
    }
  }, [setApplications]);

  const postJob: Ctx["postJob"] = useCallback((job) => {
    if (!/^[0-9a-fA-F]{24}$/.test(job.id)) {
      throw new Error(translate("The job was not confirmed by the database."));
    }
    setJobs((previous) => [job, ...previous.filter((item) => item.id !== job.id)]);
    return job;
  }, [setJobs]);

  const reportJob = useCallback((id: string) => setReportedJobs((p) => (p.includes(id) ? p : [...p, id])), [setReportedJobs]);
  const removeJob = useCallback((id: string) => {
    setJobs((p) => p.filter((j) => j.id !== id));
    setReportedJobs((p) => p.filter((x) => x !== id));
    jobApi.deleteJob(id).catch(() => {
      // Ignore if local/mock id or network error
    });
  }, [setJobs, setReportedJobs]);

  const refreshPosts = useCallback(async (query: {
    search?: string;
    authorId?: string;
    sortBy?: "recent" | "relevant";
  } = {}) => {
    try {
      const res = await postApi.getPosts({
        limit: 50,
        search: query.search,
        authorId: query.authorId,
        sortBy: query.sortBy || "relevant",
      });
      if (res.data?.posts) {
        const rawPosts = res.data.posts;
        const mappedPosts = rawPosts.map(backendPostToFrontend);
        setPosts(mappedPosts);

        const commentsMap: Record<string, Comment[]> = {};
        rawPosts.forEach((bp) => {
          if (bp.comments && bp.comments.length > 0) {
            commentsMap[bp._id] = bp.comments.map((bc) => {
              const u = typeof bc.userId === "object" ? bc.userId : (typeof bc.user === "object" ? bc.user : null);
              const authorName = u ? `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email || "User" : "User";
              const authorAvatar = u?.profilePicture || u?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;
              return {
                id: bc._id,
                author: authorName,
                avatar: authorAvatar,
                text: bc.content,
                time: bc.createdAt ? new Date(bc.createdAt).toLocaleDateString([], { month: "short", day: "numeric" }) : "now",
                replies: [],
                userId: u?._id || (typeof bc.userId === "string" ? bc.userId : undefined),
              };
            });
          }
        });
        setComments((prev) => ({ ...prev, ...commentsMap }));

        const myProfile = await userApi.getMyProfile().catch(() => null);
        const myId = myProfile?.user?._id;
        if (myId) {
          const myLiked = rawPosts
            .filter((bp) => Array.isArray(bp.likes) && bp.likes.includes(myId))
            .map((bp) => bp._id);
          setLiked(myLiked);
        }
      }
    } catch {
      // ignore
    }
  }, [setPosts, setComments, setLiked]);

  const toggleLike = useCallback(async (postId: string) => {
    const wasLiked = likedPostIds.includes(postId);
    setLiked((p) => (wasLiked ? p.filter((i) => i !== postId) : [...p, postId]));
    setPosts((p) => p.map((x) => (x.id === postId ? { ...x, likes: Math.max(0, x.likes + (wasLiked ? -1 : 1)) } : x)));

    if (/^[0-9a-fA-F]{24}$/.test(postId)) {
      try {
        if (wasLiked) {
          const res = await postApi.unlikePost(postId);
          if (res.data?.post) {
            const updated = backendPostToFrontend(res.data.post);
            setPosts((p) => p.map((x) => (x.id === postId ? updated : x)));
          }
        } else {
          const res = await postApi.likePost(postId);
          if (res.data?.post) {
            const updated = backendPostToFrontend(res.data.post);
            setPosts((p) => p.map((x) => (x.id === postId ? updated : x)));
          }
        }
      } catch {
        setLiked((p) => (wasLiked ? [...p, postId] : p.filter((i) => i !== postId)));
        setPosts((p) => p.map((x) => (x.id === postId ? { ...x, likes: Math.max(0, x.likes + (wasLiked ? 1 : -1)) } : x)));
      }
    }
  }, [likedPostIds, setLiked, setPosts]);

  const addPost = useCallback(async (content: string, attachments?: PostAttachment[], visibility?: "public" | "connections" | "private") => {
    if (!content.trim() && (!attachments || attachments.length === 0)) return null;

    const media = await uploadPostAttachments(attachments || []);
    const res = await postApi.createPost({
      content: content.trim(),
      media: media.length > 0 ? media : undefined,
      visibility: visibility || "public",
    });

    if (!res.data?.post) {
      throw new Error(res.message || "The server did not confirm that the post was saved.");
    }

    const newPost = backendPostToFrontend(res.data.post);
    setPosts((p) => [newPost, ...p.filter((x) => x.id !== newPost.id)]);
    return newPost;
  }, [setPosts]);

  const updatePost = useCallback(async (postId: string, content: string, visibility?: "public" | "connections" | "private") => {
    if (/^[0-9a-fA-F]{24}$/.test(postId)) {
      const res = await postApi.updatePost(postId, {
        content: content.trim(),
        visibility,
      });
      if (res.data?.post) {
        const updated = backendPostToFrontend(res.data.post);
        setPosts((p) => p.map((x) => (x.id === postId ? updated : x)));
        return;
      }
    }
    setPosts((p) => p.map((x) => (x.id === postId ? { ...x, content: content.trim(), visibility: visibility || x.visibility } : x)));
  }, [setPosts]);

  const removePost = useCallback(async (id: string) => {
    if (/^[0-9a-fA-F]{24}$/.test(id)) {
      await postApi.deletePost(id);
    }
    setPosts((p) => p.filter((x) => x.id !== id));
  }, [setPosts]);

  const reportPost = useCallback((_id: string) => { /* stub */ }, []);

  const addComment = useCallback(async (postId: string, text: string) => {
    if (!text.trim()) return;

    if (/^[0-9a-fA-F]{24}$/.test(postId)) {
      const res = await postApi.addComment(postId, text.trim());
      if (res.data?.post) {
        const bp = res.data.post;
        const mappedComments: Comment[] = (bp.comments || []).map((bc) => {
          const u = typeof bc.userId === "object" ? bc.userId : (typeof bc.user === "object" ? bc.user : null);
          const authorName = u ? `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.email || "User" : "User";
          const authorAvatar = u?.profilePicture || u?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(authorName)}`;
          return {
            id: bc._id,
            author: authorName,
            avatar: authorAvatar,
            text: bc.content,
            time: bc.createdAt ? new Date(bc.createdAt).toLocaleDateString([], { month: "short", day: "numeric" }) : "now",
            replies: [],
            userId: u?._id || (typeof bc.userId === "string" ? bc.userId : undefined),
          };
        });

        setComments((p) => ({ ...p, [postId]: mappedComments }));
        setPosts((p) => p.map((x) => (x.id === postId ? { ...x, comments: bp.commentsCount ?? mappedComments.length } : x)));
        return;
      }
    }

    const c: Comment = { id: `c${Date.now()}`, author: candidate.name, avatar: candidate.avatar, text: text.trim(), time: "now", replies: [] };
    setComments((p) => ({ ...p, [postId]: [...(p[postId] || []), c] }));
    setPosts((p) => p.map((x) => (x.id === postId ? { ...x, comments: x.comments + 1 } : x)));
  }, [candidate.name, candidate.avatar, setComments, setPosts]);

  const deleteComment = useCallback(async (postId: string, commentId: string) => {
    if (/^[0-9a-fA-F]{24}$/.test(postId) && /^[0-9a-fA-F]{24}$/.test(commentId)) {
      await postApi.deleteComment(postId, commentId);
    }

    setComments((p) => ({
      ...p,
      [postId]: (p[postId] || []).filter((c) => c.id !== commentId),
    }));
    setPosts((p) => p.map((x) => (x.id === postId ? { ...x, comments: Math.max(0, x.comments - 1) } : x)));
  }, [setComments, setPosts]);

  const addReply = useCallback((postId: string, commentId: string, text: string) => {
    if (!text.trim()) return;
    setComments((p) => ({
      ...p,
      [postId]: (p[postId] || []).map((c) => c.id === commentId
        ? { ...c, replies: [...c.replies, { author: candidate.name, text: text.trim(), time: "now" }] }
        : c),
    }));
    setPosts((p) => p.map((x) => (x.id === postId ? { ...x, comments: x.comments + 1 } : x)));
  }, [candidate.name, setComments, setPosts]);

  const sharePost = useCallback(async (postId: string) => {
    setPosts((p) => p.map((x) => (x.id === postId ? { ...x, shares: (x.shares || 0) + 1 } : x)));

    if (/^[0-9a-fA-F]{24}$/.test(postId)) {
      try {
        const res = await postApi.sharePost(postId);
        if (res.data?.post) {
          const updated = backendPostToFrontend(res.data.post);
          setPosts((p) => p.map((x) => (x.id === postId ? updated : x)));
        }
      } catch (err) {
        console.warn("Share post error:", err);
      }
    }
  }, [setPosts]);

  const ensureConversation = useCallback((name: string, avatar?: string, partnerId?: string) => {
    const id = partnerId || `conv-${name.replace(/\s+/g, "-").toLowerCase()}`;
    setMessages((p) => {
      if (p.some((m) => m.id === id || (!partnerId && m.name === name))) return p;
      return [
        {
          id,
          name,
          avatar: avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`,
          lastMessage: "Start the conversation",
          time: "now",
          unread: 0,
          online: false,
        },
        ...p,
      ];
    });
    setConversations((p) => (p[id] ? p : { ...p, [id]: [] }));
    const existing = messages.find((m) => m.id === id || (!partnerId && m.name === name));
    return existing ? existing.id : id;
  }, [messages, setMessages, setConversations]);

  const removeConversation = useCallback((partnerId: string) => {
    setMessages((previous) => previous.filter((message) => message.id !== partnerId));
    setConversations((previous) => {
      const next = { ...previous };
      delete next[partnerId];
      return next;
    });
  }, [setMessages, setConversations]);

  const refreshMessages = useCallback(async () => {
    try {
      const res = await messageApi.getConversations();
      if (res.data?.conversations?.length) {
        const liveConvs: Message[] = res.data.conversations.map((c) => {
          const partner = c.partner;
          const partnerName = partner
            ? `${partner.firstName || ""} ${partner.lastName || ""}`.trim() || partner.email
            : "User";
          const partnerId = c.partnerId;
          const lastMsgDate = c.lastMessage?.createdAt ? new Date(c.lastMessage.createdAt) : new Date();
          return {
            id: partnerId,
            name: partnerName,
            avatar: partner?.avatar || partner?.profilePicture || `https://api.dicebear.com/7.x/avataaars/svg?seed=${partnerId}`,
            lastMessage: c.lastMessage?.content || "No messages yet",
            time: lastMsgDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
            unread: c.unreadCount || 0,
            online: false,
          };
        });

        if (liveConvs.length > 0) {
          setMessages((previous) => {
            const unchanged =
              previous.length === liveConvs.length &&
              previous.every((message, index) => {
                const next = liveConvs[index];
                return message.id === next.id &&
                  message.name === next.name &&
                  message.avatar === next.avatar &&
                  message.lastMessage === next.lastMessage &&
                  message.time === next.time &&
                  message.unread === next.unread;
              });
            return unchanged ? previous : liveConvs;
          });
        }
      }
    } catch {
      // not logged in or backend unavailable
    }
  }, [setMessages]);

  const threadLoadsRef = useRef(new Map<string, Promise<boolean>>());
  const loadConversationThread = useCallback((partnerId: string): Promise<boolean> => {
    if (!partnerId || !/^[0-9a-fA-F]{24}$/.test(partnerId)) {
      return Promise.resolve(false);
    }

    const currentLoad = threadLoadsRef.current.get(partnerId);
    if (currentLoad) return currentLoad;

    const load = (async () => {
      try {
        const res = await messageApi.getConversation(partnerId);
        if (!res.data?.messages) return false;

        const myId = readAuthUserId() || "";
        const thread: ConvMessage[] = res.data.messages.map((m) => {
          const sId = typeof m.senderId === "object" ? m.senderId._id : m.senderId;
          const isMe = sId === myId;
          const msgDate = new Date(m.createdAt);
          const reply = m.replyTo && typeof m.replyTo === "object" ? m.replyTo : null;
          const replySenderId = reply
            ? typeof reply.senderId === "object" ? reply.senderId._id : reply.senderId
            : "";
          return {
            id: m._id,
            from: isMe ? "me" : "them",
            text: m.attachment && m.content === `Attachment: ${m.attachment.name}` ? "" : m.content,
            time: msgDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
            date: msgDate.toDateString(),
            readAt: m.readAt || null,
            replyTo: reply
              ? {
                  id: reply._id,
                  from: replySenderId === myId ? "me" : "them",
                  text: reply.attachment && reply.content === `Attachment: ${reply.attachment.name}`
                    ? reply.attachment.name || reply.content
                    : reply.content,
                }
              : undefined,
            attachment: m.attachment
              ? {
                  name: m.attachment.name || "Attachment",
                  type: m.attachment.mimeType || "file",
                  url: m.attachment.url,
                  publicId: m.attachment.publicId,
                  mimeType: m.attachment.mimeType,
                  size: m.attachment.size,
                }
              : undefined,
          };
        });

        const hasUnreadIncoming = thread.some((m) => m.from === "them" && !m.readAt);
        setConversations((previous) => {
          const current = previous[partnerId] || [];
          const pendingMessages = current.filter((message) => message.deliveryStatus === "sending");
          const updatedThread = [...thread, ...pendingMessages];
          const unchanged =
            current.length === updatedThread.length &&
            current.every((message, index) => {
              const next = updatedThread[index];
              return message.id === next.id &&
                message.from === next.from &&
                message.text === next.text &&
                message.time === next.time &&
                message.date === next.date &&
                message.readAt === next.readAt &&
                message.replyTo?.id === next.replyTo?.id &&
                message.replyTo?.text === next.replyTo?.text &&
                message.attachment?.url === next.attachment?.url &&
                message.attachment?.name === next.attachment?.name &&
                message.attachment?.mimeType === next.attachment?.mimeType;
            });
          return unchanged ? previous : { ...previous, [partnerId]: updatedThread };
        });
        return hasUnreadIncoming;
      } catch {
        return false;
      }
    })();

    threadLoadsRef.current.set(partnerId, load);
    void load.finally(() => {
      if (threadLoadsRef.current.get(partnerId) === load) {
        threadLoadsRef.current.delete(partnerId);
      }
    });
    return load;
  }, [setConversations]);

  const sendMessage = useCallback(async (
    convId: string,
    text: string,
    attachment?: File,
    replyTo?: MessageReply,
    onUploadProgress?: (percentage: number) => void,
  ) => {
    if (!text.trim() && !attachment) return;
    if (!/^[0-9a-fA-F]{24}$/.test(convId)) {
      throw new Error(translate("Cannot send this message because the recipient account ID is missing."));
    }
    if (attachment) {
      const maxAttachmentMb = Number(systemSettings.maxMessageAttachmentSizeMb) || 10;
      if (attachment.size > maxAttachmentMb * 1024 * 1024) {
        throw new Error(`Message attachments must be ${maxAttachmentMb} MB or smaller.`);
      }
    }

    const now = new Date();
    const time = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    const date = now.toDateString();

    const pendingId = `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    let pendingAdded = false;
    try {
      const uploadedMedia = attachment
        ? (await mediaApi.uploadMedia(attachment, undefined, onUploadProgress)).data
        : null;
      const pendingMessage: ConvMessage = {
        id: pendingId,
        from: "me",
        text: attachment ? "" : text.trim(),
        time,
        date,
        deliveryStatus: "sending",
        replyTo,
        attachment: uploadedMedia
          ? {
              name: attachment?.name || uploadedMedia.originalName,
              type: attachment?.type || uploadedMedia.mimeType,
              url: uploadedMedia.url,
              publicId: uploadedMedia.publicId,
              mimeType: attachment?.type || uploadedMedia.mimeType,
              size: attachment?.size || uploadedMedia.bytes,
            }
          : undefined,
      };

      setConversations((previous) => ({
        ...previous,
        [convId]: [...(previous[convId] || []), pendingMessage],
      }));
      pendingAdded = true;

      const res = await messageApi.sendMessage({
        recipientId: convId,
        content: text.trim() || `Attachment: ${attachment?.name}`,
        messageType: attachment ? (attachment.type.startsWith("image/") ? "image" : "file") : "text",
        attachment: uploadedMedia
          ? {
              url: uploadedMedia.url,
              publicId: uploadedMedia.publicId,
              name: attachment?.name || uploadedMedia.originalName,
              mimeType: attachment?.type || uploadedMedia.mimeType,
              size: attachment?.size || uploadedMedia.bytes,
            }
          : null,
        replyToId: replyTo?.id,
      });
      const savedMessage = res.data?.message;
      const createdId = savedMessage?._id;
      if (!createdId) {
        throw new Error(translate("The server did not confirm that the message was saved."));
      }

      setConversations((previous) => {
        const currentMessages = previous[convId] || [];
        const updatedMessages = currentMessages.some((message) => message.id === createdId)
          ? currentMessages.filter((message) => message.id !== pendingId)
          : currentMessages.map((message) =>
              message.id === pendingId
                ? { ...message, id: createdId, readAt: savedMessage.readAt || null, deliveryStatus: undefined }
                : message
            );
        return { ...previous, [convId]: updatedMessages };
      });
    } catch (error) {
      if (pendingAdded) {
        setConversations((previous) => ({
          ...previous,
          [convId]: (previous[convId] || []).filter((message) => message.id !== pendingId),
        }));
      }
      throw error;
    }

    setMessages((p) =>
      p.map((m) =>
        m.id === convId
          ? { ...m, lastMessage: text.trim() || `📎 ${attachment?.name}`, time: "now" }
          : m
      )
    );
  }, [setConversations, setMessages, systemSettings.maxMessageAttachmentSizeMb]);

  const markConvRead = useCallback(async (convId: string) => {
    setMessages((p) => p.map((m) => (m.id === convId ? { ...m, unread: 0 } : m)));
    if (/^[0-9a-fA-F]{24}$/.test(convId)) {
      try {
        await messageApi.markConversationAsRead(convId);
      } catch {
        // ignore
      }
    }
  }, [setMessages]);

  const deleteMessage = useCallback(async (messageId: string, convId?: string) => {
    if (/^[0-9a-fA-F]{24}$/.test(messageId)) {
      await messageApi.deleteMessage(messageId);
    }
    if (convId) {
      setConversations((p) => ({
        ...p,
        [convId]: (p[convId] || []).filter((m) => m.id !== messageId),
      }));
    }
  }, [setConversations]);

  useEffect(() => {
    if (!tokenStorage.get()) return;

    const refreshVisibleMessages = () => {
      if (document.visibilityState === "visible") {
        void refreshMessages();
      }
    };

    void refreshMessages();
    const intervalId = window.setInterval(refreshVisibleMessages, 5000);
    window.addEventListener("focus", refreshVisibleMessages);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshVisibleMessages);
    };
  }, [authRevision, refreshMessages]);
  // ------------------------------------------------------------------
  // Live Notifications System
  // ------------------------------------------------------------------
  const refreshNotifications = useCallback(async (query: { unreadOnly?: boolean } = {}) => {
    try {
      const token = tokenStorage.get();
      if (!token) return;
      const res = await notificationApi.getNotifications({ limit: 100, unreadOnly: query.unreadOnly });
      if (res.data) {
        setNotifications(res.data.map(backendNotificationToFrontend));
      }
    } catch {
      // ignore
    }
  }, [setNotifications]);

  const markAllNotifsRead = useCallback(async () => {
    setNotifications((p) => p.map((n) => ({ ...n, read: true })));
    try {
      await notificationApi.markAllAsRead();
    } catch {
      // ignore
    }
  }, [setNotifications]);

  const markNotifRead = useCallback(async (id: string) => {
    setNotifications((p) => p.map((n) => (n.id === id ? { ...n, read: true } : n)));
    if (/^[0-9a-fA-F]{24}$/.test(id)) {
      try {
        await notificationApi.markAsRead(id);
      } catch {
        // ignore
      }
    }
  }, [setNotifications]);

  const deleteNotification = useCallback(async (id: string) => {
    setNotifications((p) => p.filter((n) => n.id !== id));
    if (/^[0-9a-fA-F]{24}$/.test(id)) {
      try {
        await notificationApi.deleteNotification(id);
      } catch {
        // ignore
      }
    }
  }, [setNotifications]);

  const createNotification = useCallback(async (payload: { title: string; message: string; type?: string; recipientId?: string }) => {
    await notificationApi.createNotification({
      title: payload.title,
      message: payload.message,
      type: payload.type || "general",
      recipientId: payload.recipientId,
    });
    await refreshNotifications();
  }, [refreshNotifications]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // ------------------------------------------------------------------
  // Live Connections System
  // ------------------------------------------------------------------
  const refreshConnections = useCallback(async () => {
    try {
      const token = tokenStorage.get();
      if (!token) return;

      const profileRes = await userApi.getMyProfile().catch(() => null);
      const myId = profileRes?.user?._id || "";

      const res = await connectionApi.getMyConnections({ type: "all", limit: 100 });
      if (res.data?.connections) {
        const raw = res.data.connections;
        setLiveConnections(raw);

        const newMap: Record<string, Connection["status"]> = {};
        const incoming: ConnReq[] = [];
        const outgoing: ConnReq[] = [];

        for (const conn of raw) {
          const reqObj = typeof conn.requesterId === "object" ? conn.requesterId : conn.requester;
          const recObj = typeof conn.recipientId === "object" ? conn.recipientId : conn.recipient;
          const reqId = reqObj?._id || (typeof conn.requesterId === "string" ? conn.requesterId : "");
          const recId = recObj?._id || (typeof conn.recipientId === "string" ? conn.recipientId : "");

          const isRequester = reqId === myId;
          const partner = isRequester ? recObj : reqObj;
          const partnerId = isRequester ? recId : reqId;

          const partnerName = partner
            ? `${partner.firstName || ""} ${partner.lastName || ""}`.trim() || partner.email || "Platform User"
            : "Platform User";
          const partnerAvatar =
            partner?.profilePicture || partner?.avatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(partnerName)}`;
          const partnerRole =
            partner?.headline || (partner?.role ? `${partner.role.charAt(0).toUpperCase() + partner.role.slice(1)}` : "Member · GoldHire");

          const timeStr = conn.createdAt
            ? new Date(conn.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })
            : "recently";

          if (conn.status === "accepted") {
            newMap[partnerName] = "connected";
            if (partnerId) newMap[partnerId] = "connected";
          } else if (conn.status === "pending") {
            newMap[partnerName] = "pending";
            if (partnerId) newMap[partnerId] = "pending";

            if (isRequester) {
              outgoing.push({
                id: conn._id,
                connectionId: conn._id,
                userId: partnerId,
                name: partnerName,
                avatar: partnerAvatar,
                role: partnerRole,
                email: partner?.email,
                mutual: 0,
                time: timeStr,
                status: "pending",
              });
            } else {
              incoming.push({
                id: conn._id,
                connectionId: conn._id,
                userId: partnerId,
                name: partnerName,
                avatar: partnerAvatar,
                role: partnerRole,
                email: partner?.email,
                mutual: 0,
                time: timeStr,
                status: "pending",
              });
            }
          }
        }

        setConnections(newMap);
        setIncoming(incoming);
        setOutgoing(outgoing);
      }
    } catch {
      // Silently catch errors
    }
  }, [setConnections, setIncoming, setOutgoing]);

  useEffect(() => {
    refreshConnections();
  }, [refreshConnections]);

  const sendRequest = useCallback(async (p: Omit<ConnReq, "time"> | string) => {
    const targetId = typeof p === "string" ? p : p.userId || p.id;
    if (targetId && /^[0-9a-fA-F]{24}$/.test(targetId)) {
      await connectionApi.sendRequest(targetId);
      await refreshConnections();
      return;
    }

    const name = typeof p === "string" ? p : p.name;
    setOutgoing((o) => (o.some((x) => x.name === name) ? o : [{ name, avatar: typeof p === "object" ? p.avatar : `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`, role: typeof p === "object" ? p.role : "Member · GoldHire", mutual: typeof p === "object" ? p.mutual : 0, time: "now" }, ...o]));
    setConnections((c) => ({ ...c, [name]: "pending" }));
  }, [refreshConnections, setOutgoing, setConnections]);

  const acceptRequest = useCallback(async (nameOrId: string) => {
    const match = liveConnections.find((c) => {
      if (c._id === nameOrId) return true;
      const reqObj = typeof c.requesterId === "object" ? c.requesterId : c.requester;
      const name = `${reqObj?.firstName || ""} ${reqObj?.lastName || ""}`.trim();
      return name === nameOrId || reqObj?._id === nameOrId || reqObj?.email === nameOrId;
    });

    if (match) {
      await connectionApi.acceptRequest(match._id);
      await refreshConnections();
      setNotifications((p) => [{ id: `n${Date.now()}`, type: "connection", title: `Connected with request`, description: "Say hello!", time: "Just now", read: false }, ...p]);
      return;
    }

    setIncoming((p) => p.filter((x) => x.name !== nameOrId && x.id !== nameOrId && x.connectionId !== nameOrId));
    setConnections((c) => ({ ...c, [nameOrId]: "connected" }));
    setNotifications((p) => [{ id: `n${Date.now()}`, type: "connection", title: `${nameOrId} is now a connection`, description: "Say hello!", time: "Just now", read: false }, ...p]);
  }, [liveConnections, refreshConnections, setIncoming, setConnections, setNotifications]);

  const declineRequest = useCallback(async (nameOrId: string) => {
    const match = liveConnections.find((c) => {
      if (c._id === nameOrId) return true;
      const reqObj = typeof c.requesterId === "object" ? c.requesterId : c.requester;
      const name = `${reqObj?.firstName || ""} ${reqObj?.lastName || ""}`.trim();
      return name === nameOrId || reqObj?._id === nameOrId || reqObj?.email === nameOrId;
    });

    if (match) {
      await connectionApi.rejectRequest(match._id);
      await refreshConnections();
      return;
    }

    setIncoming((p) => p.filter((x) => x.name !== nameOrId && x.id !== nameOrId && x.connectionId !== nameOrId));
    setConnections((c) => ({ ...c, [nameOrId]: "none" }));
  }, [liveConnections, refreshConnections, setIncoming, setConnections]);

  const withdrawRequest = useCallback(async (nameOrId: string) => {
    const match = liveConnections.find((c) => {
      if (c._id === nameOrId) return true;
      const recObj = typeof c.recipientId === "object" ? c.recipientId : c.recipient;
      const name = `${recObj?.firstName || ""} ${recObj?.lastName || ""}`.trim();
      return name === nameOrId || recObj?._id === nameOrId || recObj?.email === nameOrId;
    });

    if (match) {
      await connectionApi.cancelRequest(match._id);
      await refreshConnections();
      return;
    }

    setOutgoing((p) => p.filter((x) => x.name !== nameOrId && x.id !== nameOrId && x.connectionId !== nameOrId));
    setConnections((c) => ({ ...c, [nameOrId]: "none" }));
  }, [liveConnections, refreshConnections, setOutgoing, setConnections]);

  const removeConnection = useCallback(async (nameOrId: string) => {
    const match = liveConnections.find((c) => {
      if (c._id === nameOrId) return true;
      const reqObj = typeof c.requesterId === "object" ? c.requesterId : c.requester;
      const recObj = typeof c.recipientId === "object" ? c.recipientId : c.recipient;
      const reqName = `${reqObj?.firstName || ""} ${reqObj?.lastName || ""}`.trim();
      const recName = `${recObj?.firstName || ""} ${recObj?.lastName || ""}`.trim();
      return reqName === nameOrId || recName === nameOrId || reqObj?._id === nameOrId || recObj?._id === nameOrId;
    });

    if (match) {
      await connectionApi.removeConnection(match._id);
      await refreshConnections();
      return;
    }

    setConnections((c) => ({ ...c, [nameOrId]: "none" }));
  }, [liveConnections, refreshConnections, setConnections]);

  const getConnectionStatus = useCallback(async (userId: string) => {
    const res = await connectionApi.getConnectionStatus(userId);
    return res.data;
  }, []);

  const toggleConnect = useCallback((name: string) => {
    const status = connections[name] || "none";
    if (status === "pending") withdrawRequest(name);
    else if (status === "connected") removeConnection(name);
    else sendRequest({ name, avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`, role: "Member · GoldHire", mutual: 0 });
  }, [connections, sendRequest, withdrawRequest, removeConnection]);

  const updateCandidate = useCallback(async (patch: Partial<Candidate>) => {
    if (tokenStorage.get()) {
      const userPayload: UpdateUserPayload = {};
      if (patch.name) {
        const parts = patch.name.trim().split(" ");
        userPayload.firstName = parts[0];
        userPayload.lastName = parts.slice(1).join(" ") || parts[0];
      }
      if (patch.bio !== undefined) userPayload.bio = patch.bio;
      if (patch.title !== undefined) userPayload.headline = patch.title;
      if (patch.location !== undefined) userPayload.location = patch.location;
      if (patch.avatar !== undefined) userPayload.profileImage = patch.avatar;
      if (patch.cover !== undefined) userPayload.coverImage = patch.cover;

      const jobSeekerPayload: Partial<JobSeekerProfileData> = {};
      if (patch.title !== undefined) jobSeekerPayload.headline = patch.title;
      if (patch.bio !== undefined) jobSeekerPayload.professionalSummary = patch.bio;
      if (patch.skills !== undefined) jobSeekerPayload.skills = patch.skills;
      if (patch.languages !== undefined) jobSeekerPayload.languages = patch.languages;
      if (patch.interests !== undefined) jobSeekerPayload.interests = patch.interests;

      const updates: Promise<unknown>[] = [];
      if (Object.keys(userPayload).length > 0) {
        updates.push(userApi.updateUser(userPayload));
      }
      if (role === "user" && Object.keys(jobSeekerPayload).length > 0) {
        updates.push(userApi.updateJobSeekerProfile(jobSeekerPayload));
      }
      await Promise.all(updates);
    }
    setCandidate((p) => ({ ...p, ...patch }));
  }, [role, setCandidate]);
  const setAvatar = useCallback(async (dataUrl: string) => {
    if (tokenStorage.get()) {
      if (dataUrl.startsWith("data:")) {
        throw new Error(translate("Profile photos must be uploaded to Cloudinary before saving."));
      }
      await userApi.updateUser({ profileImage: dataUrl });
    }
    setCandidate((p) => ({ ...p, avatar: dataUrl }));
  }, [setCandidate]);
  const setCover = useCallback(async (url: string) => {
    if (tokenStorage.get()) {
      if (url.startsWith("data:")) {
        throw new Error(translate("Cover photos must be uploaded to Cloudinary before saving."));
      }
      await userApi.updateUser({ coverImage: url });
    }
    setCandidate((p) => ({ ...p, cover: url }));
  }, [setCandidate]);
  const addSkill = useCallback((s: string) => {
    const v = s.trim();
    if (!v) return;
    setCandidate((p) => {
      if (p.skills.includes(v)) return p;
      const nextSkills = [...p.skills, v];
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({ skills: nextSkills }).catch(() => {});
      }
      return { ...p, skills: nextSkills };
    });
  }, [setCandidate]);
  const removeSkill = useCallback((s: string) => {
    setCandidate((p) => {
      const nextSkills = p.skills.filter((x) => x !== s);
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({ skills: nextSkills }).catch(() => {});
      }
      return { ...p, skills: nextSkills };
    });
  }, [setCandidate]);
  const addExperience = useCallback((e: Experience) => {
    setCandidate((p) => {
      const nextExp = [e, ...p.experience];
      if (tokenStorage.get()) {
        const mapped = nextExp.map((item) => {
          const { startDate, endDate, current } = parseYearsToDates(item.years);
          return {
            company: item.company,
            position: item.role,
            startDate,
            endDate,
            current,
            description: item.desc,
          };
        });
        userApi.updateJobSeekerProfile({ experience: mapped }).catch(() => {});
      }
      return { ...p, experience: nextExp };
    });
  }, [setCandidate]);
  const removeExperience = useCallback((idx: number) => {
    setCandidate((p) => {
      const nextExp = p.experience.filter((_, i) => i !== idx);
      if (tokenStorage.get()) {
        const mapped = nextExp.map((item) => {
          const { startDate, endDate, current } = parseYearsToDates(item.years);
          return {
            company: item.company,
            position: item.role,
            startDate,
            endDate,
            current,
            description: item.desc,
          };
        });
        userApi.updateJobSeekerProfile({ experience: mapped }).catch(() => {});
      }
      return { ...p, experience: nextExp };
    });
  }, [setCandidate]);
  const addEducation = useCallback((e: Education) => {
    setCandidate((p) => {
      const nextEdu = [e, ...p.education];
      if (tokenStorage.get()) {
        const mapped = nextEdu.map((item) => {
          const { startDate, endDate } = parseYearsToDates(item.years);
          return {
            institution: item.school,
            degree: item.degree,
            fieldOfStudy: item.gpa?.replace(/^Major in\s*/i, "") || item.degree,
            startDate,
            endDate,
          };
        });
        userApi.updateJobSeekerProfile({ education: mapped }).catch(() => {});
      }
      return { ...p, education: nextEdu };
    });
  }, [setCandidate]);
  const removeEducation = useCallback((idx: number) => {
    setCandidate((p) => {
      const nextEdu = p.education.filter((_, i) => i !== idx);
      if (tokenStorage.get()) {
        const mapped = nextEdu.map((item) => {
          const { startDate, endDate } = parseYearsToDates(item.years);
          return {
            institution: item.school,
            degree: item.degree,
            fieldOfStudy: item.gpa?.replace(/^Major in\s*/i, "") || item.degree,
            startDate,
            endDate,
          };
        });
        userApi.updateJobSeekerProfile({ education: mapped }).catch(() => {});
      }
      return { ...p, education: nextEdu };
    });
  }, [setCandidate]);

  const syncCertifications = (certs: string[], metaMap: Record<string, CertMeta>) => {
    if (!tokenStorage.get()) return;
    const mapped = certs.map((name) => {
      const m = metaMap[name];
      return {
        name,
        issuingOrganization: m?.org || "Self-Reported",
        issueDate: m?.issued ? new Date(m.issued) : new Date(),
        credentialId: m?.credId,
        credentialUrl: m?.url,
      };
    });
    userApi.updateJobSeekerProfile({ certifications: mapped }).catch(() => {});
  };

  const addCertification = useCallback((c: string) => {
    const v = c.trim();
    if (!v) return;
    setCandidate((p) => {
      if (p.certifications.includes(v)) return p;
      const nextCerts = [v, ...p.certifications];
      syncCertifications(nextCerts, certMeta);
      return { ...p, certifications: nextCerts };
    });
  }, [setCandidate, certMeta]);
  const removeCertification = useCallback((c: string) => {
    setCandidate((p) => {
      const nextCerts = p.certifications.filter((x) => x !== c);
      syncCertifications(nextCerts, certMeta);
      return { ...p, certifications: nextCerts };
    });
  }, [setCandidate, certMeta]);

  const addInterest = useCallback((s: string) => {
    const v = s.trim();
    if (!v) return;
    setCandidate((p) => {
      const prevInterests = p.interests ?? [];
      if (prevInterests.includes(v)) return p;
      const next = [...prevInterests, v];
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({ interests: next }).catch(() => {});
      }
      return { ...p, interests: next };
    });
  }, [setCandidate]);
  const removeInterest = useCallback((s: string) => {
    setCandidate((p) => {
      const next = (p.interests ?? []).filter((x) => x !== s);
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({ interests: next }).catch(() => {});
      }
      return { ...p, interests: next };
    });
  }, [setCandidate]);
  const addLanguage = useCallback((s: string) => {
    const v = s.trim();
    if (!v) return;
    setCandidate((p) => {
      const prevLangs = p.languages ?? [];
      if (prevLangs.includes(v)) return p;
      const next = [...prevLangs, v];
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({ languages: next }).catch(() => {});
      }
      return { ...p, languages: next };
    });
  }, [setCandidate]);
  const removeLanguage = useCallback((s: string) => {
    setCandidate((p) => {
      const next = (p.languages ?? []).filter((x) => x !== s);
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({ languages: next }).catch(() => {});
      }
      return { ...p, languages: next };
    });
  }, [setCandidate]);

  const toggleSetting = useCallback((key: string, val?: boolean) => {
    const nextValue = val ?? !settings[key];
    setSettings((previous) => ({ ...previous, [key]: nextValue }));
    if (key === "notif.matches" && tokenStorage.get()) {
      userApi.updateUser({
        notificationPreferences: { jobRecommendations: nextValue },
      }).catch(() => {
        setSettings((previous) => ({ ...previous, [key]: !nextValue }));
        toast.error(translate("Could not save your job match notification preference."));
      });
    }
    if (key === "ads.showAds" && tokenStorage.get()) {
      userApi.updateUser({
        advertisementPreferences: { showAds: nextValue },
      }).catch(() => {
        setSettings((previous) => ({ ...previous, [key]: !nextValue }));
        toast.error(translate("Could not save your ad display preference."));
      });
    }
  }, [setSettings, settings]);

  const reportFeedback = useCallback((id: string) => {
    setFeedback((p) => p.map((f) => {
      if (f.id !== id) return f;
      const rpts = f.reports + 1;
      const status: Ctx["feedback"][number]["status"] = rpts >= 100 ? "blocked" : rpts >= 50 ? "warning" : "ok";
      return { ...f, reports: rpts, status };
    }));
  }, [setFeedback]);

  const resolveFeedback = useCallback((id: string) => {
    setFeedback((p) => p.map((f) => (f.id === id ? { ...f, status: "resolved", reports: 0 } : f)));
  }, [setFeedback]);
  const removeFeedback = useCallback((id: string) => {
    setFeedback((p) => p.filter((f) => f.id !== id));
  }, [setFeedback]);

  const togglePromoteJob = useCallback((id: string) => {
    setPromotedJobs((p) => (p.includes(id) ? p.filter((x) => x !== id) : [id, ...p]));
  }, [setPromotedJobs]);

  const toggleSavePost = useCallback((postId: string) => {
    setSavedPostIds((p) => (p.includes(postId) ? p.filter((i) => i !== postId) : [...p, postId]));
  }, [setSavedPostIds]);

  const addProject = useCallback((p: Project) => {
    setProjects((x) => {
      const next = [p, ...x];
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({
          projects: next.map((pr) => ({
            title: pr.name,
            description: pr.desc,
            role: pr.tech || "",
            year: "",
            link: pr.url || pr.repo || "",
            tags: pr.tech ? pr.tech.split(",").map((s) => s.trim()) : [],
          })),
        }).catch(() => {});
      }
      return next;
    });
  }, [setProjects]);
  const removeProject = useCallback((idx: number) => {
    setProjects((x) => {
      const next = x.filter((_, i) => i !== idx);
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({
          projects: next.map((pr) => ({
            title: pr.name,
            description: pr.desc,
            role: pr.tech || "",
            year: "",
            link: pr.url || pr.repo || "",
            tags: pr.tech ? pr.tech.split(",").map((s) => s.trim()) : [],
          })),
        }).catch(() => {});
      }
      return next;
    });
  }, [setProjects]);
  const addAchievement = useCallback((a: Achievement) => {
    setAchievements((x) => {
      const next = [a, ...x];
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({
          achievements: next.map((ac) => ({
            title: ac.title,
            organization: ac.kind || "Award",
            description: ac.detail || "",
            issueDate: ac.year && !isNaN(Number(ac.year)) ? new Date(`${ac.year}-01-01`) : new Date(),
            badge: ac.kind || "Award",
          })),
        }).catch(() => {});
      }
      return next;
    });
  }, [setAchievements]);
  const removeAchievement = useCallback((idx: number) => {
    setAchievements((x) => {
      const next = x.filter((_, i) => i !== idx);
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({
          achievements: next.map((ac) => ({
            title: ac.title,
            organization: ac.kind || "Award",
            description: ac.detail || "",
            issueDate: ac.year && !isNaN(Number(ac.year)) ? new Date(`${ac.year}-01-01`) : new Date(),
            badge: ac.kind || "Award",
          })),
        }).catch(() => {});
      }
      return next;
    });
  }, [setAchievements]);
  const addDocument = useCallback(async (d: DocItem) => {
    const next = [d, ...documents];
    if (tokenStorage.get()) {
      await userApi.updateJobSeekerProfile({
        documents: next.map((doc) => ({
          title: doc.name,
          type: doc.kind,
          url: doc.url || "",
          uploadedAt: new Date(),
        })),
      });
    }
    setDocuments(next);
  }, [documents, setDocuments]);
  const removeDocument = useCallback((idx: number) => {
    setDocuments((x) => {
      const next = x.filter((_, i) => i !== idx);
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({
          documents: next.map((doc) => ({
            title: doc.name,
            type: doc.kind,
            url: doc.url || "",
            uploadedAt: new Date(),
          })),
        }).catch(() => {});
      }
      return next;
    });
  }, [setDocuments]);

  const setSkillLevel = useCallback((skill: string, level: SkillMeta["level"]) => {
    setSkillMeta((p) => ({ ...p, [skill]: { level, endorsements: p[skill]?.endorsements ?? 0 } }));
  }, [setSkillMeta]);
  const endorseSkill = useCallback((skill: string) => {
    setSkillMeta((p) => ({ ...p, [skill]: { level: p[skill]?.level ?? "Intermediate", endorsements: (p[skill]?.endorsements ?? 0) + 1 } }));
  }, [setSkillMeta]);
  const setCertMeta = useCallback((name: string, meta: CertMeta) => {
    setCertMetaState((p) => {
      const next = { ...p, [name]: meta };
      syncCertifications(candidate.certifications, next);
      return next;
    });
  }, [setCertMetaState, candidate.certifications]);
  const updateProfessional = useCallback((patch: Partial<ProfessionalInfo>) => {
    setProfessional((p) => {
      const next = { ...p, ...patch };
      if (tokenStorage.get()) {
        userApi.updateJobSeekerProfile({ professionalInfo: next }).catch(() => {});
        if (patch.phone) {
          userApi.updateUser({ phone: patch.phone }).catch(() => {});
        }
      }
      return next;
    });
  }, [setProfessional]);

  // Reports callbacks
  const refreshReports: Ctx["refreshReports"] = useCallback(async (query) => {
    try {
      setReportsLoading(true);
      const res = role === "admin" ? await reportApi.getReports(query) : await reportApi.getMyReports(query);
      if (res.success && Array.isArray(res.data)) {
        setReports(res.data.map(backendReportToFrontend));
      }
    } catch (err) {
      console.warn("Could not fetch reports from live API:", err);
    } finally {
      setReportsLoading(false);
    }
  }, [role, setReports]);

  const submitReport: Ctx["submitReport"] = useCallback(async (r) => {
    const targetTypeParam =
      r.targetType === "job" ||
      r.targetType === "user" ||
      r.targetType === "post" ||
      r.targetType === "comment" ||
      r.targetType === "message" ||
      r.targetType === "advertisement"
        ? r.targetType
        : "other";

    if (!/^[a-f\d]{24}$/i.test(r.targetId)) {
      throw new Error(translate("The report target must be a valid MongoDB database ID."));
    }
    const validObjectId = r.targetId;

    const res = await reportApi.createReport({
      targetType: targetTypeParam,
      targetId: validObjectId,
      reason: r.reason,
      description: r.description || "",
      metadata: {
        originalTargetId: r.targetId,
        targetTitle: r.targetTitle,
        reporterName: r.reporterName,
        reporterEmail: r.reporterEmail,
      },
    });
    const mapped = backendReportToFrontend(res.data);
    setReports((p) => [mapped, ...p.filter((x) => x.id !== mapped.id)]);
    return mapped;
  }, [setReports]);

  const resolveReport: Ctx["resolveReport"] = useCallback(async (id: string, action?: ReportItem["resolvedAction"], notes?: string) => {
    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        if (action === "dismiss") {
          await reportApi.dismissReport(id, notes || "Dismissed by moderation");
        } else {
          await reportApi.resolveReport(id, notes || `Resolved with action: ${action || "action_taken"}`);
        }
      } catch (err) {
        console.warn("Live resolveReport failed:", err);
      }
    }
    setReports((p) =>
      p.map((r) =>
        r.id === id
          ? {
              ...r,
              status: action === "dismiss" ? "dismissed" : "resolved",
              resolvedAction: action || "warn",
              resolutionNotes: notes || "Resolved by moderation",
            }
          : r
      )
    );
  }, [setReports]);

  const startReportReview: Ctx["startReportReview"] = useCallback(async (id: string) => {
    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        await reportApi.startReview(id);
      } catch (err) {
        console.warn("Live startReview failed:", err);
      }
    }
    setReports((p) =>
      p.map((r) => (r.id === id ? { ...r, status: "under_review" } : r))
    );
  }, [setReports]);

  const dismissReport: Ctx["dismissReport"] = useCallback(async (id: string, notes?: string) => {
    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        await reportApi.dismissReport(id, notes || "Dismissed by moderation");
      } catch (err) {
        console.warn("Live dismissReport failed:", err);
      }
    }
    setReports((p) =>
      p.map((r) =>
        r.id === id
          ? {
              ...r,
              status: "dismissed",
              resolvedAction: "dismiss",
              resolutionNotes: notes || "Dismissed by moderation",
            }
          : r
      )
    );
  }, [setReports]);

  const deleteReport: Ctx["deleteReport"] = useCallback(async (id: string) => {
    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        await reportApi.deleteReport(id);
      } catch (err) {
        console.warn("Live deleteReport failed:", err);
      }
    }
    setReports((p) => p.filter((r) => r.id !== id));
  }, [setReports]);

  // Ads callbacks
  const refreshActiveAds: Ctx["refreshActiveAds"] = useCallback(async (placement) => {
    try {
      const res = await advertisementApi.getActiveAds({ placement });
      if (res.success && Array.isArray(res.data)) {
        setActiveAds(res.data.map(backendAdToFrontend));
      }
    } catch (err) {
      console.warn("Could not fetch active ads:", err);
    }
  }, []);

  const refreshAds: Ctx["refreshAds"] = useCallback(async (params) => {
    try {
      setAdsLoading(true);
      const res = role === "admin"
        ? await adminApi.listAdvertisements(params)
        : await advertisementApi.getMyAds(params);
      if (res.success && Array.isArray(res.data)) {
        setAds(res.data.map(backendAdToFrontend));
      }
    } catch (err) {
      console.warn("Could not fetch user ads:", err);
    } finally {
      setAdsLoading(false);
    }
  }, [role, setAds]);

  const updateAd: Ctx["updateAd"] = useCallback(async (id, patch) => {
    const existing = ads.find((ad) => ad.id === id);
    if (!existing) throw new Error(translate("Advertisement campaign was not found."));

    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        const res = await advertisementApi.updateAd(id, {
          title: patch.title,
          description: patch.description,
          targetUrl: patch.targetUrl,
          image: patch.imageUrl,
        });
        const mapped = backendAdToFrontend(res.data);
        setAds((p) => p.map((a) => (a.id === id ? mapped : a)));
        return mapped;
      } catch (err) {
        throw new Error(getErrorMessage(err, "Could not update the advertisement."));
      }
    }
    const updatedItem = { ...existing, ...patch };
    setAds((items) => items.map((ad) => (ad.id === id ? updatedItem : ad)));
    return updatedItem;
  }, [ads, setAds]);

  const activateAd: Ctx["activateAd"] = useCallback(async (id) => {
    if (role !== "admin" || !/^[a-f\d]{24}$/i.test(id)) {
      throw new Error(translate("Only administrators can approve advertisement campaigns."));
    }
    const res = await adminApi.activateAdvertisement(id);
    const mapped = backendAdToFrontend(res.data);
    setAds((p) => p.map((a) => (a.id === id ? mapped : a)));
    refreshActiveAds().catch(() => {});
  }, [role, setAds, refreshActiveAds]);

  const rejectAd: Ctx["rejectAd"] = useCallback(async (id) => {
    if (role !== "admin" || !/^[a-f\d]{24}$/i.test(id)) {
      throw new Error(translate("Only administrators can reject advertisement campaigns."));
    }
    const res = await adminApi.rejectAdvertisement(id);
    const mapped = backendAdToFrontend(res.data);
    setAds((p) => p.map((a) => (a.id === id ? mapped : a)));
    refreshActiveAds().catch(() => {});
  }, [role, setAds, refreshActiveAds]);

  const toggleAdStatus: Ctx["toggleAdStatus"] = useCallback(async (id: string) => {
    const existing = ads.find((a) => a.id === id);
    if (!existing) return;

    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        if (existing.status === "active") {
          const res = await advertisementApi.pauseAd(id);
          const mapped = backendAdToFrontend(res.data);
          setAds((p) => p.map((a) => (a.id === id ? mapped : a)));
        } else if (existing.status === "paused") {
          const res = await advertisementApi.resumeAd(id);
          const mapped = backendAdToFrontend(res.data);
          setAds((p) => p.map((a) => (a.id === id ? mapped : a)));
        }
        refreshActiveAds().catch(() => {});
        return;
      } catch (err) {
        throw new Error(getErrorMessage(err, "Could not update advertisement status."));
      }
    }
    setAds((p) =>
      p.map((a) =>
        a.id === id
          ? { ...a, status: a.status === "active" ? "paused" : "active" }
          : a
      )
    );
  }, [ads, setAds, refreshActiveAds]);

  const deleteAd: Ctx["deleteAd"] = useCallback(async (id: string) => {
    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        const existing = ads.find((a) => a.id === id);
        if (existing?.status === "active") {
          await advertisementApi.pauseAd(id).catch(() => {});
        }
        await advertisementApi.deleteAd(id);
      } catch (err) {
        throw new Error(getErrorMessage(err, "Could not delete the advertisement."));
      }
    }
    setAds((p) => p.filter((a) => a.id !== id));
    refreshActiveAds().catch(() => {});
  }, [ads, setAds, refreshActiveAds]);

  // Media files callbacks
  const refreshMedia: Ctx["refreshMedia"] = useCallback(async (query) => {
    try {
      setMediaLoading(true);
      const res = await mediaApi.getMyMedia(query);
      if (res.success && Array.isArray(res.data)) {
        setMediaFiles(res.data.map(backendMediaToFrontend));
        setMediaMeta(res.meta || null);
      }
    } catch (err) {
      console.warn("Could not fetch media files from live API:", err);
    } finally {
      setMediaLoading(false);
    }
  }, [setMediaFiles]);

  const uploadMediaFile: Ctx["uploadMediaFile"] = useCallback(async (f, customName) => {
    if (f instanceof File || f instanceof Blob) {
      const res = await mediaApi.uploadMedia(f, customName || (f as File).name);
      const item = backendMediaToFrontend(res.data);
      setMediaFiles((p) => [item, ...p.filter((m) => m.id !== item.id)]);
      setMediaMeta((current) => current ? { ...current, total: current.total + 1 } : current);
      mockApi.auditLogs.logAction("MEDIA_FILE_UPLOADED", item.name);
      return item;
    }
    const item: MediaFileItem = {
      id: `med_${Date.now()}`,
      name: customName || f.name,
      url: f.url || "https://goldhire.app/files/sample_document.pdf",
      type: f.type,
      size: f.size,
      uploadedAt: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      publicId: `upload_${Date.now()}`,
    };
    setMediaFiles((p) => [item, ...p]);
    mockApi.auditLogs.logAction("MEDIA_FILE_UPLOADED", item.name);
    return item;
  }, [setMediaFiles]);

  const updateMediaFile: Ctx["updateMediaFile"] = useCallback(async (id, name) => {
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new Error(translate("This media item cannot be edited because it has no server ID."));
    }
    const res = await mediaApi.updateMedia(id, { originalName: name.trim() });
    const item = backendMediaToFrontend(res.data);
    setMediaFiles((current) => current.map((media) => media.id === id ? item : media));
    return item;
  }, [setMediaFiles]);

  const replaceMediaFile: Ctx["replaceMediaFile"] = useCallback(async (id, file, name) => {
    if (!/^[a-f\d]{24}$/i.test(id)) {
      throw new Error(translate("This media item cannot be replaced because it has no server ID."));
    }
    const res = await mediaApi.replaceMedia(id, file, name.trim());
    const item = backendMediaToFrontend(res.data);
    setMediaFiles((current) => current.map((media) => media.id === id ? item : media));
    return item;
  }, [setMediaFiles]);

  const deleteMediaFile: Ctx["deleteMediaFile"] = useCallback(async (id: string) => {
    if (/^[a-f\d]{24}$/i.test(id)) {
      try {
        await mediaApi.deleteMedia(id);
      } catch (err) {
        console.warn("Error deleting media via live API:", err);
        throw err;
      }
    }
    setMediaFiles((p) => p.filter((m) => m.id !== id));
    setMediaMeta((current) => current
      ? { ...current, total: Math.max(0, current.total - 1) }
      : current);
    mockApi.auditLogs.logAction("MEDIA_FILE_DELETED", id);
  }, [setMediaFiles]);

  // Audit logs callbacks
  const refreshAuditLogs: Ctx["refreshAuditLogs"] = useCallback(async () => {
    try {
      setAuditLogsLoading(true);
      const res = role === "admin" ? await auditLogApi.getAuditLogs() : await auditLogApi.getMyAuditLogs();
      if (res.success && Array.isArray(res.data)) {
        setAuditLogs(res.data.map(backendAuditLogToFrontend));
      }
    } catch (err) {
      console.warn("Failed to refresh audit logs:", err);
    } finally {
      setAuditLogsLoading(false);
    }
  }, [role, setAuditLogs]);

  const addAuditLog: Ctx["addAuditLog"] = useCallback((action: string, target: string) => {
    void auditLogApi.createAuditLog({ action, resourceType: target, status: "success" })
      .then((response) => {
        if (!response.success || !response.data) {
          throw new Error(translate("The server did not confirm that the audit log was saved."));
        }
        setAuditLogs((previous) => [backendAuditLogToFrontend(response.data), ...previous]);
      })
      .catch((error: unknown) => {
        console.warn("Could not save audit log:", error);
      });
  }, [setAuditLogs]);

  // Employer profile callback
  const updateEmployerProfile: Ctx["updateEmployerProfile"] = useCallback((patch: Partial<EmployerProfile>) => {
    setEmployerProfile((p) => ({ ...p, ...patch }));
  }, [setEmployerProfile]);

  // System settings callbacks
  const refreshSystemSettings: Ctx["refreshSystemSettings"] = useCallback(async () => {
    try {
      setSystemSettingsLoading(true);
      const { data } = await platformSettingsApi.getPublicSettings();
      setSystemSettings((previous) => ({
        ...previous,
        maintenanceMode: data.maintenanceMode,
        maintenanceMessage: data.maintenanceMessage,
        registrationOpen: data.registrationOpen,
        emailVerificationRequired: data.emailVerificationRequired,
        platformFeePercent: data.platformFeePercent,
        maxUploadSizeMb: data.maxUploadSizeMb,
        maxMessageAttachmentSizeMb: data.maxMessageAttachmentSizeMb,
        chapaCurrency: data.currency,
      }));
    } catch (err) {
      console.error("Failed to refresh public platform settings:", err);
      throw err;
    } finally {
      setSystemSettingsLoading(false);
    }
  }, [setSystemSettings]);

  const updateSystemSetting: Ctx["updateSystemSetting"] = useCallback(async (key: string, val: string | number | boolean) => {
    await adminApi.saveSystemSetting(key, { value: val });
    setSystemSettings((previous) => ({ ...previous, [key]: val }));
  }, [setSystemSettings]);

  useEffect(() => {
    refreshSystemSettings().catch((error) => {
      console.error("Platform settings are unavailable; default controls remain active.", error);
    });
  }, [refreshSystemSettings]);

  const profileCompletion = useMemo(() => {
    const checks = [
      !!candidate.name, !!candidate.title, !!candidate.bio, !!candidate.avatar,
      (candidate.skills?.length ?? 0) > 0,
      (candidate.experience?.length ?? 0) > 0,
      (candidate.education?.length ?? 0) > 0,
      (candidate.certifications?.length ?? 0) > 0,
      projects.length > 0, documents.length > 0,
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [candidate, projects.length, documents.length]);

  const value = useMemo<Ctx>(() => ({
    role, accountRoles, setRole, isVip, upgradeVip,
    authUserId,
    currentSubscription, refreshSubscription, cancelSubscription,
    jobs, jobsLoading, jobsError, refreshJobs,
    savedIds, appliedIds, reportedJobs, toggleSave, applyToJob, updateApplicationStatus, withdrawApplication, postJob, reportJob, removeJob,
    applications, refreshApplications,
    reports, reportsLoading, refreshReports, submitReport, resolveReport, startReportReview, dismissReport, deleteReport,
    ads, activeAds, adsLoading, refreshAds, refreshActiveAds, updateAd, toggleAdStatus, activateAd, rejectAd, deleteAd,
    mediaFiles, mediaLoading, mediaMeta, refreshMedia, uploadMediaFile, updateMediaFile, replaceMediaFile, deleteMediaFile,
    auditLogs, auditLogsLoading, refreshAuditLogs, addAuditLog,
    employerProfile, updateEmployerProfile,
    systemSettings, systemSettingsLoading, refreshSystemSettings, updateSystemSetting,
    posts, likedPostIds, toggleLike, addPost, updatePost, removePost, reportPost, comments, addComment, deleteComment, addReply, sharePost, refreshPosts,
    messages, conversations, sendMessage, ensureConversation, removeConversation, markConvRead, refreshMessages, loadConversationThread, deleteMessage,
    notifications, markAllNotifsRead, markNotifRead, deleteNotification, refreshNotifications, createNotification, unreadNotifCount: notifications.filter((n) => !n.read).length,
    connections, toggleConnect, incomingRequests, outgoingRequests, liveConnections, refreshConnections, sendRequest, acceptRequest, declineRequest, withdrawRequest, removeConnection, getConnectionStatus,
    candidate, updateCandidate, setAvatar, setCover, addSkill, removeSkill,
    addExperience, removeExperience, addEducation, removeEducation, addCertification, removeCertification,
    addInterest, removeInterest, addLanguage, removeLanguage,
    savedPostIds, toggleSavePost,
    projects, addProject, removeProject,
    achievements, addAchievement, removeAchievement,
    documents, addDocument, removeDocument,
    skillMeta, setSkillLevel, endorseSkill,
    certMeta, setCertMeta,
    professional, updateProfessional, profileCompletion,
    searchQuery, setSearchQuery,
    settings, toggleSetting,
    feedback, reportFeedback, resolveFeedback, removeFeedback,
    promotedJobs, togglePromoteJob,
  }), [
    role, accountRoles, setRole, isVip, upgradeVip,
    authUserId,
    currentSubscription, refreshSubscription, cancelSubscription,
    jobs, jobsLoading, jobsError, refreshJobs,
    savedIds, appliedIds, reportedJobs, toggleSave, applyToJob, updateApplicationStatus, withdrawApplication, postJob, reportJob, removeJob,
    applications, refreshApplications,
    reports, reportsLoading, refreshReports, submitReport, resolveReport, startReportReview, dismissReport, deleteReport,
    ads, activeAds, adsLoading, refreshAds, refreshActiveAds, updateAd, toggleAdStatus, activateAd, rejectAd, deleteAd,
    mediaFiles, mediaLoading, mediaMeta, refreshMedia, uploadMediaFile, updateMediaFile, replaceMediaFile, deleteMediaFile,
    auditLogs, auditLogsLoading, refreshAuditLogs, addAuditLog,
    employerProfile, updateEmployerProfile,
    systemSettings, systemSettingsLoading, refreshSystemSettings, updateSystemSetting,
    posts, likedPostIds, toggleLike, addPost, updatePost, removePost, reportPost, comments, addComment, deleteComment, addReply, sharePost, refreshPosts,
    messages, conversations, sendMessage, ensureConversation, removeConversation, markConvRead, refreshMessages, loadConversationThread, deleteMessage,
    notifications, markAllNotifsRead, markNotifRead, deleteNotification, refreshNotifications, createNotification, connections, toggleConnect,
    incomingRequests, outgoingRequests, liveConnections, refreshConnections, sendRequest, acceptRequest, declineRequest, withdrawRequest, removeConnection, getConnectionStatus,
    candidate, updateCandidate, setAvatar, setCover, addSkill, removeSkill,
    addExperience, removeExperience, addEducation, removeEducation, addCertification, removeCertification,
    addInterest, removeInterest, addLanguage, removeLanguage,
    savedPostIds, toggleSavePost,
    projects, addProject, removeProject,
    achievements, addAchievement, removeAchievement,
    documents, addDocument, removeDocument,
    skillMeta, setSkillLevel, endorseSkill,
    certMeta, setCertMeta, professional, updateProfessional, profileCompletion,
    searchQuery, settings, toggleSetting, feedback, reportFeedback, resolveFeedback, removeFeedback,
    promotedJobs, togglePromoteJob,
  ]);

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
};

// This context hook intentionally lives beside its provider.
// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => {
  const ctx = useContext(AppCtx);
  if (!ctx) throw new Error("useApp must be used within AppStoreProvider");
  return ctx;
};
