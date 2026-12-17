import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Briefcase,
  Eye,
  MoreVertical,
  Plus,
  TrendingUp,
  Users,
  Building2,
  Megaphone,
  Sparkles,
  Check,
  X,
  FileText,
  MessageSquare,
  Loader2,
  Search,
} from "lucide-react";
import { recommendationApi, type CandidateRankingItem } from "@/lib/recommendationApi";
import { getApplicationDeadlineInfo } from "@/lib/jobDeadline";
import { jobApi } from "@/lib/jobApi";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";
import { PostJobDialog } from "@/components/jobs/PostJobDialog";
import { AdvertisementManager } from "@/components/ads/AdvertisementManager";
import { CreateAdDialog } from "@/components/ads/CreateAdDialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useApp } from "@/store/AppStore";
import type { Application } from "@/lib/mockData";
import { toast } from "sonner";
import { useAIFeatures } from "@/hooks/useAIFeatures";
import { useT } from "@/lib/language";

const isApplicationStatus = (value: string): value is Application["status"] =>
  value === "Pending" || value === "Reviewing" || value === "Interview" ||
  value === "Accepted" || value === "Rejected";
import { subscriptionApi, type SubscriptionAccess } from "@/lib/subscriptionApi";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";

const Employer = () => {
  const t = useT();
  const loadJobsError = t("Unable to load your job listings.");
  const {
    jobs,
    refreshJobs,
    applications,
    updateApplicationStatus,
    refreshApplications,
    employerProfile,
    ads,
    removeJob,
    authUserId,
    isVip,
  } = useApp();
  const { features, loading: aiFeaturesLoading } = useAIFeatures();
  const [subscriptionAccess, setSubscriptionAccess] = useState<SubscriptionAccess | null>(null);

  const loadSubscriptionAccess = useCallback(async () => {
    try {
      const result = await subscriptionApi.getAccess();
      setSubscriptionAccess(result.data);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not load subscription access."));
    }
  }, [t]);

  useEffect(() => {
    void loadSubscriptionAccess();
  }, [loadSubscriptionAccess]);

  useEffect(() => {
    refreshApplications?.();
  }, [refreshApplications]);

  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(
    searchParams.get("tab") === "ads" ? "ads" : "overview",
  );
  const [adModalOpen, setAdModalOpen] = useState(false);
  const [applicationSearch, setApplicationSearch] = useState("");
  const [applicationStage, setApplicationStage] = useState("All");
  const [myEmployerJobs, setMyEmployerJobs] = useState<Array<{
    id: string;
    title: string;
    skills: string[];
    applicants: number;
    views: number;
    applicationDeadline?: string;
    status: string;
    isBlocked?: boolean;
    blockReason?: string;
    reviewRequestStatus?: "pending" | "approved" | "rejected";
  }>>([]);

  const loadMyEmployerJobs = useCallback(async () => {
    try {
      const result = await jobApi.getMyJobs({ limit: 100 });
      setMyEmployerJobs(result.jobs.map((job) => ({
        id: job._id,
        title: job.title,
        skills: job.skills || [],
        applicants: job.applicationCount || 0,
        views: job.viewCount || 0,
        applicationDeadline: job.applicationDeadline,
        status: job.status,
        isBlocked: job.isBlocked,
        blockReason: job.blockReason,
        reviewRequestStatus: job.reviewRequest?.status,
      })));
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : loadJobsError);
    }
  }, [loadJobsError]);

  useEffect(() => {
    void loadMyEmployerJobs();
  }, [loadMyEmployerJobs]);

  // Status modal for application reviews
  const [statusDialogApp, setStatusDialogApp] = useState<Application | null>(null);
  const [applicationDetails, setApplicationDetails] = useState<Application | null>(null);
  const [newStatus, setNewStatus] = useState<Application["status"]>("Interview");
  const [statusNotes, setStatusNotes] = useState("");

  // Candidate ranking state
  const [selectedRankJobId, setSelectedRankJobId] = useState("");
  const [rankedCandidates, setRankedCandidates] = useState<CandidateRankingItem[]>([]);
  const [rankingLoading, setRankingLoading] = useState(false);
  const [rankingLimit, setRankingLimit] = useState(10);
  const [rankingScope, setRankingScope] = useState<"all" | "applicants">("all");
  const [screeningApplicationId, setScreeningApplicationId] = useState<string | null>(null);

  const fetchCandidateRanking = async (
    jobId: string,
    limit: number,
    scope: "all" | "applicants",
  ) => {
    if (!jobId) return;
    setRankingLoading(true);
    setRankedCandidates([]);
    try {
      const res = await recommendationApi.getCandidateRecommendations(jobId, limit, scope);
      setRankedCandidates(res);
      if (res.length > 0) {
        toast.success(`${t("Ranked")} ${res.length} ${t(scope === "applicants" ? "applicants" : "candidates")}.`);
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to load candidate ranking."));
    } finally {
      setRankingLoading(false);
    }
  };

  useEffect(() => {
    if (myEmployerJobs.length > 0 && !myEmployerJobs.some((job) => job.id === selectedRankJobId)) {
      setSelectedRankJobId(myEmployerJobs[0].id);
    }
  }, [myEmployerJobs, selectedRankJobId]);

  const myJobs = myEmployerJobs;
  const activeEmployerJobs = myJobs.filter((job) =>
    !job.isBlocked && (job.status === "open" || job.status === "published")
  );
  const blockedEmployerJobs = myJobs.filter((job) => job.isBlocked);
  const openJobsCount = myJobs.filter((job) => job.status === "open").length;
  const draftJobsCount = myJobs.filter((job) => job.status === "draft").length;
  const closedJobsCount = myJobs.filter((job) => job.status === "closed").length;

  const myJobIds = new Set(myJobs.map((job) => job.id));
  const receivedApps = applications.filter((application) => myJobIds.has(application.jobId));
  const filteredApps = receivedApps.filter((application) => {
    const matchesSearch =
      applicationSearch.trim().length === 0 ||
      `${application.candidateName || ""} ${application.jobTitle} ${application.coverLetter || ""}`
        .toLowerCase()
        .includes(applicationSearch.toLowerCase());
    const matchesStage = applicationStage === "All" || application.status === applicationStage;
    return matchesSearch && matchesStage;
  });

  const totalViews = myJobs.reduce((sum, job) => sum + job.views, 0);
  const interviewCount = receivedApps.filter((application) => application.status === "Interview").length;
  const acceptedCount = receivedApps.filter((application) => application.status === "Accepted").length;
  const avgMatch = receivedApps.length
    ? Math.round(receivedApps.reduce((sum, application) => sum + (application.matchScore || 0), 0) / receivedApps.length)
    : 0;
  const jobPerformanceData = myJobs.slice(0, 7).map((job) => ({
    name: job.title.length > 12 ? `${job.title.slice(0, 12)}...` : job.title,
    views: job.views,
    applications: job.applicants,
  }));

  const selectedRankJob = myEmployerJobs.find((job) => job.id === selectedRankJobId);

  const handleStatusSubmit = () => {
    if (!statusDialogApp) return;
    updateApplicationStatus(statusDialogApp.id, newStatus, statusNotes);
    toast.success(`${t("Application updated to")} ${t(newStatus)}`, {
      description: statusNotes ? `${t("Note:")} "${statusNotes}"` : undefined,
    });
    setStatusDialogApp(null);
    setStatusNotes("");
  };

  const screenApplication = async (application: Application) => {
    setScreeningApplicationId(application.id);
    try {
      const result = await recommendationApi.screenApplicationResume(application.id);
      setApplicationDetails({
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
      await loadSubscriptionAccess();
      toast.success(t("Resume screening completed. Treat the result as decision support, not a hiring decision."));
    } catch (error) {
      await loadSubscriptionAccess();
      toast.error(error instanceof Error ? error.message : t("Unable to screen this resume."));
    } finally {
      setScreeningApplicationId(null);
    }
  };

  const canScreenApplication = (application: Application) => {
    const usage = subscriptionAccess?.usage.resumeScreeningJobs;
    return Boolean(
      subscriptionAccess?.features.resumeScreening === true &&
      usage &&
      (usage.remaining > 0 || usage.jobIds.includes(application.jobId)),
    );
  };

  return (
    <AppLayout right={false}>
      <div className="space-y-4">
        {/* Header */}
        <div className="card-elevated flex flex-wrap items-center justify-between gap-4 p-6">
          <div className="flex items-center gap-4">
            <Avatar className="h-14 w-14 rounded-2xl ring-2 ring-primary/30">
              <AvatarImage src={employerProfile.logoUrl} />
              <AvatarFallback className="rounded-2xl">{employerProfile.companyName[0]}</AvatarFallback>
            </Avatar>
            <div>
              <h1 className="text-2xl font-bold">{employerProfile.companyName} {t("Console")}</h1>
              <p className="text-sm text-muted-foreground">
                {employerProfile.industry} · {employerProfile.location.city}, {employerProfile.location.country}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {authUserId && (
              <Button variant="outline" asChild>
                <Link to={`/profile/${authUserId}`}><Building2 className="mr-2 h-4 w-4" />{t("View public profile")}</Link>
              </Button>
            )}
            {isVip ? (
              <Button variant="outline" onClick={() => setAdModalOpen(true)}>
                <Megaphone className="mr-2 h-4 w-4 text-primary" />{t("Create Ad")}
              </Button>
            ) : (
              <VipUpgradeDialog
                trigger={
                  <Button variant="outline">
                    <Megaphone className="mr-2 h-4 w-4 text-primary" />
                    {t("Upgrade to Pro to create ads")}
                  </Button>
                }
              />
            )}
            <PostJobDialog onCreated={() => void loadMyEmployerJobs()} trigger={<Button><Plus className="mr-2 h-4 w-4" />{t("Post a job")}</Button>} />
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="card-elevated p-2">
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="bg-transparent flex flex-wrap gap-1">
              <TabsTrigger value="overview" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Briefcase className="mr-2 h-4 w-4" />{t("Overview")}
              </TabsTrigger>
              <TabsTrigger value="applications" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Users className="mr-2 h-4 w-4" />{t("Applicants")} ({receivedApps.length})
              </TabsTrigger>
              <TabsTrigger value="candidates" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Sparkles className="mr-2 h-4 w-4" />{t("AI Candidate Ranking")}
              </TabsTrigger>
              <TabsTrigger value="ads" className="data-[state=active]:bg-primary data-[state=active]:text-primary-foreground">
                <Megaphone className="mr-2 h-4 w-4" />{t("Ad Campaigns")} ({ads.length})
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === "overview" && (
          <div className="space-y-4 animate-fade-in">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <KPI icon={<Briefcase className="h-5 w-5" />} label={t("Active jobs")} value={String(activeEmployerJobs.length)} trend={t("Live")} />
              <KPI icon={<Eye className="h-5 w-5" />} label={t("Listing views")} value={totalViews >= 1000 ? `${(totalViews / 1000).toFixed(1)}k` : String(totalViews)} trend={t("Live")} />
              <KPI icon={<Users className="h-5 w-5" />} label={t("Applicants")} value={String(receivedApps.length)} trend={`${interviewCount} ${t("in interview")}`} />
              <KPI icon={<TrendingUp className="h-5 w-5" />} label={t("Avg. AI match")} value={receivedApps.length ? `${avgMatch}%` : t("N/A")} trend={`${acceptedCount} ${t("hired")}`} />
            </div>

            <div className="card-elevated p-5">
              <h2 className="font-semibold">{t("Job Lifecycle")}</h2>
              <div className="mt-4 space-y-4">
                {[
                  { label: t("Open"), value: openJobsCount, color: "bg-success" },
                  { label: t("Draft"), value: draftJobsCount, color: "bg-muted-foreground" },
                  { label: t("Closed"), value: closedJobsCount, color: "bg-destructive" },
                  { label: t("All listings"), value: myJobs.length, color: "bg-primary" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{label}</span>
                      <span className="font-semibold">{value.toLocaleString()}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-muted">
                      <div
                        className={`h-full rounded-full ${color}`}
                        style={{
                          width: myJobs.length
                            ? `${value > 0 ? Math.max(4, (value / myJobs.length) * 100) : 0}%`
                            : "0%",
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="card-elevated p-6">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="font-semibold">{t("Listing Views & Applications")}</h2>
                  <p className="text-xs text-muted-foreground">{t("Performance by active job listing")}</p>
                </div>
                <Badge variant="secondary" className="bg-success/15 text-success">{receivedApps.length} {t("applications")}</Badge>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={jobPerformanceData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
                    <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 12 }} />
                    <Bar dataKey="views" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="applications" fill="hsl(var(--primary) / 0.4)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
              <div className="card-elevated overflow-hidden">
                <header className="flex items-center justify-between border-b border-border px-5 py-3">
                  <h2 className="text-sm font-semibold">{t("Active Job Listings")}</h2>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" className="text-primary" asChild>
                      <Link to="/my-jobs">{t("View all")}</Link>
                    </Button>
                    <PostJobDialog onCreated={() => void loadMyEmployerJobs()} trigger={<Button variant="ghost" size="sm" className="text-primary">+ {t("Add job")}</Button>} />
                  </div>
                </header>
                <div className="divide-y divide-border">
                  {activeEmployerJobs.slice(0, 5).map((j) => {
                    const deadline = getApplicationDeadlineInfo(j.applicationDeadline);
                    return (
                      <div key={j.id} className="flex items-center justify-between p-4">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{j.title}</p>
                          <p className="text-xs text-muted-foreground">{j.applicants} {t("applicants")} · {j.views} {t("views")}</p>
                          <p className={`mt-1 text-xs ${deadline?.expired ? "text-destructive" : "text-muted-foreground"}`}>
                            {deadline
                              ? `${t(deadline.expired ? "Applications closed" : "Applications close")} ${deadline.formatted}`
                              : t("No application deadline")}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="bg-success/15 text-success">{t("Active")}</Badge>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-8 w-8"><MoreVertical className="h-4 w-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to={`/jobs/${j.id}`}>{t("View details")}</Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={async () => {
                                try {
                                  await jobApi.changeJobStatus(j.id, "draft");
                                  await refreshJobs();
                                  await loadMyEmployerJobs();
                                  toast.success(t("Job moved to draft"));
                                } catch (error: unknown) {
                                  toast.error(error instanceof Error ? error.message : t("Failed to pause listing"));
                                }
                              }}>{t("Pause listing")}</DropdownMenuItem>
                              <DropdownMenuItem onClick={async () => {
                                try {
                                  await jobApi.changeJobStatus(j.id, "closed");
                                  await refreshJobs();
                                  await loadMyEmployerJobs();
                                  toast.success(t("Job listing closed"));
                                } catch (error: unknown) {
                                  toast.error(error instanceof Error ? error.message : t("Failed to close listing"));
                                }
                              }}>{t("Close listing")}</DropdownMenuItem>
                              <DropdownMenuItem onClick={() => {
                                removeJob(j.id);
                                setMyEmployerJobs((current) => current.filter((job) => job.id !== j.id));
                                toast.success(t("Job listing deleted"));
                              }} className="text-destructive">{t("Delete listing")}</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </div>
                    );
                  })}
                  {activeEmployerJobs.length === 0 && (
                    <p className="p-6 text-center text-xs text-muted-foreground">{t("You have no active job listings yet.")}</p>
                  )}
                </div>
              </div>

              {blockedEmployerJobs.length > 0 && (
                <div className="card-elevated space-y-3 border border-destructive/25 bg-destructive/5 p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="destructive">{t("Blocked listing")}</Badge>
                    <span className="text-sm font-semibold">
                      {blockedEmployerJobs.length} {t(blockedEmployerJobs.length === 1 ? "job needs your attention" : "jobs need your attention")}
                    </span>
                  </div>
                  {blockedEmployerJobs.slice(0, 3).map((job) => (
                    <div key={job.id} className="text-sm">
                      <p className="font-medium">{job.title}</p>
                      <p className="text-muted-foreground">
                        {job.blockReason || t("The admin team did not provide a reason.")}
                      </p>
                      {job.reviewRequestStatus === "pending" && (
                        <p className="mt-1 text-xs font-medium text-primary">{t("Your review request is pending.")}</p>
                      )}
                    </div>
                  ))}
                  <Button variant="outline" size="sm" asChild>
                    <Link to="/my-jobs">{t("View details and request a review")}</Link>
                  </Button>
                </div>
              )}

              <div className="card-elevated overflow-hidden">
                <header className="flex items-center justify-between border-b border-border px-5 py-3">
                  <h2 className="text-sm font-semibold">{t("Recent Candidates")}</h2>
                  <Button variant="ghost" size="sm" className="text-primary" onClick={() => setActiveTab("applications")}>
                    {t("View all")}
                  </Button>
                </header>
                <div className="divide-y divide-border">
                  {receivedApps.slice(0, 4).map((a) => (
                    <div key={a.id} className="flex items-center justify-between p-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="h-10 w-10">
                          <AvatarImage src={a.candidateAvatar} />
                          <AvatarFallback>{a.candidateName?.[0] || "C"}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{a.candidateName}</p>
                          <p className="truncate text-xs text-muted-foreground">{a.jobTitle}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <Badge variant="secondary" className="bg-primary/10 text-primary">
                          {a.matchScore || 90}% {t("Match")}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: APPLICATIONS RECEIVED */}
        {activeTab === "applications" && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">{t("Applications Received")}</h2>
                <p className="text-xs text-muted-foreground">{t("Review candidate applications and advance hiring stages.")}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={applicationSearch}
                    onChange={(event) => setApplicationSearch(event.target.value)}
                    placeholder={t("Search candidates")}
                    className="w-56 pl-9"
                  />
                </div>
                <Select value={applicationStage} onValueChange={setApplicationStage}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {["All", "Pending", "Reviewing", "Interview", "Accepted", "Rejected"].map((stage) => (
                      <SelectItem key={stage} value={stage}>{t(stage)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="card-elevated p-4">
              <div className="mb-3">
                <h2 className="font-semibold">{t("Hiring pipeline")}</h2>
                <p className="text-xs text-muted-foreground">{t("Candidate distribution across hiring stages")}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {["Pending", "Reviewing", "Interview", "Accepted", "Rejected"].map((stage) => {
                  const count = receivedApps.filter((application) => application.status === stage).length;
                  return (
                    <button
                      key={stage}
                      type="button"
                      onClick={() => setApplicationStage(stage)}
                      className="rounded-xl border border-border/70 bg-muted/20 px-3 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary/5"
                    >
                      <p className="text-lg font-bold">{count}</p>
                      <p className="text-xs text-muted-foreground">{t(stage)}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="card-elevated p-4 text-sm">
              {subscriptionAccess ? (
                <>
                  <p className="font-medium">
                    {t("AI screening jobs this month")}: {subscriptionAccess.usage.resumeScreeningJobs.used}/
                    {subscriptionAccess.usage.resumeScreeningJobs.limit}
                    {" · "}{subscriptionAccess.usage.resumeScreeningJobs.remaining} {t("remaining")}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("All applicants for one job use one monthly screening allowance. Resets")}{" "}
                    {new Date(subscriptionAccess.usage.resetsAt).toLocaleDateString()}.
                  </p>
                </>
              ) : (
                <p className="text-muted-foreground">{t("Loading subscription usage limits...")}</p>
              )}
            </div>

            <div className="card-elevated divide-y divide-border">
              {filteredApps.map((a) => (
                <div key={a.id} className="p-5 flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4 min-w-0 max-w-xl">
                    <Avatar className="h-12 w-12 rounded-xl ring-2 ring-primary/20">
                      <AvatarImage src={a.candidateAvatar} />
                      <AvatarFallback className="rounded-xl">{a.candidateName?.[0] || "C"}</AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <p className="font-semibold text-base">{a.candidateName}</p>
                        <Badge className="bg-primary/15 text-primary">{a.matchScore || 90}% {t("Match")}</Badge>
                        <Badge variant="outline">{t(a.status)}</Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {t("Applied for")} <strong className="text-foreground">{a.jobTitle}</strong> · {a.appliedDate}
                      </p>
                      {a.coverLetter && (
                        <p className="text-xs text-muted-foreground bg-muted/40 p-2.5 rounded-lg line-clamp-2 mt-1">
                          "{a.coverLetter}"
                        </p>
                      )}
                      {a.notes && (
                        <p className="text-xs text-primary font-medium">{t("Internal Note:")} {a.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setApplicationDetails(a)}>
                      {t("View application")}
                    </Button>
                    {a.candidateId ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link to={`/messages?userId=${a.candidateId}&with=${encodeURIComponent(a.candidateName || "Candidate")}`}>
                          <MessageSquare className="mr-1.5 h-3.5 w-3.5 text-primary" />{t("Message")}
                        </Link>
                      </Button>
                    ) : (
                      <Button variant="outline" size="sm" disabled title={t("Candidate messaging is unavailable because the account ID is missing.")}>
                        <MessageSquare className="mr-1.5 h-3.5 w-3.5 text-primary" />{t("Message")}
                      </Button>
                    )}
                    {a.resumeUrl && (
                      <Button variant="outline" size="sm" asChild>
                        <a href={a.resumeUrl} target="_blank" rel="noreferrer">
                          <FileText className="mr-1.5 h-3.5 w-3.5 text-primary" />{t("Resume")}
                        </a>
                      </Button>
                    )}
                    {subscriptionAccess?.plan === "free" &&
                    subscriptionAccess.features.resumeScreening === true &&
                    features.resumeScreening &&
                    subscriptionAccess.usage.resumeScreeningJobs.remaining === 0 &&
                    !subscriptionAccess.usage.resumeScreeningJobs.jobIds.includes(a.jobId) ? (
                      <VipUpgradeDialog
                        trigger={
                          <Button variant="outline" size="sm">
                            <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" />
                            {t("Upgrade for more AI screening")}
                          </Button>
                        }
                      />
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={
                          aiFeaturesLoading ||
                          !features.resumeScreening ||
                          !subscriptionAccess ||
                          !canScreenApplication(a) ||
                          screeningApplicationId === a.id
                        }
                        title={
                          aiFeaturesLoading
                            ? t("Loading AI settings.")
                            : !features.resumeScreening
                              ? t("Resume AI screening is off. Enable it in Admin > AI Control.")
                              : !subscriptionAccess
                                ? t("Loading subscription access.")
                                : !subscriptionAccess.features.resumeScreening
                                  ? t("AI resume screening is disabled for this plan.")
                                  : !canScreenApplication(a)
                                    ? t("Monthly AI screening job limit reached.")
                                    : !features.providerEnabled
                                      ? t("Click to check screening; the server will report if the AI provider needs configuration.")
                                      : !a.hasReadableResume
                                        ? t("Click to check screening; the server will report if resume text is unavailable.")
                                        : t("Compare the resume with this job's requirements.")
                        }
                        onClick={() => void screenApplication(a)}
                      >
                        {screeningApplicationId === a.id
                          ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                          : <Sparkles className="mr-1.5 h-3.5 w-3.5 text-primary" />}
                        {screeningApplicationId === a.id ? t("Screening...") : t("AI screen")}
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="default"
                      onClick={() => {
                        setStatusDialogApp(a);
                        setNewStatus(a.status === "Pending" ? "Reviewing" : "Interview");
                        setStatusNotes(a.notes || "");
                      }}
                    >
                      {t("Update Status")}
                    </Button>
                  </div>
                </div>
              ))}
              {filteredApps.length === 0 && (
                <div className="p-12 text-center text-muted-foreground">
                  {receivedApps.length === 0
                    ? t("No applications received yet.")
                    : t("No applications match your search and stage filters.")}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: AI CANDIDATE RANKING */}
        {activeTab === "candidates" && (
          <div className="space-y-4 animate-fade-in">
            <div className="card-elevated p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />{t("AI Candidate Matching & Ranking")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("Choose one of your job posts and a candidate pool, then click Rank to start.")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="w-56">
                  <Label className="text-xs text-muted-foreground">{t("Your job posts")}</Label>
                  <Select value={selectedRankJobId} onValueChange={(v) => {
                    setSelectedRankJobId(v);
                    setRankedCandidates([]);
                  }} disabled={rankingLoading || myEmployerJobs.length === 0}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder={t("Select your job")} />
                    </SelectTrigger>
                    <SelectContent>
                      {myEmployerJobs.map((j) => (
                        <SelectItem key={j.id} value={j.id}>
                          {j.title}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="w-44">
                  <Label className="text-xs text-muted-foreground">{t("Candidates to rank")}</Label>
                  <Select
                    value={rankingScope}
                    onValueChange={(v) => {
                      const scope = v === "applicants" ? "applicants" : "all";
                      setRankingScope(scope);
                      setRankedCandidates([]);
                    }}
                    disabled={rankingLoading}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{t("All candidates")}</SelectItem>
                      <SelectItem value="applicants">{t("Applicants only")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="w-32">
                  <Label className="text-xs text-muted-foreground">{t("Limit")}</Label>
                  <Select
                    value={String(rankingLimit)}
                    onValueChange={(v) => {
                      setRankingLimit(Number(v));
                      setRankedCandidates([]);
                    }}
                    disabled={rankingLoading}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="5">{t("Top")} 5</SelectItem>
                      <SelectItem value="10">{t("Top")} 10</SelectItem>
                      <SelectItem value="20">{t("Top")} 20</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="pt-4">
                  <Button
                    onClick={() => fetchCandidateRanking(selectedRankJobId, rankingLimit, rankingScope)}
                    disabled={rankingLoading || !selectedRankJobId}
                    size="sm"
                    className="glow-gold"
                  >
                    {rankingLoading && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                    {rankingLoading ? t("Ranking...") : t("Rank candidates")}
                  </Button>
                </div>
              </div>
            </div>

            <div className="card-elevated p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-sm">
                  {t("Top Ranked Matches for")} "{selectedRankJob?.title || t("Selected Job")}"
                </h3>
                {selectedRankJob?.skills.length > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {t("Required:")} {selectedRankJob.skills.join(", ")}
                  </p>
                )}
              </div>

              {rankingLoading && (
                <div className="p-12 text-center text-muted-foreground">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary mb-2" />
                  <p className="text-sm">{t("Evaluating candidates against job requirements...")}</p>
                </div>
              )}

              {!rankingLoading && rankedCandidates.length === 0 && (
                <div className="p-12 text-center text-muted-foreground">
                  <p className="text-sm">
                    {myEmployerJobs.length === 0
                      ? t("You have no job posts to rank candidates for yet.")
                      : rankingScope === "applicants"
                        ? t("No applicants with candidate profiles were found for this job.")
                        : t("No results to display. Choose a job and candidate pool, then click Rank candidates.")}
                  </p>
                </div>
              )}

              {!rankingLoading && rankedCandidates.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {rankedCandidates.map((c) => {
                    const candidateName = c.candidateName || "Candidate";
                    const avatar = c.candidateAvatar || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(candidateName)}`;
                    return (
                      <div key={c.candidateId} className="card-elevated p-4 border border-border/70 space-y-3">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <Avatar className="h-10 w-10">
                              <AvatarImage src={avatar} />
                              <AvatarFallback>{candidateName[0] || "C"}</AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-semibold text-sm">{candidateName}</p>
                              <p className="text-xs text-muted-foreground">{c.candidateRole || t("Candidate")}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="text-xl font-bold text-primary">{c.score}%</span>
                            <p className="text-[10px] uppercase text-muted-foreground">{t("Match")}</p>
                          </div>
                        </div>

                        {c.explanation && (
                          <div className="text-xs text-muted-foreground bg-muted/30 p-2.5 rounded-lg border border-border/50">
                            <p className="font-medium text-foreground">{c.explanation}</p>
                          </div>
                        )}

                        {c.matchedSkills && c.matchedSkills.length > 0 && (
                          <div>
                            <p className="text-[10px] font-semibold uppercase text-emerald-500">
                              {t("Matching skills")} ({c.matchedSkills.length}):
                            </p>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {c.matchedSkills.map((s) => (
                                <Badge key={s} variant="secondary" className="text-[10px] bg-emerald-500/10 text-emerald-500">
                                  <Check className="mr-1 h-2.5 w-2.5" />{s}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        {c.missingSkills && c.missingSkills.length > 0 && (
                          <div>
                            <p className="text-[10px] font-semibold uppercase text-amber-500">
                              {t("Skill gaps")} ({c.missingSkills.length}):
                            </p>
                            <div className="flex flex-wrap gap-1 mt-1">
                              {c.missingSkills.map((s) => (
                                <Badge key={s} variant="outline" className="text-[10px] text-muted-foreground border-dashed">
                                  <X className="mr-1 h-2.5 w-2.5 text-amber-500" />{s}
                                </Badge>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-border/50">
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs"
                            asChild
                          >
                            <Link to={`/messages?userId=${c.candidateId || ""}&with=${encodeURIComponent(candidateName)}`}>
                              <MessageSquare className="mr-1.5 h-3.5 w-3.5 text-primary" />{t("Message")}
                            </Link>
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-xs"
                            asChild
                          >
                            <Link to={`/profile/${c.candidateId}`}>{t("View Profile")}</Link>
                          </Button>
                          <Button
                            size="sm"
                            className="text-xs"
                            asChild
                          >
                            <Link to={`/messages?userId=${c.candidateId}&with=${encodeURIComponent(candidateName)}`}>
                              {t("Invite to Interview")}
                            </Link>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: AD CAMPAIGNS */}
        {activeTab === "ads" && (
          <AdvertisementManager isAdmin={false} />
        )}

      </div>

      {/* Application Details Dialog */}
      <Dialog open={!!applicationDetails} onOpenChange={(open) => !open && setApplicationDetails(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Application from")} {applicationDetails?.candidateName}</DialogTitle>
            <DialogDescription>
              {applicationDetails?.jobTitle} · {applicationDetails?.appliedDate}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>{t("Application description")}</Label>
              <p className="mt-1 whitespace-pre-wrap rounded-lg bg-muted/40 p-3 text-sm">
                {applicationDetails?.coverLetter || t("No description was submitted.")}
              </p>
            </div>
            {applicationDetails?.resumeUrl && (
              <Button variant="outline" asChild>
                <a href={applicationDetails.resumeUrl} target="_blank" rel="noopener noreferrer">
                  <FileText className="mr-2 h-4 w-4 text-primary" />{t("View resume")}
                </a>
              </Button>
            )}
            {applicationDetails?.aiScreening?.processedAt && (
              <section className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
                <p className="font-semibold text-sm">
                  {t("AI screening:")} {applicationDetails.aiScreening.score ?? 0}%
                </p>
                <p className="text-sm text-muted-foreground">
                  {applicationDetails.aiScreening.summary}
                </p>
                <p className="text-xs text-muted-foreground">
                  {t("Decision support only; this result is not a hiring recommendation.")}
                </p>
              </section>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApplicationDetails(null)}>{t("Close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Update Application Status Dialog */}
      <Dialog open={!!statusDialogApp} onOpenChange={(v) => !v && setStatusDialogApp(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Update Status for")} {statusDialogApp?.candidateName}</DialogTitle>
            <DialogDescription>
              {t("Job:")} {statusDialogApp?.jobTitle}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <Label>{t("Application Stage")}</Label>
              <Select value={newStatus} onValueChange={(v) => {
                if (isApplicationStatus(v)) setNewStatus(v);
              }}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Reviewing">{t("Reviewing")}</SelectItem>
                  <SelectItem value="Interview">{t("Schedule Interview")}</SelectItem>
                  <SelectItem value="Accepted">{t("Accept & Extend Offer")}</SelectItem>
                  <SelectItem value="Rejected">{t("Decline Application")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t("Notes for Candidate / Internal Log")}</Label>
              <Textarea
                rows={3}
                placeholder={t("e.g. Completed round 1 screening. Technical interview scheduled for Friday.")}
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setStatusDialogApp(null)}>
              {t("Cancel")}
            </Button>
            <Button onClick={handleStatusSubmit}>{t("Save Status")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create Ad Campaign Dialog */}
      <CreateAdDialog
        open={adModalOpen}
        onOpenChange={setAdModalOpen}
        isAdmin={false}
        onCreated={() => setActiveTab("ads")}
      />

    </AppLayout>
  );
};

const KPI = ({ icon, label, value, trend }: { icon: React.ReactNode; label: string; value: string; trend: string }) => (
  <div className="card-elevated p-5">
    <div className="flex items-center justify-between">
      <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary">{icon}</div>
      <Badge variant="secondary" className="bg-success/15 text-success">{trend}</Badge>
    </div>
    <p className="mt-3 text-2xl font-bold">{value}</p>
    <p className="text-xs text-muted-foreground">{label}</p>
  </div>
);

export default Employer;
