import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, Eye, Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  reportApi,
  type AdminReportCase,
  type AdminReportCaseDetails,
  type AdminReportCaseQuery,
  type BackendReport,
} from "@/lib/reportApi";
import { toast } from "sonner";
import { useT } from "@/lib/language";

type CaseStatus = "under_review" | "resolved" | "dismissed";
type CaseAction = "none" | "warn_user" | "restrict_account" | "remove_content";

interface AdminReportCasesManagerProps {
  onOpenReportedItem?: (reportCase: AdminReportCaseDetails) => void;
}

const getReporterName = (report: BackendReport, t: (phrase: string) => string) => {
  const reporter = report.reporter;
  if (reporter && typeof reporter === "object") {
    const name = `${reporter.firstName || ""} ${reporter.lastName || ""}`.trim();
    return name || reporter.email || t("Platform user");
  }
  return t("Platform user");
};

const formatDate = (date: string | undefined, t: (phrase: string) => string) =>
  date ? new Date(date).toLocaleString() : t("Date unavailable");

const reasonLabel = (reason: string, t: (phrase: string) => string) =>
  reason === "serious_threat" ? t("Serious threat to safety") : reason;

const getSafeMediaUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

const statusLabel = (status: AdminReportCase["caseStatus"], t: (phrase: string) => string) => {
  if (status === "under_review") return t("Under review");
  if (status === "mixed") return t("Mixed");
  return status.charAt(0).toUpperCase() + status.slice(1);
};

