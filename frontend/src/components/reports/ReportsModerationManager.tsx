import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  Clock,
  XCircle,
  Plus,
  RefreshCw,
  Search,
  Filter,
  User,
  Briefcase,
  FileText,
  MessageSquare,
  Megaphone,
  Trash2,
  Eye,
  Check,
  ShieldCheck,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { useApp } from "@/store/AppStore";
import { type ReportItem } from "@/lib/mockApi";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { getErrorMessage } from "@/lib/errorMessage";

const isReportTargetType = (value: string): value is ReportItem["targetType"] =>
  ["user", "job", "application", "post", "comment", "message", "advertisement", "other"].includes(value);

const isResolutionAction = (value: string): value is "warn" | "delete_content" | "ban_user" | "dismiss" =>
  value === "warn" || value === "delete_content" || value === "ban_user" || value === "dismiss";

interface ReportsModerationManagerProps {
  isAdmin?: boolean;
}

export const ReportsModerationManager = ({ isAdmin = false }: ReportsModerationManagerProps) => {
  const t = useT();
  const {
    reports,
    reportsLoading,
    refreshReports,
    submitReport,
    resolveReport,
    startReportReview,
    dismissReport,
    deleteReport,
    role,
    candidate,
    professional,
  } = useApp();

  // Dialog states
  const [createOpen, setCreateOpen] = useState(false);
  const [resolveDialogOpen, setResolveDialogOpen] = useState(false);
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");

  // Create Report Form State
  const [form, setForm] = useState({
    targetType: "job" as ReportItem["targetType"],
    targetId: "",
    targetTitle: "",
    reason: "Fraudulent company or fee request",
    description: "",
  });

  // Moderation Resolution Form State
  const [resolutionAction, setResolutionAction] = useState<
    "warn" | "delete_content" | "ban_user" | "dismiss"
  >("warn");
  const [resolutionNotes, setResolutionNotes] = useState("");

  // KPI Metrics Calculation
  const stats = useMemo(() => {
    let pendingCount = 0;
    let reviewCount = 0;
    let resolvedCount = 0;
    let dismissedCount = 0;

    reports.forEach((r) => {
      if (r.status === "pending") pendingCount++;
      else if (r.status === "under_review") reviewCount++;
      else if (r.status === "resolved") resolvedCount++;
      else if (r.status === "dismissed") dismissedCount++;
    });

    return {
      total: reports.length,
      pendingCount,
      reviewCount,
      resolvedCount,
      dismissedCount,
    };
  }, [reports]);

  // Filtered reports
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      const matchesStatus = statusFilter === "all" || r.status === statusFilter;
      const matchesType = typeFilter === "all" || r.targetType === typeFilter;
      const matchesSearch =
        !searchQuery.trim() ||
        r.targetTitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.reason.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (r.reporterName && r.reporterName.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (r.reporterEmail && r.reporterEmail.toLowerCase().includes(searchQuery.toLowerCase()));

      return matchesStatus && matchesType && matchesSearch;
    });
  }, [reports, statusFilter, typeFilter, searchQuery]);

  // Handle Create Report
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.targetId.trim()) {
      toast.error(t("Enter the database ID of the content or user being reported."));
      return;
    }
    setIsSubmitting(true);
    try {
      await submitReport({
        targetType: form.targetType,
        targetId: form.targetId.trim(),
        targetTitle: form.targetTitle.trim() || `${form.targetType.toUpperCase()} incident`,
        reason: form.reason,
        description: form.description.trim(),
        reporterName: candidate.name || "Reporter",
        reporterEmail: professional.email || "reporter@platform.app",
      });

      toast.success(t("Incident report filed successfully! Moderation will review."));
      setCreateOpen(false);
      setForm({
        targetType: "job",
        targetId: "",
        targetTitle: "",
        reason: "Fraudulent company or fee request",
        description: "",
      });
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to submit report.")));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Moderation Resolution
  const handleResolveSubmit = async () => {
    if (!selectedReport) return;
    setActionLoadingId(selectedReport.id);
    try {
      await resolveReport(selectedReport.id, resolutionAction, resolutionNotes);
      toast.success(`${t("Report resolved with disciplinary outcome:")} ${resolutionAction}`);
      setResolveDialogOpen(false);
      setSelectedReport(null);
      setResolutionNotes("");
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to resolve report.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  // Start Investigation / Review
  const handleStartReview = async (id: string) => {
    setActionLoadingId(id);
    try {
      await startReportReview(id);
      toast.info(t("Report moved to active investigation."));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to start review.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  // Dismiss
  const handleDismiss = async (id: string) => {
    setActionLoadingId(id);
    try {
      await dismissReport(id, "Dismissed as false or duplicate report");
      toast.info(t("Report dismissed."));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to dismiss report.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  // Delete
  const handleDelete = async (id: string) => {
    if (!window.confirm(t("Are you sure you want to permanently delete this report record?"))) return;
    setActionLoadingId(id);
    try {
      await deleteReport(id);
      toast.success(t("Report record removed."));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to remove report.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  const getStatusBadge = (status: ReportItem["status"]) => {
    switch (status) {
      case "resolved":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30 text-[10px] font-mono">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            Resolved
          </Badge>
        );
      case "under_review":
        return (
          <Badge className="bg-blue-500/15 text-blue-500 border-blue-500/30 text-[10px] font-mono">
            <Eye className="h-3 w-3 mr-1" />
            Investigating
          </Badge>
        );
      case "dismissed":
        return (
          <Badge variant="secondary" className="text-[10px] font-mono text-muted-foreground">
            <XCircle className="h-3 w-3 mr-1" />
            Dismissed
          </Badge>
        );
      default:
        return (
          <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-[10px] font-mono">
            <Clock className="h-3 w-3 mr-1" />
            Pending Action
          </Badge>
        );
    }
  };

  const getTargetIcon = (targetType: string) => {
    switch (targetType) {
      case "job":
        return <Briefcase className="h-4 w-4 text-primary" />;
      case "user":
        return <User className="h-4 w-4 text-indigo-400" />;
      case "post":
        return <FileText className="h-4 w-4 text-emerald-400" />;
      case "message":
        return <MessageSquare className="h-4 w-4 text-cyan-400" />;
      case "advertisement":
        return <Megaphone className="h-4 w-4 text-amber-400" />;
      default:
        return <AlertTriangle className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Top Header Card */}
      <div className="card-elevated p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-6 w-6 text-destructive" />
              <h1 className="text-2xl font-bold tracking-tight">{t("Content Reports & Moderation Queue")}</h1>
              <Badge variant="outline" className="text-[11px] bg-destructive/10 text-destructive border-destructive/20 font-mono">
                /api/v1/reports
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Real-time platform trust & safety center. Review flagged listings, scam attempts, phishing reports, and moderation tickets.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={reportsLoading}
              onClick={() => {
                refreshReports();
                toast.info(t("Refreshed reports from server."));
              }}
              className="h-9 text-xs"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${reportsLoading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
            <Button size="sm" onClick={() => setCreateOpen(true)} className="glow-gold h-9 text-xs">
              <Plus className="mr-1.5 h-4 w-4" />
              File Safety Report
            </Button>
          </div>
        </div>

        {/* Moderation Metrics KPI Row */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-5 gap-3">
          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Total Tickets")}</span>
              <ShieldAlert className="h-3.5 w-3.5 text-primary" />
            </div>
            <p className="text-xl font-bold mt-1">{stats.total}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Pending Action")}</span>
              <Clock className="h-3.5 w-3.5 text-amber-500" />
            </div>
            <p className="text-xl font-bold mt-1 text-amber-500">{stats.pendingCount}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Investigating")}</span>
              <Eye className="h-3.5 w-3.5 text-blue-400" />
            </div>
            <p className="text-xl font-bold mt-1 text-blue-400">{stats.reviewCount}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Resolved")}</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <p className="text-xl font-bold mt-1 text-emerald-500">{stats.resolvedCount}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Dismissed")}</span>
              <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
            </div>
            <p className="text-xl font-bold mt-1 text-muted-foreground">{stats.dismissedCount}</p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="card-elevated p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 text-xs">
            <Button
              size="sm"
              variant={statusFilter === "all" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5"
              onClick={() => setStatusFilter("all")}
            >
              All ({stats.total})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "pending" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5 flex items-center gap-1"
              onClick={() => setStatusFilter("pending")}
            >
              Pending ({stats.pendingCount})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "under_review" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5 flex items-center gap-1"
              onClick={() => setStatusFilter("under_review")}
            >
              Investigating ({stats.reviewCount})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "resolved" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5 flex items-center gap-1"
              onClick={() => setStatusFilter("resolved")}
            >
              Resolved ({stats.resolvedCount})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "dismissed" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5 flex items-center gap-1"
              onClick={() => setStatusFilter("dismissed")}
            >
              Dismissed
            </Button>
          </div>

          {/* Type Selector & Search */}
          <div className="flex items-center gap-2">
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="h-8 text-xs w-[130px]">
                <SelectValue placeholder={t("Target Type")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("All Targets")}</SelectItem>
                <SelectItem value="job">{t("Jobs")}</SelectItem>
                <SelectItem value="user">{t("Users")}</SelectItem>
                <SelectItem value="post">{t("Posts")}</SelectItem>
                <SelectItem value="message">{t("Messages")}</SelectItem>
                <SelectItem value="advertisement">{t("Ads")}</SelectItem>
              </SelectContent>
            </Select>

            <div className="relative w-48 sm:w-60">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder={t("Search by title, reason, user...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Reports List */}
      <div className="card-elevated divide-y divide-border overflow-hidden">
        {filteredReports.length === 0 ? (
          <div className="p-12 text-center">
            <ShieldCheck className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
            <h3 className="font-semibold text-base">{t("No moderation reports found")}</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {searchQuery || statusFilter !== "all"
                ? t("No incident reports matched your query and status filter.")
                : t("Platform safety queue is clean. There are currently no open reports pending review.")}
            </p>
          </div>
        ) : (
          filteredReports.map((r) => (
            <div key={r.id} className="p-4 sm:p-5 flex flex-col md:flex-row md:items-start justify-between gap-4 text-xs hover:bg-muted/10 transition-colors">
              {/* Report Information */}
              <div className="space-y-2 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="flex items-center gap-1.5 font-bold text-sm text-foreground">
                    {getTargetIcon(r.targetType)}
                    <span className="truncate max-w-md">{r.targetTitle}</span>
                  </div>
                  <Badge variant="outline" className="text-[10px] uppercase font-mono px-1.5 py-0">
                    {r.targetType}
                  </Badge>
                  {getStatusBadge(r.status)}
                </div>

                <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap">
                  <span>
                    {t("Reported by:")} <strong className="text-foreground">{r.reporterName}</strong> ({r.reporterEmail})
                  </span>
                  <span>•</span>
                  <span>{new Date(r.createdAt).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                  {r.targetId && (
                    <>
                      <span>•</span>
                      <span className="font-mono text-[10px]">ID: {r.targetId}</span>
                    </>
                  )}
                </div>

                <div className="bg-destructive/5 border border-destructive/20 rounded-md p-2.5 text-xs text-destructive-foreground">
                  <p className="font-semibold text-destructive text-[11px] mb-0.5">
                    {t("Flagged Reason:")} {r.reason}
                  </p>
                  <p className="text-muted-foreground leading-relaxed">
                    "{r.description || t("No specific details provided.")}"
                  </p>
                </div>

                {/* Resolution Output Details */}
                {(r.status === "resolved" || r.status === "dismissed") && (
                  <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-md p-2.5 text-xs text-emerald-600 dark:text-emerald-400">
                    <p className="font-semibold text-[11px]">
                      {t("Outcome:")} {r.resolvedAction === "ban_user" ? t("User Banned") : r.resolvedAction === "delete_content" ? t("Content Removed") : r.resolvedAction === "dismiss" ? t("Dismissed as Ineligible") : t("Official Warning Issued")}
                      {r.resolvedAt && ` • ${new Date(r.resolvedAt).toLocaleDateString()}`}
                    </p>
                    <p className="text-muted-foreground text-[11px] mt-0.5">
                      {t("Notes:")} {r.resolutionNotes || t("Resolved by moderation.")}
                    </p>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex items-center gap-1.5 self-end md:self-start shrink-0">
                {r.status === "pending" && (isAdmin || role === "admin") && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs text-blue-500 hover:text-blue-600"
                    disabled={actionLoadingId === r.id}
                    onClick={() => handleStartReview(r.id)}
                  >
                    {actionLoadingId === r.id ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Eye className="h-3.5 w-3.5 mr-1" />}
                    Investigate
                  </Button>
                )}

                {(r.status === "pending" || r.status === "under_review") && (isAdmin || role === "admin") && (
                  <>
                    <Button
                      size="sm"
                      variant="default"
                      className="h-8 text-xs bg-emerald-600 hover:bg-emerald-700"
                      onClick={() => {
                        setSelectedReport(r);
                        setResolutionAction("warn");
                        setResolutionNotes("");
                        setResolveDialogOpen(true);
                      }}
                    >
                      <Check className="h-3.5 w-3.5 mr-1" />
                      {t("Resolve")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs text-muted-foreground hover:text-foreground"
                      disabled={actionLoadingId === r.id}
                      onClick={() => handleDismiss(r.id)}
                    >
                      {t("Dismiss")}
                    </Button>
                  </>
                )}

                {/* Delete Ticket Record */}
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  disabled={actionLoadingId === r.id}
                  onClick={() => handleDelete(r.id)}
                  title={t("Delete Report Record")}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* FILE NEW REPORT DIALOG */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-destructive">
                <ShieldAlert className="h-5 w-5" />
                {t("File Safety Incident Report")}
              </DialogTitle>
              <DialogDescription>
                {t("Flag inappropriate content, job scams, phishing links, or abusive behavior.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs">
              <div>
                <div>
                  <Label className="text-xs font-semibold">{t("Target Entity Type")}</Label>
                  <Select
                    value={form.targetType}
                    onValueChange={(v) => {
                      if (isReportTargetType(v)) setForm({ ...form, targetType: v });
                    }}
                  >
                    <SelectTrigger className="mt-1 h-9 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="job">{t("Job Listing")}</SelectItem>
                      <SelectItem value="user">{t("User / Recruiter")}</SelectItem>
                      <SelectItem value="post">{t("Community Post")}</SelectItem>
                      <SelectItem value="comment">{t("Comment")}</SelectItem>
                      <SelectItem value="message">{t("Direct Message")}</SelectItem>
                      <SelectItem value="advertisement">{t("Sponsored Ad")}</SelectItem>
                      <SelectItem value="other">{t("Other Issue")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs font-semibold">{t("Target Item Title / Reference")}</Label>
                <Input
                  className="mt-1 text-xs"
                  placeholder={t("e.g. Senior Frontend Developer at ScamCorp")}
                  value={form.targetTitle}
                  onChange={(e) => setForm({ ...form, targetTitle: e.target.value })}
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">{t("Violation Category / Reason")}</Label>
                <Select
                  value={form.reason}
                  onValueChange={(v) => setForm({ ...form, reason: v })}
                >
                  <SelectTrigger className="mt-1 h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Fraudulent company or fee request">{t("Fraudulent company or fee request")}</SelectItem>
                    <SelectItem value="Spam or phishing link">{t("Spam or phishing link")}</SelectItem>
                    <SelectItem value="Harassment, hate speech, or abuse">{t("Harassment, hate speech, or abuse")}</SelectItem>
                    <SelectItem value="Inappropriate or explicit content">{t("Inappropriate or explicit content")}</SelectItem>
                    <SelectItem value="Misleading job details / salary scam">{t("Misleading job details / salary scam")}</SelectItem>
                    <SelectItem value="Other violation">{t("Other violation")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs font-semibold">{t("Incident Details / Description (optional)")}</Label>
                <Textarea
                  rows={4}
                  className="mt-1 text-xs"
                  placeholder={t("Explain exactly what happened, including any fee amounts requested or suspicious messages received...")}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  required
                />
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting} className="glow-gold">
                {isSubmitting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <ShieldAlert className="mr-2 h-4 w-4" />
                    Submit Report
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* RESOLVE ACTION MODAL (ADMIN) */}
      <Dialog open={resolveDialogOpen} onOpenChange={setResolveDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-500" />
              Resolve Moderation Report
            </DialogTitle>
            <DialogDescription>
              {t("Select the disciplinary outcome and document resolution notes for the immutable audit trail.")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div>
              <Label className="text-xs font-semibold">{t("Disciplinary Action / Outcome")}</Label>
              <Select
                value={resolutionAction}
                onValueChange={(v) => {
                  if (isResolutionAction(v)) setResolutionAction(v);
                }}
              >
                <SelectTrigger className="mt-1 h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="warn">{t("Issue Formal Warning to Poster")}</SelectItem>
                  <SelectItem value="delete_content">{t("Delete Inappropriate Listing / Content")}</SelectItem>
                  <SelectItem value="ban_user">{t("Ban / Suspend Offending Account")}</SelectItem>
                  <SelectItem value="dismiss">{t("Dismiss as False Report")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs font-semibold">{t("Resolution Findings & Notes")}</Label>
              <Textarea
                rows={3}
                placeholder={t("Log internal investigation findings and actions taken...")}
                value={resolutionNotes}
                onChange={(e) => setResolutionNotes(e.target.value)}
                className="mt-1 text-xs"
              />
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setResolveDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleResolveSubmit}
              disabled={actionLoadingId !== null}
              className="bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              {actionLoadingId ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Moderation Decision"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
