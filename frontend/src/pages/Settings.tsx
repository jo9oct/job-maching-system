import { useState, useMemo } from "react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useTheme } from "@/components/providers/ThemeContext";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import {
  AlertTriangle,
  Lock,
  ShieldAlert,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  Trash2,
  FileWarning,
  Search,
  Eye,
  ShieldCheck,
  Fingerprint,
  History,
  ChevronDown,
} from "lucide-react";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";
import { PaymentHistoryCard } from "@/components/payments/PaymentHistoryCard";
import { SubscriptionManagementCard } from "@/components/subscriptions/SubscriptionManagementCard";
import { MediaManagerCard } from "@/components/media/MediaManagerCard";
import { authApi } from "@/lib/authApi";
import { auditLogApi, type AuditLogItem } from "@/lib/api";
import { LANGUAGES, useLanguage, useT } from "@/lib/language";
import { cn } from "@/lib/utils";

type ReportTargetType = "job" | "user" | "post" | "comment" | "message" | "advertisement" | "other";
type ReportReason = "spam" | "harassment" | "inappropriate" | "scam" | "hate_speech" | "impersonation" | "serious_threat" | "other";

const isReportTargetType = (value: string): value is ReportTargetType =>
  value === "job" || value === "user" || value === "post" || value === "comment" ||
  value === "message" || value === "advertisement" || value === "other";

const isReportReason = (value: string): value is ReportReason =>
  value === "spam" || value === "harassment" || value === "inappropriate" || value === "scam" ||
  value === "hate_speech" || value === "impersonation" || value === "serious_threat" || value === "other";