export const AdminReportCasesManager = ({ onOpenReportedItem }: AdminReportCasesManagerProps) => {
  const t = useT();
  const [cases, setCases] = useState<AdminReportCase[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [targetType, setTargetType] = useState("all");
  const [reason, setReason] = useState("");
  const [minReports, setMinReports] = useState("");
  const [status, setStatus] = useState("all");
  const [selectedCase, setSelectedCase] = useState<AdminReportCase | null>(null);
  const [details, setDetails] = useState<AdminReportCaseDetails | null>(null);
  const [detailsPage, setDetailsPage] = useState(1);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [moderating, setModerating] = useState(false);
  const [moderationStatus, setModerationStatus] = useState<CaseStatus>("under_review");
  const [action, setAction] = useState<CaseAction>("none");
  const [resolution, setResolution] = useState("");

  useEffect(() => {
    let active = true;
    const loadCases = async () => {
      setLoading(true);
      try {
        const query: AdminReportCaseQuery = {
          page,
          limit: 20,
          targetType: targetType === "all" ? undefined : targetType,
          reason: reason.trim() || undefined,
          minReports: minReports ? Number(minReports) : undefined,
          status: status === "all" ? undefined : status,
        };
        const response = await reportApi.getAdminReportCases(query);
        if (active) {
          setCases(response.data || []);
          setTotalPages(Math.max(1, response.meta?.totalPages || 1));
        }
      } catch (error) {
        if (active) {
          toast.error(error instanceof Error ? error.message : t("Unable to load reported content cases."));
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void loadCases();
    return () => { active = false; };
  }, [page, targetType, reason, minReports, status, refreshKey, t]);

  useEffect(() => {
    if (!selectedCase) {
      setDetails(null);
      return;
    }

    let active = true;
    setDetailsLoading(true);
    reportApi.getAdminReportCase(selectedCase.targetType, selectedCase.targetId, {
      page: detailsPage,
      limit: 20,
    })
      .then((response) => {
        if (active) setDetails(response.data);
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(error instanceof Error ? error.message : t("Unable to load this report case."));
        }
      })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });

    return () => { active = false; };
  }, [selectedCase, detailsPage, t]);

  const openCase = (reportCase: AdminReportCase) => {
    setSelectedCase(reportCase);
    setDetailsPage(1);
    setModerationStatus(reportCase.caseStatus === "pending" ? "under_review" : reportCase.caseStatus === "resolved" || reportCase.caseStatus === "dismissed" ? reportCase.caseStatus : "under_review");
    setAction("none");
    setResolution("");
  };

  const submitModeration = async () => {
    if (!details || moderating) return;
    setModerating(true);
    try {
      const response = await reportApi.moderateAdminReportCase(
        details.targetType,
        details.targetId,
        {
          status: moderationStatus,
          action,
          resolution: resolution.trim(),
        }
      );
      setDetails(response.data);
      setDetailsPage(1);
      toast.success(t("Report case moderation saved."));
      const listResponse = await reportApi.getAdminReportCases({
        page,
        limit: 20,
        targetType: targetType === "all" ? undefined : targetType,
        reason: reason.trim() || undefined,
        minReports: minReports ? Number(minReports) : undefined,
        status: status === "all" ? undefined : status,
      });
      setCases(listResponse.data || []);
      setTotalPages(Math.max(1, listResponse.meta?.totalPages || 1));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to moderate this case."));
    } finally {
      setModerating(false);
    }
  };

  const isActionable = (caseStatus: AdminReportCase["caseStatus"]) =>
    caseStatus === "pending" || caseStatus === "under_review";

  const ownerName = details?.owner
    ? `${details.owner.firstName || ""} ${details.owner.lastName || ""}`.trim() || details.owner.email || t("Unknown owner")
    : details?.targetType === "user" ? t("Reported user") : t("Owner unavailable");

  return (
    <div className="space-y-4 animate-fade-in">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-destructive" />
            <h1 className="text-2xl font-bold tracking-tight">{t("Reported Content Cases")}</h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Each content item appears once with reports from distinct users grouped in the case. Non-urgent cases require three reports; serious threats appear immediately.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setRefreshKey((current) => current + 1)} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh
        </Button>
      </header>

      <section className="card-elevated grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Label htmlFor="report-case-type">{t("Content type")}</Label>
          <Select value={targetType} onValueChange={(value) => { setTargetType(value); setPage(1); }}>
            <SelectTrigger id="report-case-type" className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("All content")}</SelectItem>
              <SelectItem value="post">{t("Posts")}</SelectItem>
              <SelectItem value="job">{t("Jobs")}</SelectItem>
              <SelectItem value="comment">{t("Comments")}</SelectItem>
              <SelectItem value="application">{t("Applications")}</SelectItem>
              <SelectItem value="user">{t("Profiles")}</SelectItem>
              <SelectItem value="message">{t("Messages")}</SelectItem>
              <SelectItem value="advertisement">{t("Advertisements")}</SelectItem>
              <SelectItem value="other">{t("Other")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label htmlFor="report-case-reason">{t("Reason contains")}</Label>
          <Input id="report-case-reason" className="mt-1" value={reason} onChange={(event) => { setReason(event.target.value); setPage(1); }} placeholder={t("Filter by reason")} />
        </div>
        <div>
          <Label htmlFor="report-case-count">{t("Minimum distinct reporters (3 minimum)")}</Label>
          <Input id="report-case-count" className="mt-1" type="number" min="1" value={minReports} onChange={(event) => { setMinReports(event.target.value); setPage(1); }} placeholder={t("Any count")} />
        </div>
        <div>
          <Label htmlFor="report-case-status">{t("Moderation status")}</Label>
          <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
            <SelectTrigger id="report-case-status" className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("All statuses")}</SelectItem>
              <SelectItem value="pending">{t("Pending")}</SelectItem>
              <SelectItem value="under_review">{t("Under review")}</SelectItem>
              <SelectItem value="resolved">{t("Resolved")}</SelectItem>
              <SelectItem value="dismissed">{t("Dismissed")}</SelectItem>
              <SelectItem value="mixed">{t("Mixed")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      <section className="card-elevated divide-y divide-border overflow-hidden">
        {loading && cases.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">
            <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />Loading report cases…
          </div>
        ) : cases.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">{t("No reported content cases match these filters.")}</div>
        ) : cases.map((reportCase) => (
          <article key={`${reportCase.targetType}:${reportCase.targetId}`} className="flex flex-col justify-between gap-4 p-4 md:flex-row md:items-center">
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="uppercase">{reportCase.targetType}</Badge>
                <Badge variant={reportCase.caseStatus === "pending" ? "destructive" : reportCase.caseStatus === "resolved" ? "default" : "secondary"}>
                  {statusLabel(reportCase.caseStatus, t)}
                </Badge>
                <Badge variant="secondary">{reportCase.reportCount} {t(reportCase.reportCount === 1 ? "report" : "reports")}</Badge>
                <Badge variant={reportCase.priority === "high" || reportCase.priority === "critical" ? "destructive" : "outline"}>
                  {reportCase.priority === "normal" ? t("Normal") : reportCase.priority} {t("priority")}
                </Badge>
                {reportCase.isUrgent && <Badge variant="destructive">{t("Urgent safety")}</Badge>}
              </div>
              <p className="truncate font-semibold">{reportCase.targetTitle || `${reportCase.targetType} content`}</p>
              <p className="text-xs text-muted-foreground">
                Owner: {reportCase.owner
                  ? `${reportCase.owner.firstName || ""} ${reportCase.owner.lastName || ""}`.trim() || reportCase.owner.email || t("Unknown")
                  : "Unavailable"}
                {reportCase.companyName ? ` · ${reportCase.companyName}` : ""}
                {" · Last reported "}
                {formatDate(reportCase.lastReportedAt, t)}
              </p>
              <p className="line-clamp-1 text-xs text-muted-foreground">
                {t("Reasons:")} {reportCase.reasons.map((reason) => reasonLabel(reason, t)).join(", ") || t("Not specified")}
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => openCase(reportCase)}>
              <Eye className="mr-2 h-4 w-4" />Inspect case
            </Button>
          </article>
        ))}
      </section>

      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading}>{t("Previous")}</Button>
        <span className="text-xs text-muted-foreground">{t("Page")} {page} {t("of")} {totalPages}</span>
        <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || loading}>{t("Next")}</Button>
      </div>

      <Dialog open={Boolean(selectedCase)} onOpenChange={(open) => { if (!open && !moderating) setSelectedCase(null); }}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("Reported")} {details?.targetType || selectedCase?.targetType} {t("case")}</DialogTitle>
            <DialogDescription>
              {details?.targetId || selectedCase?.targetId} · {details?.reportCount ?? selectedCase?.reportCount ?? 0} {t("individual reports")}
            </DialogDescription>
          </DialogHeader>
          {detailsLoading || !details ? (
            <div className="p-8 text-center text-sm text-muted-foreground"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />{t("Loading case details…")}</div>
          ) : (
            <div className="space-y-4">
              <section className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-semibold">{t("Original content")}</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={details.caseStatus === "resolved" ? "default" : details.caseStatus === "pending" ? "destructive" : "secondary"}>
                      {statusLabel(details.caseStatus, t)}
                    </Badge>
                    <Badge variant={details.priority === "high" || details.priority === "critical" ? "destructive" : "outline"}>
                      {details.priority === "normal" ? t("Normal") : details.priority} {t("priority")}
                    </Badge>
                    {details.isUrgent && <Badge variant="destructive">{t("Urgent safety")}</Badge>}
                    {(details.targetType === "job" || details.targetType === "post") && onOpenReportedItem && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => onOpenReportedItem(details)}
                      >
                        <ExternalLink className="mr-2 h-4 w-4" />
                        {t("Take action on")} {details.targetType === "job" ? t("job") : t("post")}
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mt-2 text-sm"><span className="font-medium">{t("Owner:")}</span> {ownerName} {details.owner?.email ? `(${details.owner.email})` : ""}</p>
                {details.targetType === "job" ? (
                  <div className="mt-3 space-y-2">
                    <p className="font-medium">{String(details.target?.title || t("Job listing"))}</p>
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">{String(details.target?.description || t("Job description unavailable."))}</p>
                    {(details.companyName || details.target?.employerProfile?.companyName) && (
                      <p className="text-xs text-muted-foreground">
                        {t("Company:")} {details.companyName || details.target?.employerProfile?.companyName}
                      </p>
                    )}
                  </div>
                ) : details.targetType === "post" ? (
                  <div className="mt-3 space-y-3">
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">{String(details.target?.content || t("Post content unavailable."))}</p>
                    {details.target?.media?.map((media, index) => {
                      const url = getSafeMediaUrl(media.url);
                      return url ? (
                        <a key={`${media.url}-${index}`} href={url} target="_blank" rel="noreferrer" className="block text-xs text-primary underline">
                          {t("Open attached")} {media.type || "media"} {index + 1}
                        </a>
                      ) : (
                        <span key={`${media.url}-${index}`} className="block text-xs text-muted-foreground">
                          {t("Attached media")} {index + 1} {t("is unavailable.")}
                        </span>
                      );
                    })}
                    <p className="text-xs text-muted-foreground">{t("Visibility:")} {String(details.target?.visibility || "unknown")}</p>
                  </div>
                ) : details.targetType === "comment" ? (
                  <div className="mt-3 space-y-2">
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {String(details.target?.content || t("Comment unavailable or deleted."))}
                    </p>
                    {details.target?.parentPostId && (
                      <p className="text-xs text-muted-foreground">
                        {t("Parent post:")} {String(details.target.parentPostContent || details.target.parentPostId)}
                      </p>
                    )}
                  </div>
                ) : details.targetType === "user" ? (
                  <div className="mt-3 space-y-2">
                    <p className="font-medium">
                      {`${details.target?.firstName || ""} ${details.target?.lastName || ""}`.trim() || t("Profile unavailable")}
                    </p>
                    {details.target?.email && <p className="text-sm text-muted-foreground">{details.target.email}</p>}
                    <p className="text-xs text-muted-foreground">
                      {details.target?.role || t("Role unavailable")} · {details.target?.status || t("Status unavailable")}
                    </p>
                    {details.target?.headline && (
                      <p className="text-sm">{details.target.headline}</p>
                    )}
                    {details.target?.bio && (
                      <p className="whitespace-pre-wrap text-sm text-muted-foreground">{details.target.bio}</p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">{t("Content type:")} {details.targetType}</p>
                )}
              </section>

              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-semibold">{t("Individual reports")}</h3>
                  <span className="text-xs text-muted-foreground">{t("Page")} {details.meta.page} {t("of")} {details.meta.totalPages}</span>
                </div>
                {details.reports.map((report) => (
                  <article key={report._id} className="rounded-lg border border-border p-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{getReporterName(report, t)}</span>
                      <span className="text-xs text-muted-foreground">{formatDate(report.createdAt, t)}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2 text-xs">
                      <Badge variant="outline">{reasonLabel(report.reason, t)}</Badge>
                      <Badge variant="secondary">{report.status}</Badge>
                        {report.urgentSafety && <Badge variant="destructive">{t("Urgent safety")}</Badge>}
                    </div>
                    {report.description && <p className="mt-2 whitespace-pre-wrap text-muted-foreground">{report.description}</p>}
                  </article>
                ))}
                <div className="flex justify-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => setDetailsPage((current) => Math.max(1, current - 1))} disabled={detailsPage <= 1 || detailsLoading}>{t("Previous reports")}</Button>
                  <Button size="sm" variant="outline" onClick={() => setDetailsPage((current) => Math.min(details.meta.totalPages, current + 1))} disabled={detailsPage >= details.meta.totalPages || detailsLoading}>{t("Next reports")}</Button>
                </div>
              </section>

              {isActionable(details.caseStatus) ? (
                <section className="space-y-3 rounded-lg border border-border bg-muted/20 p-4">
                  <h3 className="font-semibold">{t("Moderation decision")}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor="case-status">{t("Status")}</Label>
                      <Select value={moderationStatus} onValueChange={(value) => {
                        const nextStatus = value as CaseStatus;
                        setModerationStatus(nextStatus);
                        if (nextStatus !== "resolved") setAction("none");
                      }}>
                        <SelectTrigger id="case-status" className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="under_review">{t("Under review")}</SelectItem>
                          <SelectItem value="resolved">{t("Resolved")}</SelectItem>
                          <SelectItem value="dismissed">{t("Dismissed")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="case-action">{t("Action (only on resolve)")}</Label>
                      <Select
                        value={action}
                        onValueChange={(value) => setAction(value as CaseAction)}
                        disabled={moderationStatus !== "resolved"}
                      >
                        <SelectTrigger id="case-action" className="mt-1"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">{t("No account/content action")}</SelectItem>
                          {details.owner && <SelectItem value="warn_user">{t("Warn content owner")}</SelectItem>}
                          {details.owner && <SelectItem value="restrict_account">{t("Suspend content owner")}</SelectItem>}
                          {(details.targetType === "job" || details.targetType === "post" || details.targetType === "comment") && (
                            <SelectItem value="remove_content">{t("Remove reported content")}</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="case-resolution">{t("Decision notes")}</Label>
                    <Textarea
                      id="case-resolution"
                      className="mt-1"
                      rows={3}
                      maxLength={5000}
                      value={resolution}
                      onChange={(event) => setResolution(event.target.value)}
                      placeholder={t("Record the findings and reason for this decision.")}
                    />
                  </div>
                  {action === "remove_content" && (
                    <p className="flex items-center gap-2 text-xs text-destructive">
                      <AlertTriangle className="h-4 w-4" />
                      This removes the reported content or restricts its owner; report count alone never takes action.
                    </p>
                  )}
                  {action === "restrict_account" && (
                    <p className="text-xs text-destructive">{t("This suspends the content owner’s account.")}</p>
                  )}
                  <DialogFooter>
                    <Button onClick={() => void submitModeration()} disabled={moderating}>
                      {moderating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <CheckCircle2 className="mr-2 h-4 w-4" />}
                      {moderationStatus === "under_review" ? t("Start review") : moderationStatus === "dismissed" ? t("Dismiss case") : t("Save decision")}
                    </Button>
                  </DialogFooter>
                </section>
              ) : details.caseStatus === "mixed" ? (
                <p className="rounded-lg border border-border bg-muted/30 p-3 text-sm text-muted-foreground">
                  This case contains individually finalized reports and cannot be changed through the grouped workflow.
                </p>
              ) : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
