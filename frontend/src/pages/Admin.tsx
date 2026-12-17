import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  BarChart3, Bot, Briefcase, DollarSign, FileText, Image as ImageIcon, LayoutDashboard,
  Megaphone, Settings as SettingsIcon, Shield, Star, TrendingUp, Users,
  Sun, Moon, AlertTriangle, Eye, Ban, Check, ChevronUp, ChevronDown, Plus, X, Crown, LogOut,
  Pause, Play, Trash2, CheckCircle2, XCircle, Search, RefreshCw, KeyRound, Globe, Lock,
  Edit3, ShieldCheck, ChevronLeft, ChevronRight, Sparkles, MessageSquare
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { useTheme } from "@/components/providers/ThemeContext";
import { useT } from "@/lib/language";

const isAdminRole = (value: string): value is "user" | "job_seeker" | "employer" | "admin" =>
  value === "user" || value === "job_seeker" || value === "employer" || value === "admin";
import { useApp } from "@/store/AppStore";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { authApi } from "@/lib/authApi";
import {
  adminApi,
  type AdminDashboardTotals,
  type AdminUserItem,
  type AdminJobItem,
  type AdminAuditLogRecord,
  type AdminSystemSettingItem,
  type AdminMediaPost,
  backendAuditLogToFrontend,
} from "@/lib/adminApi";
import { AdvertisementManager } from "@/components/ads/AdvertisementManager";
import { PlatformAdvertisementManager } from "@/components/ads/PlatformAdvertisementManager";
import { AdminReportCasesManager } from "@/components/reports/AdminReportCasesManager";
import { AdminMediaTab } from "@/components/admin/AdminMediaTab";
import FeedbackManagement from "@/components/admin/FeedbackManagement";
import type { AdminReportCaseDetails } from "@/lib/reportApi";

const adminLinks = [
  { id: "overview", path: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "users", path: "users", label: "Users", icon: Users },
  { id: "jobs", path: "jobs", label: "Jobs", icon: Briefcase },
  { id: "media", path: "media", label: "Media", icon: ImageIcon },
  { id: "ads", path: "ads", label: "Ads", icon: Megaphone },
  { id: "reports", path: "reports", label: "Reports & Moderation", icon: AlertTriangle },
  { id: "feedback", path: "feedback", label: "Feedback Management", icon: MessageSquare },
  { id: "audit", path: "audit", label: "Audit Logs", icon: Shield },
  { id: "ai", path: "ai", label: "AI Control", icon: Bot },
  { id: "settings", path: "settings", label: "System Settings", icon: SettingsIcon },
];

const palette = ["hsl(43 90% 58%)", "hsl(28 92% 58%)", "hsl(160 70% 50%)", "hsl(210 90% 60%)", "hsl(280 75% 65%)", "hsl(340 80% 60%)"];

const Admin = () => {
  const t = useT();
  const [focusMediaPost, setFocusMediaPost] = useState<AdminMediaPost | null>(null);
  const [focusJobId, setFocusJobId] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();
  const { setRole } = useApp();
  const navigate = useNavigate();
  const { section } = useParams();
  const activeLink = adminLinks.find((link) => link.path === (section || "overview"));
  const tab = activeLink?.id;

  const openReportedItem = useCallback((reportCase: AdminReportCaseDetails) => {
    if (reportCase.targetType === "job") {
      setFocusJobId(reportCase.targetId);
      navigate("/admin/jobs");
      return;
    }
    if (reportCase.targetType !== "post") return;

    const target = reportCase.target;
    const visibility = target?.visibility;
    setFocusMediaPost({
      _id: reportCase.targetId,
      content: String(target?.content || ""),
      media: target?.media || [],
      visibility: visibility === "connections" || visibility === "private" ? visibility : "public",
      isBlocked: target?.isBlocked,
      blockReason: target?.blockReason,
      reviewRequest: target?.reviewRequest,
      deletedAt: target?.deletedAt,
      moderationReason: target?.moderationReason,
      moderationStatus: target?.moderationStatus,
      createdAt: target?.createdAt || reportCase.firstReportedAt || new Date().toISOString(),
      reportCount: reportCase.reportCount,
      owner: reportCase.owner,
    });
    navigate("/admin/media");
  }, [navigate]);

  const clearFocusedMediaPost = useCallback(() => setFocusMediaPost(null), []);
  const clearFocusedJob = useCallback(() => setFocusJobId(null), []);

  if (!activeLink) return <Navigate to="/admin" replace />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/85 px-4 backdrop-blur-xl">
        <div className="flex items-center gap-2">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Shield className="h-4 w-4" />
          </div>
          <span className="font-bold tracking-tight">{t("GoldHire Super Admin Console")}</span>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Badge variant="secondary" className="bg-primary/15 text-primary border-primary/20">
            <Crown className="mr-1 h-3 w-3 fill-primary" /> Super Admin
          </Badge>
          <Avatar className="h-8 w-8 border border-border">
            <AvatarImage src="https://api.dicebear.com/7.x/avataaars/svg?seed=admin" />
            <AvatarFallback>AD</AvatarFallback>
          </Avatar>
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
            onClick={async () => {
              try {
                await authApi.logout();
              } catch {
                // ignore
              }
              setRole("user");
              toast.success(t("Signed out of Admin Console"));
              navigate("/login");
            }}
          >
            <LogOut className="mr-1.5 h-4 w-4" /> Sign out
          </Button>
        </div>
      </header>

      <div className="flex">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 flex-col border-r border-border p-3 md:flex">
          <div className="px-3 pb-3 pt-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Admin Workspace
            </p>
          </div>
          <nav className="space-y-1">
            {adminLinks.map((l) => (
              <Link
                key={l.id}
                to={`/admin/${l.path}`}
                aria-current={tab === l.id ? "page" : undefined}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                  tab === l.id
                    ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <l.icon className="h-4 w-4" />
                {t(l.label)}
              </Link>
            ))}
          </nav>

          <div className="mt-auto space-y-2 border-t border-border pt-3">
            <button
              onClick={toggleTheme}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition hover:bg-muted hover:text-foreground"
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {theme === "dark" ? t("Light Mode") : t("Dark Mode")}
            </button>
          </div>
        </aside>

        <main className={cn(
          "min-w-0 flex-1 p-6",
          tab === "ai" || tab === "settings" ? "max-w-none" : "max-w-7xl",
        )}>
          {tab === "overview" && <Overview />}
          {tab === "users" && <UsersTab />}
          {tab === "jobs" && <JobsTab focusJobId={focusJobId} onFocusJobHandled={clearFocusedJob} />}
          {tab === "media" && <AdminMediaTab focusPost={focusMediaPost} onFocusPostHandled={clearFocusedMediaPost} />}
          {tab === "ads" && <AdsTab />}
          {tab === "reports" && <ReportsModerationTab onOpenReportedItem={openReportedItem} />}
          {tab === "feedback" && <FeedbackManagement />}
          {tab === "audit" && <AuditLogsTab />}
          {tab === "ai" && <AITab />}
          {tab === "settings" && <SettingsTab />}
        </main>
      </div>
    </div>
  );
};

