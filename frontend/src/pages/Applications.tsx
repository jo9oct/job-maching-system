import { useEffect, useState } from "react";
import { Check, Clock, X, Eye, FileText, Ban, ExternalLink, Briefcase, ShieldCheck, MessageSquare, Sparkles, Loader2 } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "react-router-dom";
import { useApp } from "@/store/AppStore";
import type { Application } from "@/lib/mockData";
import { applicationApi, mapFrontendStatusToBackend } from "@/lib/applicationApi";
import { recommendationApi } from "@/lib/recommendationApi";
import { useAIFeatures } from "@/hooks/useAIFeatures";
import { toast } from "sonner";
import { useT } from "@/lib/language";

const Applications = () => {
  const t = useT();
  const {
    applications,
    withdrawApplication,
    refreshApplications,
    role,
  } = useApp();
  const { features, loading: aiFeaturesLoading } = useAIFeatures();
  const [tab, setTab] = useState("all");
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("Accepted another opportunity");
  const [statusDialogApp, setStatusDialogApp] = useState<Application | null>(null);
  const [newStatus, setNewStatus] = useState<Application["status"]>("Reviewing");
  const [statusNotes, setStatusNotes] = useState("");
  const [screeningApplicationId, setScreeningApplicationId] = useState<string | null>(null);

  useEffect(() => {
    refreshApplications?.();
  }, [refreshApplications]);

  const filtered = applications.filter((a) => {
    if (tab === "all") return true;
    if (tab === "active") return ["Pending", "Reviewing", "Interview"].includes(a.status) && !a.withdrawn;
    if (tab === "accepted") return a.status === "Accepted";
    if (tab === "rejected") return a.status === "Rejected" || a.withdrawn;
    return true;
  });

  const statusStyles: Record<string, string> = {
    Pending: "bg-muted text-muted-foreground",
    Reviewing: "bg-blue-500/15 text-blue-500",
    Interview: "bg-primary/15 text-primary",
    Accepted: "bg-success/15 text-success",
    Rejected: "bg-destructive/15 text-destructive",
  };

  const handleWithdraw = () => {
    if (!selectedApp) return;
    withdrawApplication(selectedApp.id, withdrawReason);
    toast.success(t("Application withdrawn"), {
      description: `${t("Your application to")} ${selectedApp.company} ${t("has been withdrawn.")}`,
    });
    setWithdrawOpen(false);
    setSelectedApp(null);
  };

  const handleStatusSubmit = async () => {
    if (!statusDialogApp) return;
    try {
      const payload = {
        status: mapFrontendStatusToBackend(newStatus),
        notes: statusNotes,
        employerNotes: statusNotes,
      };
      try {
        await applicationApi.updateApplicationStatus(statusDialogApp.id, payload);
      } catch (error) {
        if (newStatus !== "Interview") throw error;
        await applicationApi.updateApplicationStatus(statusDialogApp.id, { status: "reviewing" });
        await applicationApi.updateApplicationStatus(statusDialogApp.id, payload);
      }
      await refreshApplications?.();
      toast.success(`${t("Application updated to")} ${newStatus}.`);
      setStatusDialogApp(null);
      setStatusNotes("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not update application status."));
    }
  };

  const screenApplication = async (application: Application) => {
    setScreeningApplicationId(application.id);
    try {
      const result = await recommendationApi.screenApplicationResume(application.id);
      setSelectedApp({
        ...application,
        aiScreening: {
          score: result.screening.score,
          summary: result.screening.recommendation,
          matchedSkills: result.screening.matchedSkills,
          missingSkills: result.screening.missingSkills,
          processedAt: new Date().toISOString(),
        },
      });
      await refreshApplications?.();
      toast.success(t("Resume screening completed. Treat the result as decision support, not a hiring decision."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to screen this resume."));
    } finally {
      setScreeningApplicationId(null);
    }
  };

  const statusOptions: Array<{ value: Application["status"]; label: string }> = [
    { value: "Reviewing", label: t("Reviewing") },
    { value: "Interview", label: t("Schedule Interview") },
    { value: "Accepted", label: t("Accept & Extend Offer") },
    { value: "Rejected", label: t("Decline Application") },
  ];

  return (
    <AppLayout rightVariant="applications">
      <div className="space-y-4">
        {role === "employer" ? (
          <>
            <div className="card-elevated p-6">
              <div className="flex items-center gap-3">
                <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div>
                  <h1 className="text-2xl font-bold">{t("Applications Received")}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {t("Review candidates who applied to your job listings.")}
                  </p>
                </div>
              </div>
              <Tabs value={tab} onValueChange={setTab} className="mt-4">
                <TabsList className="bg-muted">
                  <TabsTrigger value="all">All ({applications.length})</TabsTrigger>
                  <TabsTrigger value="active">{t("Active")}</TabsTrigger>
                  <TabsTrigger value="accepted">{t("Accepted")}</TabsTrigger>
                  <TabsTrigger value="rejected">{t("Rejected / Withdrawn")}</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div className="card-elevated divide-y divide-border">
              {filtered.map((application) => (
                <div key={application.id} className="flex flex-wrap items-start justify-between gap-4 p-5">
                  <div className="flex min-w-0 items-start gap-4">
                    <Avatar className="h-12 w-12 rounded-xl">
                      <AvatarImage src={application.candidateAvatar} />
                      <AvatarFallback>{application.candidateName?.[0] || "C"}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold">                        {application.candidateName || t("Candidate")}</p>
                        <Badge className="bg-primary/15 text-primary">
                          {application.matchScore || 90}% {t("Match")}
                        </Badge>
                        <Badge className={statusStyles[application.status]} variant="secondary">
                          {application.withdrawn ? "Withdrawn" : application.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t("Applied for")}{" "}
                        <Link to={`/jobs/${application.jobId}`} className="font-medium text-foreground hover:text-primary">
                          {application.jobTitle}
                        </Link>{" "}
                        · {application.appliedDate}
                      </p>
                      {application.coverLetter && (
                        <p className="mt-1 line-clamp-2 rounded-lg bg-muted/40 p-2.5 text-xs text-muted-foreground">
                          {application.coverLetter}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="ghost" onClick={() => setSelectedApp(application)}>
                      <Eye className="mr-1.5 h-3.5 w-3.5" />{t("View Application")}
                    </Button>
                    {application.candidateId ? (
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/messages?userId=${application.candidateId}&with=${encodeURIComponent(application.candidateName || "Candidate")}`}>
                          <MessageSquare className="mr-1.5 h-3.5 w-3.5" />{t("Message")}
                        </Link>
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" disabled title={t("Candidate account ID is unavailable.")}>
                        <MessageSquare className="mr-1.5 h-3.5 w-3.5" />{t("Message")}
                      </Button>
                    )}
                    {application.resumeUrl && (
                      <Button size="sm" variant="outline" asChild>
                        <a href={application.resumeUrl} target="_blank" rel="noreferrer">
                          <FileText className="mr-1.5 h-3.5 w-3.5" />{t("Resume")}
                        </a>
                      </Button>
                    )}
                    {role === "employer" && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={
                          aiFeaturesLoading ||
                          !features.resumeScreening ||
                          screeningApplicationId === application.id
                        }
                        title={
                          aiFeaturesLoading
                            ? t("Loading AI settings.")
                            : !features.resumeScreening
                              ? t("Resume AI screening is off. Enable it in Admin > AI Control.")
                              : !features.providerEnabled
                                ? t("Click to check screening; the server will report if the AI provider needs configuration.")
                                : !application.hasReadableResume
                                  ? t("Click to check screening; the server will report if resume text is unavailable.")
                                  : t("Compare the resume with this job's requirements.")
                        }
                        onClick={() => void screenApplication(application)}
                      >
                        {screeningApplicationId === application.id
                          ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          : <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" />}
                        {screeningApplicationId === application.id                         ? t("Screening...") : t("AI screen")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => {
                        setStatusDialogApp(application);
                        setNewStatus(application.status === "Pending" ? "Reviewing" : "Interview");
                        setStatusNotes(application.notes || "");
                      }}
                    >
                      {t("Update Status")}
                    </Button>
                  </div>
                </div>
              ))}
              {filtered.length === 0 && (
                <div className="p-12 text-center text-muted-foreground">
                  {t("No applications received in this category yet.")}
                </div>
              )}
            </div>
          </>
        ) : role === "admin" ? (
          <div className="card-elevated p-8 text-center space-y-4">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-500/10 text-amber-600">
              <ShieldCheck className="h-7 w-7" />
            </div>
            <div>
              <h2 className="text-2xl font-bold">{t("Administrative Overview")}</h2>
              <p className="mt-1 text-sm text-muted-foreground max-w-lg mx-auto">
                {t("As a system administrator, you have full oversight across all platform jobs, candidate applications, and company postings through the Admin Console.")}
              </p>
            </div>
            <div className="pt-2">
              <Button size="lg" variant="outline" className="border-amber-500/40 font-semibold" asChild>
                <Link to="/admin">{t("Go to Admin Console")}</Link>
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="card-elevated p-6">
              <h1 className="text-2xl font-bold">{t("My Applications")}</h1>
              <p className="mt-1 text-sm text-muted-foreground">{t("Track the status and history of your job applications.")}</p>
              <Tabs value={tab} onValueChange={setTab} className="mt-4">
                <TabsList className="bg-muted">
                  <TabsTrigger value="all">All ({applications.length})</TabsTrigger>
                  <TabsTrigger value="active">{t("Active")}</TabsTrigger>
                  <TabsTrigger value="accepted">{t("Accepted")}</TabsTrigger>
                  <TabsTrigger value="rejected">{t("Rejected / Withdrawn")}</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

        <div className="space-y-3">
          {filtered.map((a) => (
            <div
              key={a.id}
              className="card-elevated hover-lift flex flex-wrap items-center justify-between gap-4 p-5"
            >
              <div className="flex items-center gap-4 min-w-0">
                <Avatar className="h-12 w-12 rounded-xl">
                  <AvatarImage src={a.companyLogo} />
                  <AvatarFallback className="rounded-xl">{a.company[0]}</AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <Link to={`/jobs/${a.jobId}`} className="font-semibold hover:text-primary transition">
                    {a.jobTitle}
                  </Link>
                  <p className="text-sm text-muted-foreground">{a.company}</p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />{t("Applied")} {a.appliedDate}
                    {a.withdrawn && <span className="ml-1 text-destructive font-medium">(Withdrawn)</span>}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge className={`${statusStyles[a.status]} font-medium`} variant="secondary">
                  {a.status === "Accepted" && <Check className="mr-1 h-3 w-3" />}
                  {a.status === "Rejected" && <X className="mr-1 h-3 w-3" />}
                  {a.withdrawn ? "Withdrawn" : a.status}
                </Badge>
                <Button size="sm" variant="ghost" onClick={() => setSelectedApp(a)}>
                  <Eye className="mr-1.5 h-3.5 w-3.5" />{t("View Details")}
                </Button>
              </div>
            </div>
          ))}

          {filtered.length === 0 && (
            <div className="card-elevated p-12 text-center">
              <p className="text-muted-foreground">{t("No applications in this category yet.")}</p>
              <Button asChild className="mt-3">
                <Link to="/jobs">{t("Browse jobs")}</Link>
              </Button>
            </div>
          )}
        </div>
        </>
        )}
      </div>

      {/* Application Details Dialog */}
      <Dialog open={!!selectedApp && !withdrawOpen} onOpenChange={(v) => !v && setSelectedApp(null)}>
        <DialogContent className="max-w-md">
          {selectedApp && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-3">
                  <Avatar className="h-12 w-12 rounded-xl">
                    <AvatarImage src={role === "employer" ? selectedApp.candidateAvatar : selectedApp.companyLogo} />
                    <AvatarFallback>
                      {role === "employer" ? selectedApp.candidateName?.[0] || "C" : selectedApp.company[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <DialogTitle>
                      {role === "employer" ? `${t("Application from")} ${selectedApp.candidateName || t("Candidate")}` : selectedApp.jobTitle}
                    </DialogTitle>
                    <DialogDescription>
                      {role === "employer" ? `${selectedApp.jobTitle} · ${selectedApp.appliedDate}` : selectedApp.company}
                    </DialogDescription>
                  </div>
                </div>
              </DialogHeader>

              <div className="space-y-3 py-2 text-sm">
                <div className="flex justify-between border-b border-border/50 pb-2">
                  <span className="text-muted-foreground">{t("Status")}</span>
                  <Badge className={statusStyles[selectedApp.status]} variant="secondary">
                    {selectedApp.withdrawn ? "Withdrawn" : selectedApp.status}
                  </Badge>
                </div>
                <div className="flex justify-between border-b border-border/50 pb-2">
                  <span className="text-muted-foreground">{t("Date Applied")}</span>
                  <span className="font-medium">{selectedApp.appliedDate}</span>
                </div>
                {selectedApp.notes && (
                  <div className="rounded-lg bg-primary/5 p-3 border border-primary/20">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                      {role === "employer" ? t("Internal Note") : t("Employer Note")}
                    </p>
                    <p className="text-xs text-foreground mt-1">{selectedApp.notes}</p>
                  </div>
                )}
                {selectedApp.coverLetter && (
                  <div>
                    <p className="text-xs font-semibold text-muted-foreground">{t("Application description")}</p>
                    <p className="mt-1 text-xs text-muted-foreground bg-muted/50 p-2.5 rounded-lg whitespace-pre-wrap leading-relaxed">
                      {selectedApp.coverLetter}
                    </p>
                  </div>
                )}
                {selectedApp.resumeUrl && (
                  <div className="flex items-center justify-between text-xs pt-1">
                    <span className="flex items-center gap-1.5 text-muted-foreground">
                      <FileText className="h-3.5 w-3.5 text-primary" />{t("Attached Resume")}
                    </span>
                    <a
                      href={selectedApp.resumeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary hover:underline flex items-center gap-1"
                    >
                      {t("View file")} <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
                {selectedApp.aiScreening?.processedAt && (
                  <section className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
                    <p className="font-semibold text-sm">
                      AI screening: {selectedApp.aiScreening.score ?? 0}%
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {selectedApp.aiScreening.summary}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {t("Decision support only; this result is not a hiring recommendation.")}
                    </p>
                  </section>
                )}
              </div>

              <DialogFooter className="flex justify-between sm:justify-between">
                {role === "user" && !selectedApp.withdrawn && selectedApp.status !== "Accepted" && selectedApp.status !== "Rejected" && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10"
                    onClick={() => setWithdrawOpen(true)}
                  >
                    <Ban className="mr-1.5 h-3.5 w-3.5" />{t("Withdraw")}
                  </Button>
                )}
                <Button variant="outline" onClick={() => setSelectedApp(null)}>
                  {t("Close")}
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Employer Status Dialog */}
      <Dialog open={!!statusDialogApp} onOpenChange={(open) => !open && setStatusDialogApp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Update Status for")} {statusDialogApp?.candidateName || t("Candidate")}</DialogTitle>
            <DialogDescription>{t("Job:")} {statusDialogApp?.jobTitle}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>{t("Application Stage")}</Label>
              <Select
                value={newStatus}
                onValueChange={(value) => {
                  const selectedStatus = statusOptions.find((option) => option.value === value);
                  if (selectedStatus) setNewStatus(selectedStatus.value);
                }}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("Notes for Candidate / Internal Log")}</Label>
              <Textarea
                rows={3}
                placeholder={t("Add a note about this application.")}
                value={statusNotes}
                onChange={(event) => setStatusNotes(event.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDialogApp(null)}>{t("Cancel")}</Button>
            <Button onClick={() => void handleStatusSubmit()}>{t("Save Status")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Withdraw Confirmation Dialog */}
      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent>
          <DialogHeader>
            <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-destructive/10 text-destructive">
              <Ban className="h-5 w-5" />
            </div>
            <DialogTitle>{t("Withdraw Application")}</DialogTitle>
            <DialogDescription>
              Are you sure you want to withdraw your application for {selectedApp?.jobTitle}?
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>{t("Reason for Withdrawing")}</Label>
              <Select value={withdrawReason} onValueChange={setWithdrawReason}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Accepted another opportunity">{t("Accepted another opportunity")}</SelectItem>
                  <SelectItem value="Salary expectations mismatch">{t("Salary expectations mismatch")}</SelectItem>
                  <SelectItem value="Location or commute issues">{t("Location or commute issues")}</SelectItem>
                  <SelectItem value="No longer interested in the role">{t("No longer interested in the role")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawOpen(false)}>
              Keep Application
            </Button>
            <Button variant="destructive" onClick={handleWithdraw}>
              Confirm Withdrawal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
};

export default Applications;