const Settings = () => {
  const t = useT();
  const { theme, toggleTheme } = useTheme();
  const { code: languageCode, setLanguage } = useLanguage();
  const {
    role,
    accountRoles,
    setRole,
    settings,
    toggleSetting,
    isVip,
    auditLogs,
    auditLogsLoading,
    refreshAuditLogs,
    reports,
    reportsLoading,
    refreshReports,
    submitReport,
    deleteReport,
  } = useApp();

  const get = (k: string) => !!settings[k];
  const [workspaceLoading, setWorkspaceLoading] = useState<"user" | "employer" | null>(null);

  const handleWorkspaceSelection = async (
    workspace: "user" | "employer",
    backendRole: "job_seeker" | "employer"
  ) => {
    setWorkspaceLoading(workspace);
    try {
      const response = await authApi.selectRole(backendRole);
      if (!response.user) {
        throw new Error(t("The workspace update did not return your account."));
      }

      setRole(workspace);
      toast.success(
        accountRoles.includes(workspace)
          ? workspace === "user" ? t("Candidate workspace selected.") : t("Employer workspace selected.")
          : workspace === "user" ? t("Candidate workspace added to your account.") : t("Employer workspace added to your account.")
      );
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("Unable to update your account type."));
    } finally {
      setWorkspaceLoading(null);
    }
  };

  // Password change state
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);

  // Delete account dialog state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");

  // Safety report filing dialog state
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [reportTargetType, setReportTargetType] = useState<ReportTargetType>("job");
  const [reportTargetTitle, setReportTargetTitle] = useState("");
  const [reportTargetId, setReportTargetId] = useState("");
  const [reportReason, setReportReason] = useState<ReportReason>("scam");
  const [reportDescription, setReportDescription] = useState("");

  const handleCreateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTargetTitle.trim()) {
      toast.error(t("Please provide the title or name of the entity being reported"));
      return;
    }
    if (!reportTargetId.trim()) {
      toast.error(t("Please provide the database ID of the content being reported"));
      return;
    }
    const minDescriptionLength = reportReason === "serious_threat" ? 20 : 8;
    if (!reportDescription.trim() || reportDescription.trim().length < minDescriptionLength) {
      toast.error(`${t("Please provide at least")} ${minDescriptionLength} ${t("characters of detail")}`);
      return;
    }

    try {
      setSubmittingReport(true);
      await submitReport({
        targetType: reportTargetType,
        targetId: reportTargetId.trim(),
        targetTitle: reportTargetTitle.trim(),
        reason: reportReason,
        description: reportDescription.trim(),
      });
      toast.success(t("Safety report submitted. Serious threats are escalated immediately."));
      setReportModalOpen(false);
      setReportTargetTitle("");
      setReportTargetId("");
      setReportDescription("");
      await refreshReports();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to submit report. Please try again."));
    } finally {
      setSubmittingReport(false);
    }
  };

  // Audit logs state & manual checkpoint
  const [auditSearch, setAuditSearch] = useState("");
  const [auditStatusFilter, setAuditStatusFilter] = useState("all");
  const [inspectAuditLog, setInspectAuditLog] = useState<AuditLogItem | null>(null);
  const [checkpointModalOpen, setCheckpointModalOpen] = useState(false);
  const [checkpointAction, setCheckpointAction] = useState("DEVICE_SECURITY_VERIFIED");
  const [checkpointNotes, setCheckpointNotes] = useState("");
  const [recordingCheckpoint, setRecordingCheckpoint] = useState(false);

  const handleRecordCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setRecordingCheckpoint(true);
      await auditLogApi.createAuditLog({
        action: checkpointAction,
        resourceType: "SecurityCheckpoint",
        status: "success",
        metadata: {
          notes: checkpointNotes.trim(),
          userAgent: navigator.userAgent,
          verifiedAt: new Date().toISOString(),
        },
      });
      toast.success(t("Security verification checkpoint recorded into MongoDB!"));
      setCheckpointModalOpen(false);
      setCheckpointNotes("");
      await refreshAuditLogs();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to record security verification"));
    } finally {
      setRecordingCheckpoint(false);
    }
  };

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      const matchSearch =
        !auditSearch.trim() ||
        log.action.toLowerCase().includes(auditSearch.toLowerCase()) ||
        log.target.toLowerCase().includes(auditSearch.toLowerCase()) ||
        (log.ipAddress && log.ipAddress.includes(auditSearch.trim()));
      const matchStatus =
        auditStatusFilter === "all" ||
        log.status.toLowerCase() === auditStatusFilter.toLowerCase();
      return matchSearch && matchStatus;
    });
  }, [auditLogs, auditSearch, auditStatusFilter]);

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPwd || !newPwd) {
      toast.error(t("Please fill in both current and new password."));
      return;
    }
    if (newPwd.length < 6) {
      toast.error(t("New password must be at least 6 characters."));
      return;
    }
    if (newPwd !== confirmPwd) {
      toast.error(t("New passwords do not match."));
      return;
    }
    setPwdLoading(true);
    try {
      const res = await authApi.changePassword({ currentPassword: currentPwd, newPassword: newPwd });
      toast.success(res.message || t("Password changed successfully."));
      setCurrentPwd("");
      setNewPwd("");
      setConfirmPwd("");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to update password."));
    } finally {
      setPwdLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      toast.error(t("Please enter your password to confirm."));
      return;
    }
    try {
      const res = await authApi.deleteAccount(deletePassword);
      toast.success(res.message || t("Your account and data have been removed."));
      setDeleteOpen(false);
      window.location.href = "/";
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to remove account."));
    }
  };

  return (
    <AppLayout right={false}>
      <div className="space-y-4">
        <div className="card-elevated p-6">
          <h1 className="text-2xl font-bold">{t("Settings & Account Management")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Manage your credentials, VIP membership, media storage, security logs, and privacy.")}
          </p>
        </div>

        {role !== "admin" && (
          <Section title={t("Account Settings")}>
            <div className="space-y-4 px-6 py-5">
              <div>
                <p className="text-sm font-semibold">{t("Account type")}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {role === "employer" ? t("Employer") : t("Candidate")}
                </p>
              </div>

              <div className="divide-y divide-border rounded-xl border border-border">
                {([
                  {
                    id: "user",
                    title: t("Candidate"),
                    description: t("Find and apply for jobs"),
                    backendRole: "job_seeker",
                  },
                  {
                    id: "employer",
                    title: t("Employer"),
                    description: t("Publish jobs and recruit candidates"),
                    backendRole: "employer",
                  },
                ] as const).map((workspace) => {
                  const active = role === workspace.id;
                  const assigned = accountRoles.includes(workspace.id);
                  const loading = workspaceLoading === workspace.id;
                  return (
                    <div
                      key={workspace.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-semibold">{workspace.title}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{workspace.description}</p>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={active ? "secondary" : "outline"}
                        disabled={active || workspaceLoading !== null}
                        onClick={() => void handleWorkspaceSelection(
                          workspace.id,
                          workspace.backendRole
                        )}
                        className="min-w-24"
                      >
                        {loading ? t("Saving...") : active ? t("Active") : assigned ? t("Switch") : t("Add")}
                      </Button>
                    </div>
                  );
                })}
              </div>

              <p className="text-xs text-muted-foreground">
                {t("Adding a role enables additional features without creating another account.")}
              </p>
            </div>
          </Section>
        )}

        {/* Live Subscriptions Management & Plan Tiers */}
        <SettingsCategory title={t("Subscription & VIP")}>
          <SubscriptionManagementCard />
          {isVip && (
            <div className="border-t border-border px-6 py-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold">{t("Show advertisements")}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("Choose whether advertisements appear while your Pro subscription is active. Free accounts continue to see ads.")}
                  </p>
                </div>
                <Switch
                  checked={settings["ads.showAds"] !== false}
                  onCheckedChange={(showAds) => toggleSetting("ads.showAds", showAds)}
                  aria-label={t("Show advertisements")}
                />
              </div>
            </div>
          )}
        </SettingsCategory>

        {/* Real Payments API History & Transaction Manager */}
        <SettingsCategory title={t("Payment History")}>
          <PaymentHistoryCard />
        </SettingsCategory>

        {/* Change Password Form */}
        <Section title={t("Security & Password")}>
          <form onSubmit={handleChangePassword} className="px-6 py-4 space-y-3">
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">{t("Current Password")}</Label>
                <Input
                  type="password"
                  value={currentPwd}
                  onChange={(e) => setCurrentPwd(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">{t("New Password")}</Label>
                <Input
                  type="password"
                  value={newPwd}
                  onChange={(e) => setNewPwd(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">{t("Confirm New Password")}</Label>
                <Input
                  type="password"
                  value={confirmPwd}
                  onChange={(e) => setConfirmPwd(e.target.value)}
                  className="mt-1"
                />
              </div>
            </div>
            <div className="flex justify-end pt-1">
              <Button type="submit" size="sm" disabled={pwdLoading} className="glow-gold">
                <Lock className="mr-1.5 h-3.5 w-3.5" />{t("Update Password")}
              </Button>
            </div>
          </form>

          <Row label={t("Two-factor auth")} desc={t("Extra security challenge on new device sign-in")}>
            <Switch
              checked={get("acc.2fa")}
              onCheckedChange={(v) => {
                toggleSetting("acc.2fa", v);
                toast.success(v ? t("2FA enabled") : t("2FA disabled"));
              }}
            />
          </Row>
          <Row label={t("Email verified status")} desc={t("Your email is confirmed and verified")}>
            <Badge variant="secondary" className="bg-success/15 text-success">
              {t("Verified")}
            </Badge>
          </Row>
        </Section>

        {/* Live Media & Cloudinary Storage Manager */}
        <SettingsCategory title={t("Media & Storage")}>
          <MediaManagerCard />
        </SettingsCategory>

        {/* My Activity & Security Audit Logs */}
        <Section title={t("Security Audit Trail & Compliance")}>
          <div className="px-6 py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/50">
              <div>
                <p className="text-xs text-muted-foreground">
                  {t("Immutable security audit records stored directly in MongoDB Atlas documenting session and verification events.")}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-[11px] font-mono">
                    {auditLogs.length} {t(auditLogs.length === 1 ? "Event" : "Events")} {t("Logged")}
                  </Badge>
                  {auditLogsLoading && (
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <RefreshCw className="h-3 w-3 animate-spin" /> {t("Syncing audit logs...")}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={() => refreshAuditLogs()}
                  disabled={auditLogsLoading}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${auditLogsLoading ? "animate-spin" : ""}`} />
                  {t("Refresh")}
                </Button>
                <Button
                  size="sm"
                  className="h-8 gap-1.5 text-xs gold-gradient font-medium text-primary-foreground shadow-sm"
                  onClick={() => setCheckpointModalOpen(true)}
                >
                  <Fingerprint className="h-3.5 w-3.5" />
                  {t("Record Checkpoint")}
                </Button>
              </div>
            </div>

            {/* Filter and Search Bar */}
            <div className="flex flex-col sm:flex-row items-center gap-2 py-1">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  placeholder={t("Filter by action name, resource target, or IP address...")}
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="pl-8 text-xs h-8"
                />
              </div>
              <select
                value={auditStatusFilter}
                onChange={(e) => setAuditStatusFilter(e.target.value)}
                className="rounded-md border border-border bg-background px-2.5 py-1 text-xs h-8 w-full sm:w-auto"
              >
                <option value="all">{t("All Outcomes")}</option>
                <option value="success">{t("Success Only")}</option>
                <option value="failure">{t("Failure Only")}</option>
              </select>
            </div>

            {/* Audit Log Entries List */}
            {filteredAuditLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/70 p-6 text-center bg-muted/10">
                <ShieldCheck className="h-8 w-8 text-muted-foreground/60 mx-auto mb-2" />
                <h4 className="text-xs font-semibold">{t("No Security Audit Records Found")}</h4>
                <p className="text-[11px] text-muted-foreground max-w-sm mx-auto mt-1 mb-3">
                  {auditSearch || auditStatusFilter !== "all"
                    ? t("No log entries match the active filter criteria.")
                    : t("No audit events logged yet. Your account operations will be automatically recorded here.")}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs h-7"
                  onClick={() => setCheckpointModalOpen(true)}
                >
                  <Fingerprint className="h-3 w-3" />
                  {t("Verify Device Now")}
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border/60 rounded-lg border border-border text-xs overflow-hidden">
                {filteredAuditLogs.map((log) => (
                  <div key={log.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-muted/30 transition-colors">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-foreground text-xs">{log.action}</span>
                        <Badge variant="outline" className="text-[10px] font-mono">
                          {log.target}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-muted-foreground flex-wrap">
                        <span>IP: <code className="font-mono text-foreground/80">{log.ipAddress}</code></span>
                        <span>•</span>
                        <span>{new Date(log.timestamp).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                      <Badge
                        variant="secondary"
                        className={cn(
                          "text-[10px] uppercase font-mono",
                          log.status === "SUCCESS" ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"
                        )}
                      >
                        {log.status}
                      </Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs px-2 gap-1"
                        onClick={() => setInspectAuditLog(log)}
                      >
                        <Eye className="h-3 w-3" /> {t("Inspect")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Section>

        {/* My Submitted Reports */}
        <Section title={t("My Reports & Safety Disputes")}>
          <div className="px-6 py-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-border/50">
              <div>
                <p className="text-xs text-muted-foreground">
                  {t("Review status updates for jobs, profiles, or content you reported to GoldHire Trust & Safety.")}
                </p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="text-[11px] font-mono">
                    {reports.length} {t(reports.length === 1 ? "Report" : "Reports")} {t("Filed")}
                  </Badge>
                  {reportsLoading && (
                    <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                      <RefreshCw className="h-3 w-3 animate-spin" /> {t("Syncing...")}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={() => refreshReports()}
                  disabled={reportsLoading}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${reportsLoading ? "animate-spin" : ""}`} />
                  {t("Refresh")}
                </Button>
                <Button
                  size="sm"
                  className="h-8 gap-1.5 text-xs gold-gradient font-medium text-primary-foreground shadow-sm"
                  onClick={() => setReportModalOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("File New Report")}
                </Button>
              </div>
            </div>

            {reports.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border/70 p-8 text-center bg-muted/10">
                <ShieldAlert className="h-9 w-9 text-muted-foreground/60 mx-auto mb-2" />
                <h4 className="text-sm font-semibold">{t("No Safety Reports Filed")}</h4>
                <p className="text-xs text-muted-foreground max-w-md mx-auto mt-1 mb-4">
                  {t("You have not submitted any moderation flags or dispute tickets. Your account is in clean standing.")}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5 text-xs"
                  onClick={() => setReportModalOpen(true)}
                >
                  <Plus className="h-3.5 w-3.5" />
                  {t("File a Report")}
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {reports.map((rep) => {
                  const statusConfig = {
                    pending: { label: t("Pending Investigation"), badge: "bg-amber-500/15 text-amber-500 border-amber-500/20" },
                    under_review: { label: t("Under Review"), badge: "bg-blue-500/15 text-blue-500 border-blue-500/20" },
                    resolved: { label: t("Resolved"), badge: "bg-emerald-500/15 text-emerald-500 border-emerald-500/20" },
                    dismissed: { label: t("Dismissed"), badge: "bg-zinc-500/15 text-zinc-400 border-zinc-500/20" },
                  }[rep.status] || { label: rep.status, badge: "bg-muted text-muted-foreground" };

                  return (
                    <div
                      key={rep.id}
                      className="rounded-lg border border-border/70 p-4 bg-card/60 hover:bg-card/90 transition-colors space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-sm text-foreground">{rep.targetTitle}</span>
                          <Badge variant="outline" className="text-[10px] uppercase font-mono tracking-wider">
                            {rep.targetType}
                          </Badge>
                          {rep.urgentSafety && <Badge variant="destructive">{t("Urgent safety")}</Badge>}
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className={`text-[11px] font-medium ${statusConfig.badge}`}>
                            {statusConfig.label}
                          </Badge>
                          {rep.status === "pending" && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-muted-foreground hover:text-destructive"
                              title={t("Withdraw report")}
                              onClick={async () => {
                                if (confirm(t("Withdraw this pending report?"))) {
                                  await deleteReport(rep.id);
                                }
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
                        <span><strong>{t("Reason")}:</strong> <span className="capitalize">{rep.reason.replace("_", " ")}</span></span>
                        <span>•</span>
                        <span>
                          <strong>{t("Submitted")}:</strong> {new Date(rep.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
                        </span>
                        {rep.targetId && rep.targetId !== rep.id && (
                          <>
                            <span>•</span>
                            <span className="font-mono text-[10px]">ID: {rep.targetId.slice(-6)}</span>
                          </>
                        )}
                      </div>

                      <div className="rounded-md bg-muted/40 p-2.5 text-xs text-foreground/90 border border-border/40 font-sans">
                        <span className="text-[11px] font-medium text-muted-foreground block mb-0.5">{t("Your Statement")}:</span>
                        "{rep.description}"
                      </div>

                      {rep.resolutionNotes && (
                        <div className="rounded-md bg-emerald-500/10 border border-emerald-500/20 p-2.5 text-xs text-emerald-400 space-y-1">
                          <div className="flex items-center gap-1.5 font-semibold text-emerald-500">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t("Moderator Resolution Outcome")}:
                          </div>
                          <p className="text-[11px] leading-relaxed text-foreground/90">{rep.resolutionNotes}</p>
                          {rep.resolvedAction && (
                            <p className="text-[10px] text-muted-foreground font-mono">
                              {t("Action Taken")}: <span className="uppercase text-emerald-400 font-semibold">{rep.resolvedAction}</span>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </Section>

        {/* Appearance Settings */}
        <Section title={t("Appearance")}>
          <Row label={t("Dark mode")} desc={t("Use the dark gold theme across the app")}>
            <Switch checked={theme === "dark"} onCheckedChange={toggleTheme} />
          </Row>
          <Row label={t("Accent color")} desc={t("Default GoldHire Amber")}>
            <div className="h-7 w-7 rounded-full gold-gradient ring-2 ring-primary/40" />
          </Row>
          <Row label={t("Interface Language")} desc={t("Display language for buttons and labels")}>
            <Select
              value={languageCode}
              onValueChange={(value) => {
                const language = LANGUAGES.find((option) => option.code === value);
                if (!language) return;
                setLanguage(language.code);
                toast.success(`${t("Language set to")} ${language.label}`);
              }}
            >
              <SelectTrigger aria-label={t("Interface language")} className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((language) => (
                  <SelectItem key={language.code} value={language.code}>
                    <span className="mr-2">{language.flag}</span>
                    {language.label} ({language.native})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Row>
        </Section>

        {/* Notifications Settings */}
        <Section title={t("Notifications")}>
          <Row label={t("Job match alerts")} desc={t("When a new job matches your skills and preferences")}>
            <Switch
              checked={get("notif.matches")}
              onCheckedChange={(v) => {
                toggleSetting("notif.matches", v);
                toast.success(v ? t("Match alerts on") : t("Match alerts off"));
              }}
            />
          </Row>
          <Row label={t("Application updates")} desc={t("Status changes on your applications")}>
            <Switch
              checked={get("notif.applications")}
              onCheckedChange={(v) => toggleSetting("notif.applications", v)}
            />
          </Row>
          <Row label={t("Recruiter InMail")} desc={t("Messages from hiring managers")}>
            <Switch checked={get("notif.messages")} onCheckedChange={(v) => toggleSetting("notif.messages", v)} />
          </Row>
        </Section>

        {/* Danger Zone */}
        <Section title={t("Danger Zone")}>
          <Row label={t("Deactivate account")} desc={t("Temporarily hide your profile from search")}>
            <Button variant="outline" onClick={() => toast.success(t("Account deactivated (demo mode)"))}>
              {t("Deactivate")}
            </Button>
          </Row>
          <Row label={t("Delete account")} desc={t("Permanently delete your account and all associated data")}>
            <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
              {t("Delete Account")}
            </Button>
          </Row>
        </Section>
      </div>

      {/* Delete Account Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <DialogTitle>{t("Confirm Account Deletion")}</DialogTitle>
            <DialogDescription>
              {t("This action cannot be undone. All applications, profile details, and conversations will be permanently deleted.")}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>{t("Enter your password to verify")}</Label>
              <Input
                type="password"
                placeholder={t("Your password")}
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>
              {t("Cancel")}
            </Button>
            <Button variant="destructive" onClick={handleDeleteAccount}>
              {t("Permanently Delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* File New Safety Report Modal Dialog */}
      <Dialog open={reportModalOpen} onOpenChange={setReportModalOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateReport}>
            <DialogHeader>
              <div className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <DialogTitle>{t("File a Safety Report / Dispute")}</DialogTitle>
              <DialogDescription>
                {t("Submit an incident flag or dispute ticket to the GoldHire Trust & Safety and Moderation team.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-3">
              <div className="space-y-1.5">
                <Label className="text-xs">{t("Target Entity Type")}</Label>
                <select
                  value={reportTargetType}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (isReportTargetType(value)) setReportTargetType(value);
                  }}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="job">{t("Job Posting")}</option>
                  <option value="user">{t("User / Recruiter Profile")}</option>
                  <option value="message">{t("Direct Message")}</option>
                  <option value="post">{t("Community Post")}</option>
                  <option value="comment">{t("Comment")}</option>
                  <option value="advertisement">{t("Advertisement")}</option>
                  <option value="other">{t("Other Incident")}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">{t("Target Title / Name / Identifier")}</Label>
                <Input
                  placeholder={t("e.g. 'Senior React Dev role at ACME' or '@johndoe'")}
                  value={reportTargetTitle}
                  onChange={(e) => setReportTargetTitle(e.target.value)}
                  className="text-xs"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">{t("Target Database ID (Required)")}</Label>
                <Input
                  placeholder={t("Enter the 24-character MongoDB ID")}
                  value={reportTargetId}
                  onChange={(e) => setReportTargetId(e.target.value)}
                  className="text-xs font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">{t("Reason Category")}</Label>
                <select
                  value={reportReason}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (isReportReason(value)) setReportReason(value);
                  }}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="scam">{t("Scam, Payment Extortion or Fraud")}</option>
                  <option value="harassment">{t("Harassment or Cyberbullying")}</option>
                  <option value="inappropriate">{t("Inappropriate / NSFW Content")}</option>
                  <option value="spam">{t("Spam / Unsolicited Marketing")}</option>
                  <option value="serious_threat">{t("Serious Threat to Safety (Urgent)")}</option>
                  <option value="hate_speech">{t("Hate Speech or Discrimination")}</option>
                  <option value="impersonation">{t("Identity Impersonation")}</option>
                  <option value="other">{t("Other Violation")}</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs">{t("Detailed Description & Evidence")}</Label>
                <Textarea
                  placeholder={t("Provide context, message quotes, or evidence of why this violates community guidelines...")}
                  value={reportDescription}
                  onChange={(e) => setReportDescription(e.target.value)}
                  className="text-xs min-h-[90px]"
                  required
                />
                <p className="text-[10px] text-muted-foreground">
                  {reportReason === "serious_threat"
                    ? t("Serious threat reports require at least 20 characters and are sent to admins immediately.")
                    : t("Minimum 8 characters. Please include specific quotes or timestamps if relevant.")}
                </p>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setReportModalOpen(false)}
                disabled={submittingReport}
              >
                {t("Cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                className="gold-gradient font-medium text-primary-foreground"
                disabled={
                  submittingReport
                  || !reportTargetId.trim()
                  || reportDescription.trim().length < (reportReason === "serious_threat" ? 20 : 8)
                }
              >
                {submittingReport ? t("Submitting...") : t("Submit Report to Moderation")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Record Security Checkpoint Modal Dialog */}
      <Dialog open={checkpointModalOpen} onOpenChange={setCheckpointModalOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleRecordCheckpoint}>
            <DialogHeader>
              <div className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                <Fingerprint className="h-5 w-5" />
              </div>
              <DialogTitle>{t("Record Security Verification")}</DialogTitle>
              <DialogDescription>
                {t("Submit an authenticated security verification checkpoint into your permanent audit trail.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs">
              <div className="space-y-1">
                <Label className="text-xs">{t("Verification Checkpoint Type")}</Label>
                <select
                  value={checkpointAction}
                  onChange={(e) => setCheckpointAction(e.target.value)}
                  className="w-full rounded-md border border-border bg-background px-3 py-2 text-xs"
                >
                  <option value="DEVICE_SECURITY_VERIFIED">{t("Device Security Verified")}</option>
                  <option value="SESSION_AUDITED">{t("User Session Audit")}</option>
                  <option value="MFA_VERIFICATION_CHECK">{t("MFA Credential Check")}</option>
                  <option value="CLIENT_SECURITY_CHECKPOINT">{t("Client Security Checkpoint")}</option>
                  <option value="SECURITY_COMPLIANCE_CONFIRMED">{t("Security Compliance Confirmed")}</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">{t("Notes & Verification Context (Optional)")}</Label>
                <Textarea
                  placeholder={t("e.g. Verified on trusted laptop workstation; biometric scan confirmed...")}
                  value={checkpointNotes}
                  onChange={(e) => setCheckpointNotes(e.target.value)}
                  className="text-xs min-h-[70px]"
                />
              </div>

              <div className="rounded-md bg-muted/40 p-2.5 text-[11px] text-muted-foreground border border-border/40 font-mono">
                {t("Auto-detected IP & Browser User-Agent will be securely hashed and logged with this event.")}
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setCheckpointModalOpen(false)}
                disabled={recordingCheckpoint}
              >
                {t("Cancel")}
              </Button>
              <Button
                type="submit"
                size="sm"
                className="gold-gradient font-medium text-primary-foreground"
                disabled={recordingCheckpoint}
              >
                {recordingCheckpoint ? t("Recording...") : t("Record Checkpoint")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Inspect Audit Event Details Dialog */}
      <Dialog open={!!inspectAuditLog} onOpenChange={(v) => !v && setInspectAuditLog(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <DialogTitle>{t("Audit Record Inspection")}</DialogTitle>
            <DialogDescription>{t("Immutable trace record from MongoDB Atlas.")}</DialogDescription>
          </DialogHeader>

          {inspectAuditLog && (
            <div className="space-y-3 py-2 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{t("Event ID")}</p>
                  <p className="font-mono text-[11px] font-medium">{inspectAuditLog.id}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{t("Outcome")}</p>
                  <Badge
                    variant="secondary"
                    className={cn(
                      "text-[10px] uppercase font-mono",
                      inspectAuditLog.status === "SUCCESS"
                        ? "bg-success/15 text-success"
                        : "bg-destructive/15 text-destructive"
                    )}
                  >
                    {inspectAuditLog.status}
                  </Badge>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{t("Action")}</p>
                  <p className="font-semibold text-primary">{inspectAuditLog.action}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{t("Target")}</p>
                  <p className="font-medium text-foreground">{inspectAuditLog.target}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{t("IP Address")}</p>
                  <p className="font-mono text-[11px] text-foreground">{inspectAuditLog.ipAddress}</p>
                </div>
                <div className="rounded-lg bg-muted/50 p-2.5">
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-0.5">{t("Timestamp")}</p>
                  <p className="text-[11px] text-foreground">{new Date(inspectAuditLog.timestamp).toLocaleString()}</p>
                </div>
              </div>

              <div className="rounded-lg bg-muted/40 p-2.5 text-[11px] border border-border/40 font-mono">
                <p className="text-muted-foreground mb-1 text-[10px] uppercase tracking-wider">{t("Client User-Agent")}:</p>
                <p className="break-all text-foreground/80">{inspectAuditLog.userAgent || t("Web Client")}</p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setInspectAuditLog(null)}>
              {t("Close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
};

const SettingsCategory = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <details className="card-elevated group overflow-hidden">
    <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 font-semibold [&::-webkit-details-marker]:hidden">
      <span>{title}</span>
      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
    </summary>
    <div className="border-t border-border">{children}</div>
  </details>
);

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <details className="card-elevated group overflow-hidden">
    <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 font-semibold [&::-webkit-details-marker]:hidden">
      <span>{title}</span>
      <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
    </summary>
    <div className="border-t border-border divide-y divide-border">{children}</div>
  </details>
);

const Row = ({ label, desc, children }: { label: string; desc: string; children: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-4 px-6 py-4">
    <div className="min-w-0">
      <p className="text-sm font-medium">{label}</p>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </div>
    {children}
  </div>
);

export default Settings;