// ======================================================================
// 1. OVERVIEW TAB (Connected to GET /api/v1/admin/dashboard)
// ======================================================================
const Overview = () => {
  const t = useT();
  const [totals, setTotals] = useState<AdminDashboardTotals | null>(null);
  const [recentUsers, setRecentUsers] = useState<AdminUserItem[]>([]);
  const [recentJobs, setRecentJobs] = useState<AdminJobItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastSynced, setLastSynced] = useState<Date>(new Date());

  const fetchDashboardStats = useCallback(async () => {
    try {
      setLoading(true);
      const [res, usersRes, jobsRes] = await Promise.all([
        adminApi.getDashboard(),
        adminApi.listUsers({ page: 1, limit: 5 }),
        adminApi.listJobs({ page: 1, limit: 5 }),
      ]);
      if (res.success && res.data?.totals) {
        setTotals(res.data.totals);
        setLastSynced(new Date());
      }
      if (usersRes.success) setRecentUsers(usersRes.data || []);
      if (jobsRes.success) setRecentJobs(jobsRes.data || []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to load dashboard metrics"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void fetchDashboardStats();
  }, [fetchDashboardStats]);

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Platform Real-Time Analytics")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Synchronized directly with MongoDB Atlas cluster · Last updated: {lastSynced.toLocaleTimeString()}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-2 text-xs h-8"
          onClick={fetchDashboardStats}
          disabled={loading}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Sync Live Metrics
        </Button>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <KPI
          icon={<Users className="h-5 w-5" />}
          label={t('Registered Users')}
          value={totals ? totals.users.toLocaleString() : "--"}
          trend={t('+Live')}
          color={palette[0]}
        />
        <KPI
          icon={<Briefcase className="h-5 w-5" />}
          label={t('Active Jobs')}
          value={totals ? (totals.activeJobs ?? totals.jobs).toLocaleString() : "--"}
          trend={t('+Live')}
          color={palette[3]}
        />
        <KPI
          icon={<Megaphone className="h-5 w-5" />}
          label={t('Active Sponsored Ads')}
          value={totals ? totals.activeAdvertisements.toLocaleString() : "--"}
          trend={t('+Live')}
          color={palette[2]}
        />
        <KPI
          icon={<AlertTriangle className="h-5 w-5" />}
          label={t('Pending Reports')}
          value={totals ? totals.reports.toLocaleString() : "--"}
          trend={t('+Live')}
          color={palette[4]}
        />
        <KPI
          icon={<Shield className="h-5 w-5" />}
          label={t('Security Audit Logs')}
          value={totals ? totals.auditLogs.toLocaleString() : "--"}
          trend={t('+Live')}
          color={palette[1]}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <KPI icon={<Users className="h-5 w-5" />} label={t('Active Accounts')} value={totals?.activeUsers?.toLocaleString() || "0"} trend={t('Live')} color={palette[2]} />
        <KPI icon={<Briefcase className="h-5 w-5" />} label={t('Job Applications')} value={totals?.applications?.toLocaleString() || "0"} trend={t('Live')} color={palette[3]} />
        <KPI icon={<Crown className="h-5 w-5" />} label={t('Active Subscriptions')} value={totals?.activeSubscriptions?.toLocaleString() || "0"} trend={t('Live')} color={palette[4]} />
        <KPI icon={<DollarSign className="h-5 w-5" />} label={t('Successful Revenue')} value={`${(totals?.revenue || 0).toLocaleString()} ETB`} trend={`${totals?.successfulPayments || 0} {t("payments")}`} color={palette[0]} />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <ChartCard title={t("Account Distribution")}>
          <div className="grid h-full grid-cols-2 gap-3 content-center">
            {[
              ["Candidates", totals?.candidates || 0, palette[0]],
              ["Employers", totals?.employers || 0, palette[3]],
              ["Active", totals?.activeUsers || 0, palette[2]],
              ["Suspended", totals?.suspendedUsers || 0, palette[5]],
            ].map(([label, value, color]) => (
              <div key={String(label)} className="rounded-xl border border-border/60 bg-muted/20 p-4">
                <span className="block h-2 w-8 rounded-full" style={{ background: String(color) }} />
                <p className="mt-3 text-xl font-bold">{Number(value).toLocaleString()}</p>
                <p className="text-xs text-muted-foreground">{t(String(label))}</p>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title={t("Job Lifecycle")}>
          <div className="space-y-4 pt-4">
            {[
              ["Open", totals?.activeJobs || 0, palette[2]],
              ["Draft", totals?.draftJobs || 0, palette[0]],
              ["Closed", totals?.closedJobs || 0, palette[5]],
              ["All listings", totals?.jobs || 0, palette[3]],
            ].map(([label, value, color]) => (
              <div key={String(label)} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">{label}</span>
                  <span className="font-semibold">{Number(value).toLocaleString()}</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${totals?.jobs ? Math.max(4, (Number(value) / totals.jobs) * 100) : 0}%`,
                      background: String(color),
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </ChartCard>

        <ChartCard title={t("Moderation & Payments")}>
          <div className="grid h-full grid-cols-2 gap-3 content-center">
            {[
              ["Reports", totals?.reports || 0, palette[4]],
              ["Ads", totals?.activeAdvertisements || 0, palette[3]],
              ["Audit logs", totals?.auditLogs || 0, palette[1]],
              ["Payments", totals?.successfulPayments || 0, palette[0]],
            ].map(([label, value, color]) => (
              <div key={String(label)} className="rounded-xl border border-border/60 p-3">
                <p className="text-lg font-bold" style={{ color: String(color) }}>{Number(value).toLocaleString()}</p>
                <p className="text-[11px] text-muted-foreground">{t(String(label))}</p>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card-elevated overflow-hidden">
          <div className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold">{t("Recently Registered Users")}</h2>
          </div>
          <div className="divide-y divide-border">
            {recentUsers.map((user) => (
              <div key={user._id} className="flex items-center justify-between px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{`${user.firstName || ""} ${user.lastName || ""}`.trim() || user.userName || user.email}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                </div>
                <Badge variant="outline" className="text-[10px] capitalize">{user.role.replace("_", " ")}</Badge>
              </div>
            ))}
            {recentUsers.length === 0 && <p className="p-6 text-center text-xs text-muted-foreground">{t("No users found.")}</p>}
          </div>
        </div>

        <div className="card-elevated overflow-hidden">
          <div className="border-b border-border px-5 py-3">
            <h2 className="text-sm font-semibold">{t("Latest Job Listings")}</h2>
          </div>
          <div className="divide-y divide-border">
            {recentJobs.map((job) => (
              <div key={job._id} className="flex items-center justify-between px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium">{job.title}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{job.employer?.companyName || job.employer?.email || t("Direct employer")}</p>
                </div>
                <Badge variant="outline" className="text-[10px] capitalize">{job.status}</Badge>
              </div>
            ))}
            {recentJobs.length === 0 && <p className="p-6 text-center text-xs text-muted-foreground">{t("No jobs found.")}</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

// ======================================================================
// 2. USERS TAB (Connected to GET /api/v1/admin/users, PATCH status/role)
// ======================================================================
const UsersTab = () => {
  const t = useT();
  const [users, setUsers] = useState<AdminUserItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Inspection & Modals
  const [inspectUser, setInspectUser] = useState<AdminUserItem | null>(null);
  const [roleModalUser, setRoleModalUser] = useState<AdminUserItem | null>(null);
  const [selectedRole, setSelectedRole] = useState<"user" | "job_seeker" | "employer" | "admin">("user");

  const loadUsers = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.listUsers({
        page,
        limit: 10,
        role: roleFilter !== "all" ? roleFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        search: submittedSearch || undefined,
      });
      if (res.success && Array.isArray(res.data)) {
        setUsers(res.data);
        if (res.meta) {
          setTotalPages(res.meta.totalPages || 1);
          setTotalCount(res.meta.total || res.data.length);
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to load users from backend"));
    } finally {
      setLoading(false);
    }
  }, [page, roleFilter, statusFilter, submittedSearch, t]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setSubmittedSearch(search.trim());
  };

  const handleToggleStatus = async (user: AdminUserItem) => {
    const newStatus = user.status === "suspended" ? "active" : "suspended";
    try {
      await adminApi.updateUserStatus(user._id, newStatus);
      setUsers((prev) =>
        prev.map((u) => (u._id === user._id ? { ...u, status: newStatus } : u))
      );
      toast.success(newStatus === "suspended" ? `${t("User")} ${user.email} ${t("suspended.")}` : `${t("User")} ${user.email} ${t("activated.")}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to update user status"));
    }
  };

  const handleRoleSave = async () => {
    if (!roleModalUser) return;
    try {
      await adminApi.updateUserRole(roleModalUser._id, selectedRole);
      setUsers((prev) =>
        prev.map((u) => (u._id === roleModalUser._id ? { ...u, role: selectedRole } : u))
      );
      toast.success(`${t("Role updated to")} ${selectedRole} ${t("for")} ${roleModalUser.email}`);
      setRoleModalUser(null);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to update user role"));
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("User Account Governance")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Admin oversight: search, inspect credentials, assign roles, and manage account statuses.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="text-xs font-mono">
            {totalCount} Total Users
          </Badge>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={loadUsers}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="card-elevated p-3 flex flex-col md:flex-row items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder={t("Search by full name, username, or email address...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs h-9"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs h-9"
          >
            <option value="all">{t("All Roles")}</option>
            <option value="job_seeker">{t("Job Seekers")}</option>
            <option value="employer">{t("Employers")}</option>
            <option value="admin">{t("Super Admins")}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs h-9"
          >
            <option value="all">{t("All Statuses")}</option>
            <option value="active">{t("Active")}</option>
            <option value="inactive">{t("Inactive")}</option>
            <option value="suspended">{t("Suspended / Banned")}</option>
          </select>

          <Button type="button" size="sm" onClick={loadUsers} className="text-xs h-9">
            Apply Filter
          </Button>
        </div>
      </div>

      {/* Users Table */}
      <div className="card-elevated overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="p-4">{t("User")}</th>
              <th className="p-4">{t("Role")}</th>
              <th className="p-4">{t("Status")}</th>
              <th className="p-4">{t("Registered")}</th>
              <th className="p-4 text-right">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {users.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-xs text-muted-foreground">
                  {loading ? t("Loading users from database...") : t("No users found matching query.")}
                </td>
              </tr>
            ) : (
              users.map((u) => {
                const fullName = `${u.firstName || ""} ${u.lastName || ""}`.trim() || u.userName || t("User");
                return (
                  <tr key={u._id} className="hover:bg-muted/30 transition-colors">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9">
                          <AvatarImage src={u.profileImage || `https://api.dicebear.com/7.x/avataaars/svg?seed=${u.email}`} />
                          <AvatarFallback>{fullName[0]}</AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-xs text-foreground flex items-center gap-1.5">
                            {fullName}
                            {u.emailVerified && (
                              <ShieldCheck className="h-3 w-3 text-emerald-500 inline" aria-label={t("Email verified")} />
                            )}
                          </p>
                          <p className="text-[11px] text-muted-foreground font-mono">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "capitalize text-[11px]",
                          u.role === "admin" && "bg-amber-500/15 text-amber-500 border-amber-500/20",
                          u.role === "employer" && "bg-blue-500/15 text-blue-500 border-blue-500/20",
                          u.role === "job_seeker" && "bg-purple-500/15 text-purple-400 border-purple-500/20",
                        )}
                      >
                        {u.role.replace("_", " ")}
                      </Badge>
                    </td>
                    <td className="p-4">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "text-[10px] uppercase font-mono tracking-wider",
                          u.status === "active" && "bg-success/15 text-success",
                          u.status === "suspended" && "bg-destructive/15 text-destructive",
                          u.status === "inactive" && "bg-muted text-muted-foreground",
                        )}
                      >
                        {u.status}
                      </Badge>
                    </td>
                    <td className="p-4 text-xs text-muted-foreground">
                      {new Date(u.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs"
                          onClick={() => setInspectUser(u)}
                        >
                          <Eye className="mr-1 h-3.5 w-3.5" /> Inspect
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-primary"
                          onClick={() => {
                            setRoleModalUser(u);
                            setSelectedRole(u.role);
                          }}
                        >
                          <KeyRound className="mr-1 h-3.5 w-3.5" /> Role
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className={cn(
                            "h-7 text-xs",
                            u.status === "suspended" ? "text-success hover:bg-success/10" : "text-destructive hover:bg-destructive/10"
                          )}
                          onClick={() => handleToggleStatus(u)}
                        >
                          {u.status === "suspended" ? (
                            <><Check className="mr-1 h-3.5 w-3.5" /> {t("Unban")}</>
                          ) : (
                            <><Ban className="mr-1 h-3.5 w-3.5" /> {t("Suspend")}</>
                          )}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Pagination Bar */}
        <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted-foreground bg-muted/20">
          <span>{t("Page")} {page} {t("of")} {totalPages}</span>
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              variant="outline"
              size="icon"
              className="h-7 w-7"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Inspect User Details Dialog */}
      <Dialog open={!!inspectUser} onOpenChange={(v) => !v && setInspectUser(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("User Account Overview")}</DialogTitle>
            <DialogDescription>{t("Full details from live MongoDB database.")}</DialogDescription>
          </DialogHeader>
          {inspectUser && (
            <div className="space-y-4 py-2">
              <div className="flex items-center gap-3">
                <Avatar className="h-14 w-14">
                  <AvatarImage src={inspectUser.profileImage || `https://api.dicebear.com/7.x/avataaars/svg?seed=${inspectUser.email}`} />
                  <AvatarFallback>{inspectUser.email[0]}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="font-semibold text-base">{inspectUser.firstName} {inspectUser.lastName}</p>
                  <p className="text-xs text-muted-foreground font-mono">{inspectUser.email}</p>
                  <p className="text-[11px] text-muted-foreground">{t("Username:")} @{inspectUser.userName || t("none")}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <Info label={t('Database ID')} value={inspectUser._id} isMono />
                <Info label={t('Role')} value={inspectUser.role} />
                <Info label={t('Account Status')} value={inspectUser.status} />
                <Info label={t('Phone')} value={inspectUser.phone || t("Not set")} />
                <Info label={t('Email Verified')} value={inspectUser.emailVerified ? `${t("Verified")} (${t("Yes")})` : `${t("Unverified")} (${t("No")})`} />
                <Info label={t('Member Since')} value={new Date(inspectUser.createdAt).toLocaleString()} />
                <Info label={t('Location')} value={inspectUser.location?.city ? `${inspectUser.location.city}, ${inspectUser.location.country}` : t("Global")} />
                <Info label={t('Last Login')} value={inspectUser.lastLogin ? new Date(inspectUser.lastLogin).toLocaleString() : t("Never")} />
              </div>

              {inspectUser.bio && (
                <div className="rounded-lg bg-muted/40 p-3 text-xs border border-border/40">
                  <p className="font-medium text-muted-foreground mb-1 text-[11px]">{t("User Bio:")}</p>
                  <p className="italic">{inspectUser.bio}</p>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setInspectUser(null)}>{t("Close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Role Assignment Dialog */}
      <Dialog open={!!roleModalUser} onOpenChange={(v) => !v && setRoleModalUser(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("Update Platform Role")}</DialogTitle>
            <DialogDescription>
              {t("Modify role permissions for")} <strong>{roleModalUser?.email}</strong>.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <Label className="text-xs">{t("Select Role Assignment")}</Label>
            <select
              value={selectedRole}
              onChange={(e) => {
                if (isAdminRole(e.target.value)) setSelectedRole(e.target.value);
              }}
              className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
            >
              <option value="job_seeker">{t("Job Seeker / Candidate")}</option>
              <option value="employer">{t("Employer / Recruiter")}</option>
              <option value="admin">{t("Super Administrator")}</option>
            </select>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setRoleModalUser(null)}>{t("Cancel")}</Button>
            <Button size="sm" className="glow-gold" onClick={handleRoleSave}>{t("Save Role")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ======================================================================
// 3. JOBS TAB (Connected to GET /api/v1/admin/jobs, PATCH status)
// ======================================================================
interface JobsTabProps {
  focusJobId: string | null;
  onFocusJobHandled: () => void;
}

const JobsTab = ({ focusJobId, onFocusJobHandled }: JobsTabProps) => {
  const t = useT();
  const [jobs, setJobs] = useState<AdminJobItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [blockedFilter, setBlockedFilter] = useState<"all" | "blocked" | "unblocked">("all");
  const [approvalFilter, setApprovalFilter] = useState<"all" | "pending" | "approved" | "rejected">("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [viewJob, setViewJob] = useState<AdminJobItem | null>(null);
  const [blockingJob, setBlockingJob] = useState<AdminJobItem | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [savingBlock, setSavingBlock] = useState(false);
  const [decisionReason, setDecisionReason] = useState("");
  const [decidingReview, setDecidingReview] = useState(false);

  const loadJobs = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.listJobs({
        page,
        limit: 10,
        blocked: blockedFilter !== "all" ? blockedFilter : undefined,
        approvalStatus: approvalFilter !== "all" ? approvalFilter : undefined,
      });
      if (res.success && Array.isArray(res.data)) {
        setJobs(res.data);
        if (res.meta) {
          setTotalPages(res.meta.totalPages || 1);
        }
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to load jobs"));
    } finally {
      setLoading(false);
    }
  }, [page, blockedFilter, approvalFilter, t]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    if (!focusJobId) return;
    let active = true;
    adminApi.getJob(focusJobId)
      .then((response) => {
        if (active) setViewJob(response.data);
      })
      .catch((error: unknown) => {
        if (active) toast.error(error instanceof Error ? error.message : t("Unable to open the reported job."));
      })
      .finally(() => {
        if (active) onFocusJobHandled();
      });
    return () => { active = false; };
  }, [focusJobId, onFocusJobHandled, t]);

  const handleSetJobBlocked = async (jobId: string, blocked: boolean, reason?: string) => {
    try {
      const response = await adminApi.setJobBlocked(jobId, blocked, reason);
      setJobs((prev) =>
        prev.map((j) => (j._id === jobId ? response.data : j))
      );
      toast.success(blocked ? t("Job listing blocked.") : t("Job listing unblocked."));
      setViewJob((current) => current?._id === jobId ? response.data : current);
      if (blockedFilter !== "all") {
        await loadJobs();
      }
      return true;
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to update job block status."));
      return false;
    }
  };

  const submitBlock = async () => {
    if (!blockingJob || blockReason.trim().length < 10) {
      toast.error(t("Enter a block reason of at least 10 characters."));
      return;
    }

    setSavingBlock(true);
    try {
      const saved = await handleSetJobBlocked(blockingJob._id, true, blockReason.trim());
      if (saved) {
        setBlockingJob(null);
        setBlockReason("");
      }
    } finally {
      setSavingBlock(false);
    }
  };

  const decideReview = async (decision: "approve" | "reject") => {
    if (!viewJob) return;
    setDecidingReview(true);
    try {
      const response = await adminApi.decideJobReview(
        viewJob._id,
        decision,
        decisionReason.trim() || undefined
      );
      setJobs((prev) => prev.map((job) => job._id === viewJob._id ? response.data : job));
      setViewJob(response.data);
      setDecisionReason("");
      toast.success(decision === "approve" ? t("Review approved; job unblocked.") : t("Review rejected; job remains blocked."));
      if (blockedFilter !== "all") await loadJobs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to decide the review request."));
    } finally {
      setDecidingReview(false);
    }
  };

  const decideApproval = async (decision: "approve" | "reject") => {
    if (!viewJob) return;
    setDecidingReview(true);
    try {
      const response = await adminApi.decideJobApproval(
        viewJob._id,
        decision,
        decisionReason.trim() || undefined,
      );
      setJobs((previous) => previous.map((job) =>
        job._id === viewJob._id ? response.data : job
      ));
      setViewJob(response.data);
      setDecisionReason("");
      toast.success(
        decision === "approve"
          ? t("Job approved and published.")
          : t("Job approval rejected; the employer has been notified."),
      );
      if (approvalFilter === "pending") await loadJobs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to decide job approval."));
    } finally {
      setDecidingReview(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Job Listing Oversight")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Review employer job postings and block or unblock listings.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={blockedFilter}
            onChange={(e) => {
              setBlockedFilter(e.target.value as "all" | "blocked" | "unblocked");
              setPage(1);
            }}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs h-8"
          >
            <option value="all">{t("All Jobs")}</option>
            <option value="blocked">{t("Blocked")}</option>
            <option value="unblocked">{t("Unblocked")}</option>
          </select>
          <select
            value={approvalFilter}
            onChange={(e) => {
              setApprovalFilter(e.target.value as typeof approvalFilter);
              setPage(1);
            }}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs h-8"
          >
            <option value="all">{t("All Approval States")}</option>
            <option value="pending">{t("Awaiting Approval")}</option>
            <option value="approved">{t("Approved")}</option>
            <option value="rejected">{t("Rejected")}</option>
          </select>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={loadJobs}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="card-elevated divide-y divide-border">
        {jobs.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted-foreground">
            {loading ? t("Loading jobs from database...") : t("No job listings found.")}
          </div>
        ) : (
          jobs.map((j) => (
            <div key={j._id} className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-muted/20 transition-colors">
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold text-sm text-foreground">{j.title}</span>
                  <Badge
                    variant="outline"
                    className={cn(
                      "text-[10px] uppercase font-mono",
                      j.status === "open" && "bg-emerald-500/15 text-emerald-500 border-emerald-500/20",
                      j.status === "closed" && "bg-rose-500/15 text-rose-500 border-rose-500/20",
                      j.status === "draft" && "bg-amber-500/15 text-amber-500 border-amber-500/20",
                      j.status === "filled" && "bg-blue-500/15 text-blue-500 border-blue-500/20",
                    )}
                  >
                    {j.status}
                  </Badge>
                  {j.featured && (
                    <Badge className="bg-primary/15 text-primary border-primary/20 text-[10px]">
                      <Star className="mr-1 h-3 w-3 fill-primary" /> Featured
                    </Badge>
                  )}
                  {j.isBlocked && (
                    <Badge variant="destructive" className="text-[10px]">
                      Blocked
                    </Badge>
                  )}
                  {j.approvalStatus === "pending" && (
                    <Badge className="text-[10px]">{t("Awaiting approval")}</Badge>
                  )}
                  {j.reviewRequest?.status === "pending" && (
                    <Badge className="text-[10px]">{t("Review requested")}</Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                  <span>{t("Employer:")} {j.employer?.companyName || j.employer?.firstName || t("Direct Recruiter")}</span>
                  <span>•</span>
                  <span>{t("Applicants:")} {j.applicationCount ?? 0}</span>
                  <span>•</span>
                  <span>{t("Posted:")} {new Date(j.createdAt).toLocaleDateString()}</span>
                  <span>•</span>
                  <span className="font-mono text-[10px]">{t("ID:")} {j._id.slice(-6)}</span>
                </p>
              </div>

              {/* Moderation Controls */}
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  size="sm"
                  variant={j.isBlocked ? "outline" : "destructive"}
                  className="h-8 text-xs"
                  onClick={() => {
                    if (j.isBlocked) {
                      void handleSetJobBlocked(j._id, false);
                    } else {
                      setBlockingJob(j);
                      setBlockReason("");
                    }
                  }}
                >
                  {j.isBlocked ? (
                    <><Play className="mr-1 h-3.5 w-3.5" />{t("Unblock")}</>
                  ) : (
                    <><Ban className="mr-1 h-3.5 w-3.5" />{t("Block")}</>
                  )}
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => setViewJob(j)}
                >
                  <Eye className="mr-1 h-3.5 w-3.5" /> Details
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Job Details Modal */}
      <Dialog open={!!viewJob} onOpenChange={(v) => !v && setViewJob(null)}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{viewJob?.title}</DialogTitle>
            <DialogDescription>{t("Database Job Record #")}{viewJob?._id}</DialogDescription>
          </DialogHeader>
          {viewJob && (
            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <Info label={t('Status')} value={viewJob.status} />
                <Info label={t('Blocked')} value={viewJob.isBlocked ? t("Yes") : t("No")} />
                <Info label={t('Work Mode')} value={viewJob.workMode || t("Remote")} />
                <Info label={t('Employment Type')} value={viewJob.employmentType || t("Full-time")} />
                <Info label={t('Vacancies')} value={String(viewJob.vacancies ?? 1)} />
                <Info label={t('Applications Received')} value={String(viewJob.applicationCount ?? 0)} />
                <Info label={t('Created At')} value={new Date(viewJob.createdAt).toLocaleString()} />
                {viewJob.approvalStatus && viewJob.approvalStatus !== "not_required" && (
                  <Info label={t('Publication Approval')} value={viewJob.approvalStatus} />
                )}
                {viewJob.autoCloseAt && (
                  <Info label={t('Auto-Closes')} value={new Date(viewJob.autoCloseAt).toLocaleString()} />
                )}
              </div>
              <div className="rounded-lg bg-muted/40 p-3 border border-border/40">
                <p className="font-semibold text-muted-foreground mb-1 text-[11px]">{t("Job Description:")}</p>
                <p className="leading-relaxed text-foreground/90 whitespace-pre-wrap">{viewJob.description}</p>
              </div>
              {viewJob.isBlocked && (
                <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3">
                  <p className="font-semibold text-destructive">{t("Block reason")}</p>
                  <p className="mt-1 whitespace-pre-wrap text-foreground/90">
                    {viewJob.blockReason || t("No reason recorded.")}
                  </p>
                </div>
              )}
              {viewJob.approvalStatus === "pending" && (
                <div className="space-y-3 rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
                  <p className="font-semibold">{t("New job is waiting for publication approval.")}</p>
                  <div>
                    <Label htmlFor="job-approval-decision-reason">{t("Decision note (optional)")}</Label>
                    <Textarea
                      id="job-approval-decision-reason"
                      className="mt-1"
                      rows={2}
                      maxLength={1000}
                      value={decisionReason}
                      onChange={(event) => setDecisionReason(event.target.value)}
                      placeholder={t("Add a note for the employer.")}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => void decideApproval("approve")} disabled={decidingReview}>
                      <CheckCircle2 className="mr-1.5 h-4 w-4" />Approve and publish
                    </Button>
                    <Button size="sm" variant="destructive" onClick={() => void decideApproval("reject")} disabled={decidingReview}>
                      <XCircle className="mr-1.5 h-4 w-4" />Reject
                    </Button>
                  </div>
                </div>
              )}
              {viewJob.reviewRequest && (
                <div className="space-y-3 rounded-lg border border-border/50 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">{t("Employer review request")}</p>
                    <Badge variant={viewJob.reviewRequest.status === "pending" ? "default" : "outline"}>
                      {viewJob.reviewRequest.status || t("No status")}
                    </Badge>
                  </div>
                  <p className="whitespace-pre-wrap text-foreground/90">{viewJob.reviewRequest.reason}</p>
                  {viewJob.reviewRequest.decisionReason && (
                    <p className="text-muted-foreground">
                      {t("Admin response:")} {viewJob.reviewRequest.decisionReason}
                    </p>
                  )}
                  {viewJob.reviewRequest.status === "pending" && (
                    <>
                      <div>
                        <Label htmlFor="job-review-decision-reason">{t("Decision note (optional)")}</Label>
                        <Textarea
                          id="job-review-decision-reason"
                          className="mt-1"
                          rows={2}
                          maxLength={1000}
                          value={decisionReason}
                          onChange={(event) => setDecisionReason(event.target.value)}
                          placeholder={t("Add a note for the employer.")}
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" onClick={() => void decideReview("approve")} disabled={decidingReview}>
                          <CheckCircle2 className="mr-1.5 h-4 w-4" />Approve and unblock
                        </Button>
                        <Button size="sm" variant="destructive" onClick={() => void decideReview("reject")} disabled={decidingReview}>
                          <XCircle className="mr-1.5 h-4 w-4" />Reject request
                        </Button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {viewJob && (
              <Button
                size="sm"
                variant={viewJob.isBlocked ? "outline" : "destructive"}
                onClick={() => {
                  if (viewJob.isBlocked) {
                    void handleSetJobBlocked(viewJob._id, false);
                  } else {
                    setBlockingJob(viewJob);
                    setBlockReason("");
                  }
                }}
              >
                {viewJob.isBlocked ? <><Play className="mr-1.5 h-4 w-4" />{t("Unblock job")}</> : <><Ban className="mr-1.5 h-4 w-4" />{t("Block job")}</>}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setViewJob(null)}>{t("Close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(blockingJob)}
        onOpenChange={(open) => {
          if (!open && !savingBlock) {
            setBlockingJob(null);
            setBlockReason("");
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Block job listing")}</DialogTitle>
            <DialogDescription>
              Explain why “{blockingJob?.title}” is being blocked. The employer will see this reason.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="job-block-reason">{t("Reason for blocking")}</Label>
            <Textarea
              id="job-block-reason"
              value={blockReason}
              onChange={(event) => setBlockReason(event.target.value)}
              rows={4}
              maxLength={1000}
              required
              placeholder={t("Describe the policy issue or required correction.")}
            />
            <p className="text-xs text-muted-foreground">{t("At least 10 characters, up to 1000.")}</p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockingJob(null)} disabled={savingBlock}>{t("Cancel")}</Button>
            <Button variant="destructive" onClick={() => void submitBlock()} disabled={savingBlock || blockReason.trim().length < 10}>
              {savingBlock ? t("Blocking...") : t("Block listing")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ======================================================================
// 4. AUDIT LOGS TAB (Connected to GET /api/v1/audit-logs, POST, DELETE, Stats)
// ======================================================================
const AuditLogsTab = () => {
  const t = useT();
  const [logs, setLogs] = useState<AdminAuditLogRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AdminAuditLogRecord | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [submittedSearch, setSubmittedSearch] = useState("");
  const [stats, setStats] = useState<{ total: number; success: number; failure: number; topActions: Array<{ _id: string; count: number }> } | null>(null);

  // Manual record modal
  const [createOpen, setCreateOpen] = useState(false);
  const [manualAction, setManualAction] = useState("");
  const [manualResource, setManualResource] = useState("Admin");
  const [manualStatus, setManualStatus] = useState<"success" | "failure">("success");
  const [manualNotes, setManualNotes] = useState("");

  const loadAuditLogs = useCallback(async () => {
    try {
      setLoading(true);
      const [listRes, statsRes] = await Promise.allSettled([
        adminApi.listAuditLogs({
          status: statusFilter === "success" || statusFilter === "failure" ? statusFilter : undefined,
          search: submittedSearch || undefined,
        }),
        adminApi.getAuditLogStats(),
      ]);

      if (listRes.status === "fulfilled" && listRes.value.success && Array.isArray(listRes.value.data)) {
        setLogs(listRes.value.data);
      }
      if (statsRes.status === "fulfilled" && statsRes.value.success && statsRes.value.data) {
        setStats(statsRes.value.data);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to load audit logs"));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, submittedSearch, t]);

  useEffect(() => {
    void loadAuditLogs();
  }, [loadAuditLogs]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittedSearch(search.trim());
  };

  const handleCreateManualAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAction.trim()) {
      toast.error(t("Please specify the audit action name"));
      return;
    }
    try {
      setLoading(true);
      await adminApi.createAuditLog({
        action: manualAction.trim().toUpperCase().replace(/\s+/g, "_"),
        resourceType: manualResource,
        status: manualStatus,
        metadata: { notes: manualNotes.trim(), manualEntry: true },
      });
      toast.success(t("Audit entry recorded successfully in MongoDB!"));
      setCreateOpen(false);
      setManualAction("");
      setManualNotes("");
      await loadAuditLogs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to record audit log"));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteLog = async (id: string) => {
    if (!confirm("Are you sure you want to permanently delete this audit record?")) return;
    try {
      await adminApi.deleteAuditLog(id);
      setLogs((p) => p.filter((l) => l._id !== id));
      toast.success(t("Audit record removed"));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to delete audit record"));
    }
  };

  const filteredLogs = useMemo(() => {
    if (!search.trim()) return logs;
    const q = search.toLowerCase();
    return logs.filter(
      (l) =>
        l.action.toLowerCase().includes(q) ||
        l.resourceType.toLowerCase().includes(q) ||
        (l.ipAddress && l.ipAddress.includes(q))
    );
  }, [logs, search]);

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Platform Security Audit Trail")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Immutable log records stored in MongoDB Atlas documenting administrative events and logins.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="gold-gradient text-xs font-medium text-primary-foreground gap-1.5 shadow-sm"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" /> Record Audit Event
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={loadAuditLogs}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh Records
          </Button>
        </div>
      </div>

      {/* KPI Stats Bar */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="card-elevated p-3">
            <span className="text-[10px] text-muted-foreground uppercase font-mono">{t("Total Recorded Events")}</span>
            <p className="text-lg font-bold text-foreground mt-0.5">{stats.total}</p>
          </div>
          <div className="card-elevated p-3">
            <span className="text-[10px] text-success uppercase font-mono">{t("Successful Operations")}</span>
            <p className="text-lg font-bold text-emerald-500 mt-0.5">{stats.success}</p>
          </div>
          <div className="card-elevated p-3">
            <span className="text-[10px] text-destructive uppercase font-mono">{t("Failed Events")}</span>
            <p className="text-lg font-bold text-rose-500 mt-0.5">{stats.failure}</p>
          </div>
          <div className="card-elevated p-3">
            <span className="text-[10px] text-muted-foreground uppercase font-mono">{t("Top Operation")}</span>
            <p className="text-xs font-semibold text-primary truncate mt-1">
              {stats.topActions?.[0]?._id || t("None")}
            </p>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="card-elevated p-3 flex flex-col md:flex-row items-center gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1 w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder={t("Search audit records by action (e.g. LOGIN, UPDATE) or resource...")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 text-xs h-9"
          />
        </form>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-border bg-background px-3 py-1.5 text-xs h-9"
          >
            <option value="all">{t("All Statuses")}</option>
            <option value="success">{t("Success Only")}</option>
            <option value="failure">{t("Failure Only")}</option>
          </select>
          <Button type="button" size="sm" onClick={loadAuditLogs} className="text-xs h-9">
            Filter
          </Button>
        </div>
      </div>

      <div className="card-elevated overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-muted/50 text-left uppercase text-muted-foreground">
            <tr>
              <th className="p-3">{t("Timestamp")}</th>
              <th className="p-3">{t("Action")}</th>
              <th className="p-3">{t("Resource Target")}</th>
              <th className="p-3">{t("Actor / User")}</th>
              <th className="p-3">{t("IP Address")}</th>
              <th className="p-3">{t("Status")}</th>
              <th className="p-3 text-right">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filteredLogs.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center text-muted-foreground">
                  {loading ? t("Loading audit trail from database...") : t("No audit log records found.")}
                </td>
              </tr>
            ) : (
              filteredLogs.map((log) => (
                <tr key={log._id} className="hover:bg-muted/30 transition-colors">
                  <td className="p-3 font-mono text-[11px] text-muted-foreground">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="p-3 font-semibold text-primary">{log.action}</td>
                  <td className="p-3">
                    <Badge variant="outline" className="text-[10px] font-mono">
                      {log.resourceType}
                    </Badge>
                  </td>
                  <td className="p-3 font-mono text-[11px] text-muted-foreground">
                    {typeof log.actorId === "object" ? log.actorId?.email || log.actorId?._id : (log.actorId ? String(log.actorId).slice(-6) : t("System"))}
                  </td>
                  <td className="p-3 font-mono text-[11px]">{log.ipAddress || t("Not recorded")}</td>
                  <td className="p-3">
                    <Badge
                      variant="secondary"
                      className={cn(
                        "text-[10px] uppercase font-mono",
                        log.status === "success" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"
                      )}
                    >
                      {log.status}
                    </Badge>
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 text-[11px]"
                        onClick={() => setSelectedLog(log)}
                      >
                        Inspect
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                        title={t("Delete log")}
                        onClick={() => handleDeleteLog(log._id)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Manual Audit Record Creation Modal */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateManualAudit}>
            <DialogHeader>
              <DialogTitle>{t("Record Manual Audit Event")}</DialogTitle>
              <DialogDescription>{t("Submit an administrative compliance record into MongoDB Atlas.")}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-3 text-xs">
              <div className="space-y-1">
                <Label className="text-xs">{t("Action Name")}</Label>
                <Input
                  placeholder={t("e.g. COMPLIANCE_REVIEW or BACKUP_CREATED")}
                  value={manualAction}
                  onChange={(e) => setManualAction(e.target.value)}
                  className="text-xs font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{t("Resource Type")}</Label>
                  <select
                    value={manualResource}
                    onChange={(e) => setManualResource(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="Admin">{t("Admin")}</option>
                    <option value="User">{t("User")}</option>
                    <option value="Job">{t("Job")}</option>
                    <option value="Payment">{t("Payment")}</option>
                    <option value="System">{t("System")}</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t("Status")}</Label>
                  <select
                    value={manualStatus}
                    onChange={(e) => setManualStatus(e.target.value === "failure" ? "failure" : "success")}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="success">{t("Success")}</option>
                    <option value="failure">{t("Failure")}</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("Audit Details & Notes")}</Label>
                <Textarea
                  placeholder={t("Context, reason, or verification details...")}
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                  className="text-xs min-h-[70px]"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="glow-gold" disabled={loading}>
                Record Entry
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Inspect Audit Record Dialog */}
      <Dialog open={!!selectedLog} onOpenChange={(v) => !v && setSelectedLog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Audit Record Inspection")}</DialogTitle>
            <DialogDescription>{t("Immutable trace record from MongoDB.")}</DialogDescription>
          </DialogHeader>
          {selectedLog && (
            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <Info label={t('Log ID')} value={selectedLog._id} isMono />
                <Info label={t('Action')} value={selectedLog.action} />
                <Info label={t('Resource Type')} value={selectedLog.resourceType} />
                <Info label={t('Status')} value={selectedLog.status.toUpperCase()} />
                <Info label={t('Timestamp')} value={new Date(selectedLog.createdAt).toLocaleString()} />
                <Info label={t('IP Address')} value={selectedLog.ipAddress || t("Not recorded")} isMono />
              </div>
              <div className="rounded-lg bg-muted/40 p-2.5 font-mono text-[11px] border border-border/40">
                <p className="text-muted-foreground mb-1">{t("User Agent:")}</p>
                <p className="break-all">{selectedLog.userAgent || t("Unknown")}</p>
              </div>
              {selectedLog.metadata && (
                <div className="rounded-lg bg-muted/40 p-2.5 font-mono text-[11px] border border-border/40">
                  <p className="text-muted-foreground mb-1">{t("Metadata Payload:")}</p>
                  <pre className="text-[10px] overflow-auto max-h-40">{JSON.stringify(selectedLog.metadata, null, 2)}</pre>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSelectedLog(null)}>{t("Close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

// ======================================================================
// 5. SYSTEM SETTINGS TAB (Connected to REST /api/v1/admin/settings/*)
// ======================================================================
const parseSettingValue = (input: string): unknown => {
  const value = input.trim();
  if (value === "true") return true;
  if (value === "false") return false;
  if (value !== "" && Number.isFinite(Number(value))) return Number(value);
  if (value.startsWith("{") || value.startsWith("[") || value.startsWith('"')) {
    try {
      return JSON.parse(value);
    } catch {
      return input;
    }
  }
  return input;
};

const readBooleanSetting = (value: unknown, fallback: boolean) => {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return fallback;
};

const readNumberSetting = (value: unknown, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const DEFAULT_SUBSCRIPTION_PLANS = {
  free: {
    enabled: true,
    amount: 0,
    currency: "ETB",
    durationDays: 30,
    features: {},
    limits: {
      jobMatches: 3,
      askAi: 3,
      jobPosts: 3,
      attachmentsPerPeriod: 2,
      maxAttachmentSizeMb: 5,
    },
  },
  pro: {
    enabled: true,
    currency: "ETB",
    prices: { monthly: 500, yearly: 4800 },
    durations: { monthly: 30, yearly: 365 },
    features: {
      advancedRecommendations: true,
      detailedMatchAnalysis: true,
      resumeGuidance: true,
      resumeScreening: true,
      candidateRanking: true,
      candidateDiscovery: true,
      aiPostWriting: true,
      advertisingCampaigns: true,
    },
    limits: {
      jobMatches: 20,
      askAi: 100,
      jobPosts: 20,
      attachmentsPerPeriod: 50,
      maxAttachmentSizeMb: 25,
    },
  },
};

const SettingsTab = () => {
  const t = useT();
  const { refreshSystemSettings } = useApp();
  const [settingsList, setSettingsList] = useState<AdminSystemSettingItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [settingToDelete, setSettingToDelete] = useState<string | null>(null);

  // Quick switch settings
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    "The platform is in scheduled maintenance. Some features may be temporarily unavailable.",
  );
  const [registrationOpen, setRegistrationOpen] = useState(true);
  const [emailVerificationRequired, setEmailVerificationRequired] = useState(true);
  const [jobApprovalRequired, setJobApprovalRequired] = useState(false);
  const [platformFee, setPlatformFee] = useState("5");
  const [currency, setCurrency] = useState("ETB");
  const [maxUploadMb, setMaxUploadMb] = useState("10");
  const [maxMessageAttachmentMb, setMaxMessageAttachmentMb] = useState("10");
  const [autoCloseJobsAfterDays, setAutoCloseJobsAfterDays] = useState("0");
  const [subscriptionPlansJson, setSubscriptionPlansJson] = useState(
    JSON.stringify(DEFAULT_SUBSCRIPTION_PLANS, null, 2),
  );

  // Create custom setting modal
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState("general");
  const [newIsPublic, setNewIsPublic] = useState(false);

  // Edit custom setting modal
  const [editSetting, setEditSetting] = useState<AdminSystemSettingItem | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.listSystemSettings({ limit: 100 });
      if (!res.success || !Array.isArray(res.data)) {
        throw new Error("The system settings response was invalid.");
      }
      setSettingsList(res.data);

      const getValue = (key: string) => res.data.find((setting) => setting.key === key)?.value;
      setMaintenanceMode(readBooleanSetting(getValue("maintenance_mode"), false));
      const savedMaintenanceMessage = getValue("maintenance_message");
      setMaintenanceMessage(
        typeof savedMaintenanceMessage === "string"
          ? savedMaintenanceMessage
          : "The platform is in scheduled maintenance. Some features may be temporarily unavailable.",
      );
      setRegistrationOpen(readBooleanSetting(getValue("registration_open"), true));
      setEmailVerificationRequired(readBooleanSetting(getValue("email_verification_required"), true));
      setJobApprovalRequired(readBooleanSetting(getValue("job_approval_required"), false));
      setPlatformFee(String(readNumberSetting(getValue("platform_fee_percent"), 5)));
      const savedCurrency = getValue("chapa_currency");
      setCurrency(typeof savedCurrency === "string" ? savedCurrency.toUpperCase() : "ETB");
      const loadedMaxUploadMb = readNumberSetting(getValue("max_upload_size_mb"), 10);
      setMaxUploadMb(String(loadedMaxUploadMb));
      setMaxMessageAttachmentMb(
        String(readNumberSetting(getValue("max_message_attachment_size_mb"), loadedMaxUploadMb)),
      );
      setAutoCloseJobsAfterDays(
        String(readNumberSetting(getValue("auto_close_jobs_after_days"), 0)),
      );
      const savedPlans = getValue("subscription_plans");
      setSubscriptionPlansJson(JSON.stringify(
        savedPlans && typeof savedPlans === "object" ? savedPlans : DEFAULT_SUBSCRIPTION_PLANS,
        null,
        2,
      ));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to load system settings"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSaveQuickConfig = async () => {
    const parsedFee = Number(platformFee);
    const parsedUploadLimit = Number(maxUploadMb);
    const parsedMessageAttachmentLimit = Number(maxMessageAttachmentMb);
    const parsedAutoCloseDays = Number(autoCloseJobsAfterDays);
    const normalizedCurrency = currency.trim().toUpperCase();
    if (!Number.isFinite(parsedFee) || parsedFee < 0 || parsedFee > 100) {
      toast.error(t("Platform commission must be between 0 and 100 percent."));
      return;
    }
    if (!["ETB", "USD"].includes(normalizedCurrency)) {
      toast.error(t("Chapa billing currency must be ETB or USD."));
      return;
    }
    if (!Number.isInteger(parsedUploadLimit) || parsedUploadLimit < 1 || parsedUploadLimit > 50) {
      toast.error(t("Maximum upload size must be a whole number between 1 and 50 MB."));
      return;
    }
    if (!maintenanceMessage.trim() || maintenanceMessage.trim().length > 500) {
      toast.error(t("Maintenance message must contain between 1 and 500 characters."));
      return;
    }
    if (!Number.isInteger(parsedMessageAttachmentLimit) || parsedMessageAttachmentLimit < 1 || parsedMessageAttachmentLimit > 50) {
      toast.error(t("Message attachment limit must be a whole number between 1 and 50 MB."));
      return;
    }
    if (!Number.isInteger(parsedAutoCloseDays) || parsedAutoCloseDays < 0 || parsedAutoCloseDays > 365) {
      toast.error(t("Job auto-close days must be a whole number between 0 and 365."));
      return;
    }

    try {
      setLoading(true);
      const updates = [
        { key: "maintenance_mode", value: maintenanceMode, description: "Platform maintenance banner flag", category: "system" },
        { key: "maintenance_message", value: maintenanceMessage.trim(), description: "Message displayed in the maintenance banner", category: "system" },
        { key: "registration_open", value: registrationOpen, description: "New candidate and employer registrations toggle", category: "system" },
        { key: "email_verification_required", value: emailVerificationRequired, description: "Require email verification before password sign-in", category: "system" },
        { key: "job_approval_required", value: jobApprovalRequired, description: "Require admin approval before new jobs go live", category: "jobs" },
        { key: "platform_fee_percent", value: parsedFee, description: "Configured placement commission rate; not applied because placement payments are not implemented", category: "billing" },
        { key: "chapa_currency", value: normalizedCurrency, description: "Default platform payment currency", category: "billing" },
        { key: "max_upload_size_mb", value: parsedUploadLimit, description: "Maximum document & resume upload size in megabytes", category: "system" },
        { key: "max_message_attachment_size_mb", value: parsedMessageAttachmentLimit, description: "Maximum size of message attachments in megabytes", category: "system" },
        { key: "auto_close_jobs_after_days", value: parsedAutoCloseDays, description: "Automatically expire jobs after publication; zero disables auto-close", category: "jobs" },
      ];

      for (const item of updates) {
        await adminApi.saveSystemSetting(item.key, {
          value: item.value,
          description: item.description,
          category: item.category,
        });
      }

      toast.success(t("Platform settings saved and applied."));
      await refreshSystemSettings();
      await loadSettings();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to save settings"));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSubscriptionPlans = async () => {
    try {
      const value = JSON.parse(subscriptionPlansJson);
      if (!value || typeof value !== "object" || !value.free || !value.pro) {
        throw new Error(t("Plan configuration must include Free and Pro objects."));
      }
      setLoading(true);
      await adminApi.saveSystemSetting("subscription_plans", {
        value,
        description: "Free and Pro subscription prices, durations, feature availability, and usage limits",
        category: "subscription",
        isPublic: false,
      });
      toast.success(t("Subscription plans saved."));
      await loadSettings();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Invalid subscription plan configuration."));
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCustomSetting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim()) {
      toast.error(t("Please enter a valid key name"));
      return;
    }

    try {
      setLoading(true);
      const parsedValue = parseSettingValue(newValue);

      await adminApi.createSystemSetting({
        key: newKey.trim().toLowerCase().replace(/\s+/g, "_"),
        value: parsedValue,
        description: newDesc.trim(),
        category: newCategory.trim().toLowerCase(),
        isPublic: newIsPublic,
      });

      toast.success(`${t("Setting")} '${newKey}' ${t("created successfully in database")}`);
      setCreateModalOpen(false);
      setNewKey("");
      setNewValue("");
      setNewDesc("");
      await loadSettings();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to create setting"));
    } finally {
      setLoading(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editSetting) return;
    try {
      setLoading(true);
      const parsedValue = parseSettingValue(editValue);

      await adminApi.updateSystemSetting(editSetting.key, {
        value: parsedValue,
        description: editDesc,
      });

      toast.success(`${t("Setting")} '${editSetting.key}' ${t("updated")}`);
      setEditSetting(null);
      await loadSettings();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to update setting"));
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteSetting = async () => {
    if (!settingToDelete) return;
    const key = settingToDelete;
    try {
      setLoading(true);
      await adminApi.deleteSystemSetting(key);
      toast.success(`${t("Setting")} '${key}' ${t("deleted from database")}`);
      setSettingToDelete(null);
      await loadSettings();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to delete setting"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("System Settings & Platform Parameters")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Full REST API control over global environment flags, billing parameters, and feature toggles.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="gold-gradient text-xs font-medium text-primary-foreground gap-1.5 shadow-sm"
            onClick={() => setCreateModalOpen(true)}
          >
            <Plus className="h-3.5 w-3.5" /> Register Custom Setting
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={loadSettings}
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
      </div>

      {/* Quick Platform Configuration */}
      <div className="card-elevated p-6 space-y-5">
        <div className="flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <SettingsIcon className="h-4 w-4 text-primary" />
            <h2 className="font-semibold text-sm">{t("Core Platform Configuration")}</h2>
          </div>
          <Badge variant="outline" className="text-[11px] font-mono">
            MongoDB Atlas Synchronized
          </Badge>
        </div>

        <Toggle
          label={t('Maintenance Mode Banner')}
          desc={t('Broadcast maintenance advisory alert across candidate and recruiter sessions')}
          v={maintenanceMode}
          on={setMaintenanceMode}
          disabled={loading}
        />

        <Toggle
          label={t('Open Candidate & Employer Signups')}
          desc={t('Enable new user onboarding. Disabling puts platform in invite-only mode')}
          v={registrationOpen}
          on={setRegistrationOpen}
          disabled={loading}
        />
        <Toggle
          label={t('Require Email Verification')}
          desc={t('Require candidates and employers to verify an email before password sign-in. Turning it off verifies new registrations immediately.')}
          v={emailVerificationRequired}
          on={setEmailVerificationRequired}
          disabled={loading}
        />
        <Toggle
          label={t('Require Admin Approval for New Jobs')}
          desc={t('New publish requests stay in draft until approved. Turning this off does not publish jobs already awaiting review.')}
          v={jobApprovalRequired}
          on={setJobApprovalRequired}
          disabled={loading}
        />

        <div className="space-y-1.5">
          <Label className="text-xs">{t("Maintenance Banner Message")}</Label>
          <Textarea
            value={maintenanceMessage}
            onChange={(e) => setMaintenanceMessage(e.target.value)}
            maxLength={500}
            rows={2}
            disabled={loading}
            placeholder={t("Write the notice visitors will see during maintenance.")}
          />
          <p className="text-[11px] text-muted-foreground">
            Shown only while Maintenance Mode Banner is enabled. Up to 500 characters.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 pt-2">
          <div className="space-y-1.5">
            <Label className="text-xs">{t("Placement Commission Rate (%)")}</Label>
            <Input
              type="number"
              min={0}
              max={100}
              step="0.1"
              value={platformFee}
              onChange={(e) => setPlatformFee(e.target.value)}
              disabled={loading}
              className="text-xs"
            />
            <p className="text-[11px] text-muted-foreground">
              Stored for configuration; no placement-payment flow currently applies this rate.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("Billing Currency")}</Label>
            <Input
              value={currency}
              onChange={(e) => setCurrency(e.target.value.toUpperCase())}
              maxLength={3}
              minLength={3}
              placeholder="ETB"
              disabled={loading}
              className="text-xs font-mono uppercase"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("Maximum File Upload Size (MB)")}</Label>
            <Input
              type="number"
              min={1}
              max={50}
              step={1}
              value={maxUploadMb}
              onChange={(e) => setMaxUploadMb(e.target.value)}
              disabled={loading}
              className="text-xs"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("Message Attachment Limit (MB)")}</Label>
            <Input
              type="number"
              min={1}
              max={50}
              step={1}
              value={maxMessageAttachmentMb}
              onChange={(e) => setMaxMessageAttachmentMb(e.target.value)}
              disabled={loading}
              className="text-xs"
            />
            <p className="text-[11px] text-muted-foreground">
              Effective upload size is also limited by Maximum File Upload Size.
            </p>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">{t("Auto-Close New Jobs After (Days)")}</Label>
            <Input
              type="number"
              min={0}
              max={365}
              step={1}
              value={autoCloseJobsAfterDays}
              onChange={(e) => setAutoCloseJobsAfterDays(e.target.value)}
              disabled={loading}
              className="text-xs"
            />
            <p className="text-[11px] text-muted-foreground">
              Applies to newly published jobs; 0 disables automatic closing.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-border/50">
          <Button variant="outline" size="sm" onClick={loadSettings} disabled={loading}>
            Revert Changes
          </Button>
          <Button size="sm" className="glow-gold font-medium" onClick={handleSaveQuickConfig} disabled={loading}>
            {loading ? t("Saving to Database...") : t("Save Platform Parameters")}
          </Button>
        </div>
      </div>

      <div className="card-elevated p-6 space-y-3">
        <div>
          <h2 className="font-semibold text-sm">{t("Free and Pro Subscription Plans")}</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Configure prices, duration, enabled Pro features, match/AI/job limits, and attachment limits. Usage periods reset monthly for Free and at the configured subscription period for Pro.")}
          </p>
        </div>
        <Textarea
          value={subscriptionPlansJson}
          onChange={(event) => setSubscriptionPlansJson(event.target.value)}
          rows={22}
          disabled={loading}
          className="font-mono text-xs"
          aria-label={t("Subscription plan configuration JSON")}
        />
        <div className="flex justify-end">
          <Button size="sm" className="glow-gold" onClick={handleSaveSubscriptionPlans} disabled={loading}>
            {t("Save Subscription Plans")}
          </Button>
        </div>
      </div>

      {/* Dynamic Registered System Settings Table */}
      <div className="space-y-3">
        <h2 className="font-semibold text-sm">{t("Database System Settings Registry")} ({settingsList.length})</h2>
        <div className="card-elevated overflow-hidden">
          <table className="w-full text-xs">
            <thead className="bg-muted/50 text-left uppercase text-muted-foreground">
              <tr>
                <th className="p-3">{t("Key")}</th>
                <th className="p-3">{t("Current Value")}</th>
                <th className="p-3">{t("Category")}</th>
                <th className="p-3">{t("Visibility")}</th>
                <th className="p-3">{t("Description")}</th>
                <th className="p-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {settingsList.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-muted-foreground">
                    No custom system settings found. Register one above.
                  </td>
                </tr>
              ) : (
                settingsList.map((s) => (
                  <tr key={s._id || s.key} className="hover:bg-muted/30 transition-colors">
                    <td className="p-3 font-mono font-medium text-foreground">{s.key}</td>
                    <td className="p-3 font-mono text-primary font-semibold">
                      {typeof s.value === "object" ? JSON.stringify(s.value) : String(s.value)}
                    </td>
                    <td className="p-3">
                      <Badge variant="outline" className="text-[10px] uppercase font-mono">
                        {s.category || "general"}
                      </Badge>
                    </td>
                    <td className="p-3">
                      {s.isPublic ? (
                        <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-500 text-[10px]">
                          <Globe className="mr-1 h-2.5 w-2.5" /> Public
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px] text-muted-foreground">
                          <Lock className="mr-1 h-2.5 w-2.5" /> Private
                        </Badge>
                      )}
                    </td>
                    <td className="p-3 text-muted-foreground max-w-xs truncate">{s.description || "--"}</td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                          title={t("Edit Setting")}
                          onClick={() => {
                            setEditSetting(s);
                            setEditValue(typeof s.value === "object" ? JSON.stringify(s.value) : String(s.value));
                            setEditDesc(s.description || "");
                          }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                          title={t("Delete Setting")}
                          onClick={() => setSettingToDelete(s.key)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Setting Modal Dialog */}
      <Dialog open={createModalOpen} onOpenChange={setCreateModalOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateCustomSetting}>
            <DialogHeader>
              <DialogTitle>{t("Register New System Setting")}</DialogTitle>
              <DialogDescription>{t("Store a dynamic platform key-value parameter in MongoDB.")}</DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-3 text-xs">
              <div className="space-y-1">
                <Label className="text-xs">{t("Setting Key (unique identifier)")}</Label>
                <Input
                  placeholder={t("e.g. auth_max_failed_attempts")}
                  value={newKey}
                  onChange={(e) => setNewKey(e.target.value)}
                  className="text-xs font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("Setting Value")}</Label>
                <Input
                  placeholder={t("e.g. 5 or true or 'EUR'")}
                  value={newValue}
                  onChange={(e) => setNewValue(e.target.value)}
                  className="text-xs font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">{t("Category")}</Label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                  >
                    <option value="general">{t("General")}</option>
                    <option value="system">{t("System")}</option>
                    <option value="billing">{t("Billing")}</option>
                    <option value="ai">{t("AI Engine")}</option>
                    <option value="security">{t("Security")}</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <Label className="text-xs">{t("Public Visibility")}</Label>
                  <div className="flex items-center gap-2 pt-2">
                    <Switch checked={newIsPublic} onCheckedChange={setNewIsPublic} />
                    <span className="text-[11px] text-muted-foreground">{t("Expose in public API")}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("Description")}</Label>
                <Textarea
                  placeholder={t("Briefly describe what this configuration controls...")}
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="text-xs"
                />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => setCreateModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm" className="glow-gold" disabled={loading}>
                Create Setting
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Setting Modal Dialog */}
      <Dialog open={!!editSetting} onOpenChange={(v) => !v && setEditSetting(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Edit Setting:")} {editSetting?.key}</DialogTitle>
            <DialogDescription>{t("Modify value and description for this setting.")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-3 text-xs">
            <div className="space-y-1">
              <Label className="text-xs">{t("Value")}</Label>
              <Input
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="text-xs font-mono"
                required
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs">{t("Description")}</Label>
              <Textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="text-xs"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setEditSetting(null)}>
              Cancel
            </Button>
            <Button size="sm" className="glow-gold" onClick={handleSaveEdit} disabled={loading}>
              Save Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(settingToDelete)}
        onOpenChange={(open) => !open && !loading && setSettingToDelete(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete this system setting?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("This permanently deletes")} “{settingToDelete}” {t("from the database. This action cannot be undone.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={loading}>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={loading}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteSetting();
              }}
            >
              {t("Delete setting")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

// ======================================================================
// 6. AI CONTROL TAB (Integrated with live SystemSettings)
// ======================================================================
const AITab = () => {
  const t = useT();
  const [matchThreshold, setMatchThreshold] = useState([80]);
  const [autoMatch, setAutoMatch] = useState(true);
  const [resumeAI, setResumeAI] = useState(false);
  const [resumeGuidance, setResumeGuidance] = useState(false);
  const [candidateRanking, setCandidateRanking] = useState(false);
  const [postSuggest, setPostSuggest] = useState(false);
  const [moderation, setModeration] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadAISettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await adminApi.listSystemSettings({ limit: 100 });
      if (!res.success) return;
      const values = new Map(res.data.map((setting) => [setting.key, setting.value]));
      const readBoolean = (key: string, fallback: boolean) => {
        const value = values.get(key);
        if (value === true || value === "true") return true;
        if (value === false || value === "false") return false;
        return fallback;
      };
      if (values.has("ai_matching_threshold")) {
        const threshold = Number(values.get("ai_matching_threshold"));
        setMatchThreshold([Number.isFinite(threshold) ? Math.min(99, Math.max(50, threshold)) : 80]);
      }
      setAutoMatch(readBoolean("ai_auto_matching", true));
      setResumeAI(readBoolean("ai_resume_screening", false));
      setResumeGuidance(readBoolean("ai_resume_guidance", false));
      setCandidateRanking(readBoolean("ai_candidate_ranking", false));
      setPostSuggest(readBoolean("ai_post_assistant", false));
      setModeration(readBoolean("ai_auto_moderation", false));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to load AI settings"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadAISettings();
  }, [loadAISettings]);

  const saveAISettings = async () => {
    try {
      setSaving(true);
      const settings = [
        ["ai_matching_threshold", matchThreshold[0], "Minimum score for automatic match recommendations and notifications"],
        ["ai_auto_matching", autoMatch, "Score eligible candidates and notify them when a job is published"],
        ["ai_resume_screening", resumeAI, "Allow employers to screen readable application resumes"],
        ["ai_resume_guidance", resumeGuidance, "Enable Pro AI resume guidance and optimization"],
        ["ai_candidate_ranking", candidateRanking, "Enable Pro AI candidate ranking and discovery"],
        ["ai_post_assistant", postSuggest, "Enable AI writing suggestions for posts"],
        ["ai_auto_moderation", moderation, "Review post text for spam and abusive content before publishing"],
      ] as const;
      for (const [key, value, description] of settings) {
        await adminApi.saveSystemSetting(key, {
          value,
          description,
          category: "ai",
          isPublic: false,
        });
      }
      toast.success(t("AI matching engine settings synchronized with MongoDB!"));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to save AI settings"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("AI Matching Engine & LLM Control")}</h1>
          <p className="text-xs text-muted-foreground mt-0.5">
            Changes are read from the database on each feature request. LLM features require an enabled, configured AI provider.
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5 text-xs text-primary border-primary/20">
          <Sparkles className="h-3.5 w-3.5" /> Stored Platform Settings
        </Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <KPI icon={<Bot className="h-5 w-5" />} label={t('Match threshold')} value={`${matchThreshold[0]}%`} trend={t('Database setting')} color={palette[0]} />
        <KPI icon={<TrendingUp className="h-5 w-5" />} label={t('AI features enabled')} value={String([autoMatch, resumeAI, resumeGuidance, candidateRanking, postSuggest, moderation].filter(Boolean).length)} trend={t('of 6 controls')} color={palette[3]} />
        <KPI icon={<ShieldCheck className="h-5 w-5" />} label={t('Moderation')} value={moderation ? t("Enabled") : t("Disabled")} trend={t('Database setting')} color={palette[4]} />
      </div>

      <div className="card-elevated p-6 space-y-5">
        <h2 className="font-semibold text-sm">{t("AlphaMatch Engine Settings")}</h2>
        <div>
          <div className="flex items-center justify-between text-sm">
            <span>{t("Automatic match notification threshold")}</span>
            <span className="font-semibold text-primary font-mono">{matchThreshold[0]}%</span>
          </div>
          <Slider min={50} max={99} step={1} value={matchThreshold} onValueChange={setMatchThreshold} disabled={loading || saving} className="mt-3" />
        </div>
        <Toggle label={t('Auto-matching engine')} desc={t('Score eligible candidate profiles when a job is published and send match notifications above the threshold.')} v={autoMatch} on={setAutoMatch} disabled={loading || saving} />
        <Toggle label={t('Resume AI screening')} desc={t('Let employers screen readable application resumes against their job requirements.')} v={resumeAI} on={setResumeAI} disabled={loading || saving} />
        <Toggle label={t('Pro AI resume guidance')} desc={t('Allow Pro subscribers to receive AI resume optimization for a specific job.')} v={resumeGuidance} on={setResumeGuidance} disabled={loading || saving} />
        <Toggle label={t('Pro AI candidate ranking')} desc={t('Allow Pro employers to rank and discover candidates using the configured AI provider.')} v={candidateRanking} on={setCandidateRanking} disabled={loading || saving} />
        <Toggle label={t('Post writing assistant')} desc={t('Generate an editable post draft using the configured AI provider.')} v={postSuggest} on={setPostSuggest} disabled={loading || saving} />
        <Toggle label={t('Automated content moderation')} desc={t('Hold flagged post text for review; attachments are not analyzed.')} v={moderation} on={setModeration} disabled={loading || saving} />
        <div className="flex justify-end gap-2 pt-2 border-t border-border/50">
          <Button variant="outline" size="sm" onClick={loadAISettings} disabled={loading}>
            {loading ? t("Loading...") : t("Reload")}
          </Button>
          <Button size="sm" className="glow-gold" onClick={saveAISettings} disabled={saving}>
            {saving ? t("Saving...") : t("Save AI Parameters")}
          </Button>
        </div>
      </div>
    </div>
  );
};

// ======================================================================
// Helper UI Components
// ======================================================================
const AdsTab = () => (
  <div className="space-y-6">
    <AdvertisementManager isAdmin={true} />
    <PlatformAdvertisementManager />
  </div>
);
const ReportsModerationTab = ({
  onOpenReportedItem,
}: {
  onOpenReportedItem: (reportCase: AdminReportCaseDetails) => void;
}) => <AdminReportCasesManager onOpenReportedItem={onOpenReportedItem} />;

const Toggle = ({ label, desc, v, on, disabled = false }: { label: string; desc: string; v: boolean; on: (b: boolean) => void; disabled?: boolean }) => {
  const t = useT();
  return (
    <div className="flex items-center justify-between gap-3">
      <div>
        <p className="text-sm font-medium text-foreground">{t(String(label))}</p>
        <p className="text-xs text-muted-foreground">{desc}</p>
      </div>
      <Switch checked={v} onCheckedChange={on} disabled={disabled} />
    </div>
  );
};

const Info = ({ label, value, isMono }: { label: string; value: string; isMono?: boolean }) => {
  const t = useT();
  return (
    <div className="rounded-lg bg-muted/50 p-2.5">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{t(String(label))}</p>
      <p className={cn("font-medium text-foreground", isMono ? "font-mono text-[11px]" : "text-xs")}>{value}</p>
    </div>
  );
};

const KPI = ({ icon, label, value, trend, color }: { icon: React.ReactNode; label: string; value: string; trend: string; color?: string }) => {
  const t = useT();
  return (
    <div className="card-elevated p-4">
      <div className="flex items-center justify-between">
        <div className="grid h-9 w-9 place-items-center rounded-xl text-primary-foreground shadow-sm" style={{ background: color || "hsl(var(--primary))" }}>
          {icon}
        </div>
        {trend && <Badge variant="secondary" className="bg-success/15 text-success text-[10px]"><TrendingUp className="mr-1 h-2.5 w-2.5" />{trend}</Badge>}
      </div>
      <p className="mt-2 text-xl font-bold tracking-tight">{value}</p>
      <p className="text-[11px] text-muted-foreground truncate">{t(String(label))}</p>
    </div>
  );
};

const ChartCard = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div className="card-elevated p-4">
    <div className="mb-2 flex items-center gap-2">
      <BarChart3 className="h-4 w-4 text-primary" />
      <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{title}</h2>
    </div>
    <div className="h-52">{children}</div>
  </div>
);

export default Admin;
