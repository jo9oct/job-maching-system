import { useEffect, useRef, useState } from "react";
import { useParams, Link } from "react-router-dom";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Building2,
  Calendar,
  MapPin,
  Share2,
  Users,
  Sparkles,
  Briefcase,
  Factory,
  AlertTriangle,
  MessageSquare,
  ShieldCheck,
  ExternalLink,
} from "lucide-react";
import { PublicOrAppLayout } from "@/components/layout/PublicOrAppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MatchPanel } from "@/components/ai/MatchPanel";
import { JobAskAiPanel } from "@/components/ai/JobAskAiPanel";
import { ShareDialog } from "@/components/feed/ShareDialog";
import { JobApplicationDialog } from "@/components/jobs/JobApplicationDialog";
import { ReportContentDialog } from "@/components/reports/ReportContentDialog";
import { useApp } from "@/store/AppStore";
import { buildJobVector } from "@/lib/ai";
import { toast } from "sonner";
import { jobApi } from "@/lib/jobApi";
import type { Job } from "@/lib/mockData";
import { getApplicationDeadlineInfo } from "@/lib/jobDeadline";
import { useT } from "@/lib/language";
import { tokenStorage } from "@/lib/authApi";

const JobDetails = () => {
  const t = useT();
  const { id } = useParams();
  const { jobs, savedIds, appliedIds, toggleSave, role, authUserId } = useApp();
  const isPublic = !tokenStorage.get();
  const isJobSeeker = !isPublic && role === "user";
  const [liveJob, setLiveJob] = useState<Job | null>(null);
  const [loadingLive, setLoadingLive] = useState(false);
  const [jobLoadError, setJobLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    setLoadingLive(true);
    setLiveJob(null);
    setJobLoadError(null);
    jobApi.getJobById(id)
      .then(setLiveJob)
      .catch((error: unknown) => {
        setJobLoadError(
          error instanceof Error ? error.message : t("Unable to load this job.")
        );
      })
      .finally(() => {
        setLoadingLive(false);
      });
  }, [id, t]);

  const job = liveJob || (!isPublic ? jobs.find((item) => item.id === id) : null) || null;
  const saved = job ? savedIds.includes(job.id) : false;
  const applied = job ? appliedIds.includes(job.id) : false;
  const isEmployerJob = Boolean(job && role === "employer" && authUserId && job.employerId === authUserId);
  const applicationDeadline = job ? getApplicationDeadlineInfo(job.applicationDeadline) : null;

  const [askOpen, setAskOpen] = useState(false);
  const [askFocusTick, setAskFocusTick] = useState(0);
  const [shareOpen, setShareOpen] = useState(false);
  const rightColumnRef = useRef<HTMLDivElement>(null);

  const handleAskAiClick = () => {
    setAskOpen(true);
    setAskFocusTick((t) => t + 1);
    requestAnimationFrame(() => {
      rightColumnRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  };

  // Report dialog
  const [reportOpen, setReportOpen] = useState(false);

  if (!job) {
    return (
      <PublicOrAppLayout
        isPublic={isPublic}
        title="Job Details | GoldHire"
        description="Review a public GoldHire job listing, its requirements, and application details."
        right={false}
      >
        <div className="card-elevated space-y-3 p-8 text-center">
          <p className={jobLoadError ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
            {loadingLive ? t("Loading job...") : jobLoadError || t("Job not found.")}
          </p>
          <Button variant="outline" asChild>
            <Link to="/jobs"><ArrowLeft className="mr-2 h-4 w-4" />{t("Back to jobs")}</Link>
          </Button>
        </div>
      </PublicOrAppLayout>
    );
  }

  const vec = buildJobVector(job);
  const similar = jobs
    .filter((item) => item.id !== job.id)
    .map((item) => ({ item, overlap: item.skills.filter((skill) => job.skills.includes(skill)).length }))
    .sort((a, b) => b.overlap - a.overlap)
    .slice(0, 5)
    .map(({ item }) => item);

  return (
    <PublicOrAppLayout
      isPublic={isPublic}
      title={`${job.title} at ${job.company} | GoldHire`}
      description={`Review the ${job.title} job listing at ${job.company}, including requirements, location, and how to apply.`}
      right={false}
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Link to="/jobs" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
            <ArrowLeft className="h-4 w-4" />{t("Back to jobs")}
          </Link>

          <div className="card-elevated overflow-hidden">
            <div className="h-24 gold-gradient" />
            <div className="px-6 pb-6">
              <Avatar className="-mt-10 h-20 w-20 rounded-2xl ring-4 ring-card">
                <AvatarImage src={job.companyLogo} className="object-cover" />
                <AvatarFallback className="rounded-2xl text-xl">{job.company[0] || "?"}</AvatarFallback>
              </Avatar>
              <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold">{job.title}</h1>
                  <p className="text-base font-medium text-muted-foreground">{job.company}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.location}</span>
                    <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{job.posted}</span>
                    <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{job.applicants} {t("applicants")}</span>
                    <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{vec.experienceLevel}</span>
                    <span className="flex items-center gap-1"><Factory className="h-3.5 w-3.5" />{vec.industry}</span>
                  </div>
                </div>
                {isJobSeeker && job.match > 0 && (
                  <div className="text-right">
                    <div className="text-3xl font-bold text-primary">{job.match}%</div>
                    <p className="text-xs uppercase tracking-wide text-muted-foreground">{t("AI Match")}</p>
                  </div>
                )}
              </div>
              <div className="mt-5 flex flex-wrap gap-2">
                {!isPublic && role === "employer" && isEmployerJob ? (
                  <Button size="lg" className="font-semibold" asChild>
                    <Link to="/my-jobs">
                      <Briefcase className="mr-2 h-4 w-4" />{t("Manage My Jobs")}
                    </Link>
                  </Button>
                ) : !isPublic && role === "admin" ? (
                  <Button size="lg" className="font-semibold" asChild>
                    <Link to="/admin">
                      <ShieldCheck className="mr-2 h-4 w-4" />{t("Moderate in Admin Console")}
                    </Link>
                  </Button>
                ) : isJobSeeker ? (
                  <JobApplicationDialog
                    job={job}
                    applied={applied}
                    size="lg"
                    className="font-semibold glow-gold"
                  />
                ) : isPublic ? (
                  <Button size="lg" className="font-semibold glow-gold" asChild>
                    <Link to="/signup" state={{ from: { pathname: `/jobs/${job.id}` } }}>
                      {t("Sign up to apply")}
                    </Link>
                  </Button>
                ) : null}
                {isJobSeeker && (
                  <>
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => {
                        toggleSave(job.id);
                        toast.success(t(saved ? "Removed from saved" : "Saved"));
                      }}
                    >
                      {saved ? <BookmarkCheck className="mr-2 h-4 w-4 text-primary" /> : <Bookmark className="mr-2 h-4 w-4" />}
                      {t(saved ? "Saved" : "Save")}
                    </Button>
                    {job.employerId ? (
                      <Button size="lg" variant="ghost" asChild>
                        <Link to={`/messages?userId=${job.employerId}&with=${encodeURIComponent(job.company)}`}>
                          <MessageSquare className="mr-2 h-4 w-4 text-primary" />{t("Message Recruiter")}
                        </Link>
                      </Button>
                    ) : (
                      <Button size="lg" variant="ghost" disabled title={t("Recruiter messaging is unavailable for this listing.")}>
                        <MessageSquare className="mr-2 h-4 w-4 text-primary" />{t("Message Recruiter")}
                      </Button>
                    )}
                    <Button size="lg" variant="ghost" onClick={() => setShareOpen(true)}>
                      <Share2 className="mr-2 h-4 w-4" />{t("Share")}
                    </Button>
                    <Button size="lg" variant={askOpen ? "default" : "ghost"} onClick={handleAskAiClick}>
                      <Sparkles className={`mr-2 h-4 w-4 ${askOpen ? "" : "text-primary"}`} />{t("Ask AI")}
                    </Button>
                    <Button
                      size="lg"
                      variant="ghost"
                      className="text-muted-foreground hover:text-destructive"
                      onClick={() => setReportOpen(true)}
                    >
                      <AlertTriangle className="mr-2 h-4 w-4" />{t("Report")}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>

          {isJobSeeker && <MatchPanel job={job} />}

          <div className="card-elevated p-6">
            <h2 className="mb-3 text-lg font-semibold">{t("About the role")}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{job.description}</p>

            {job.skills.length > 0 && (
              <>
                <h3 className="mt-6 mb-2 text-sm font-semibold">{t("Required skills")}</h3>
                <div className="flex flex-wrap gap-1.5">
                  {job.skills.map((skill) => (
                    <Badge key={skill} variant="secondary" className="rounded-full bg-primary/10 text-primary">{skill}</Badge>
                  ))}
                </div>
              </>
            )}

            {job.requirements?.length ? (
              <>
                <h3 className="mt-6 mb-2 text-sm font-semibold">{t("Requirements")}</h3>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {job.requirements.map((requirement) => <li key={requirement}>{requirement}</li>)}
                </ul>
              </>
            ) : null}
            {job.responsibilities?.length ? (
              <>
                <h3 className="mt-6 mb-2 text-sm font-semibold">{t("Responsibilities")}</h3>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {job.responsibilities.map((responsibility) => <li key={responsibility}>{responsibility}</li>)}
                </ul>
              </>
            ) : null}
            {job.benefits?.length ? (
              <>
                <h3 className="mt-6 mb-2 text-sm font-semibold">{t("Benefits")}</h3>
                <ul className="list-inside list-disc space-y-1 text-sm text-muted-foreground">
                  {job.benefits.map((benefit) => <li key={benefit}>{benefit}</li>)}
                </ul>
              </>
            ) : null}
          </div>

          {(job.companyDescription || job.companyWebsite) && <div className="card-elevated p-6">
            <div className="flex items-center gap-3">
              <Building2 className="h-5 w-5 text-primary" />
              <h2 className="text-lg font-semibold">{t("About")} {job.company}</h2>
            </div>
            {job.companyDescription && <p className="mt-3 text-sm text-muted-foreground">{job.companyDescription}</p>}
            {job.companyWebsite && (
              <a href={job.companyWebsite} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1 text-sm text-primary hover:underline">
                {t("Company website")} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>}
        </div>

        <div ref={rightColumnRef} className="space-y-4">
          {isJobSeeker && askOpen && (
            <JobAskAiPanel
              key={job.id}
              job={job}
              focusSignal={askFocusTick}
              onClose={() => setAskOpen(false)}
            />
          )}

          <div className="card-elevated p-6">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("Job overview")}</h2>
            <div className="space-y-3 text-sm">
              <Row label={t("Employment type")} value={job.type} />
              <Row label={t("Work mode")} value={job.workMode || t("Not specified")} />
              <Row label={t("Location")} value={job.location} />
              <Row label={t("Salary")} value={job.salary} />
              <Row label={t("Experience")} value={job.experienceLevel || t("Not specified")} />
              <Row label={t("Industry")} value={job.industry || t("Not specified")} />
              <Row label={t("Applicants")} value={String(job.applicants)} />
              <Row
                label={t("Application deadline")}
                value={
                  applicationDeadline
                    ? `${applicationDeadline.expired ? t("Passed") : t("Apply by")} ${applicationDeadline.formatted}`
                    : t("Not specified")
                }
              />
            </div>
          </div>

          <div className="card-elevated p-6">
            <h2 className="mb-3 text-base font-semibold">{t("Similar jobs")}</h2>
            <div className="space-y-3">
              {similar.map((s) => (
                <Link to={`/jobs/${s.id}`} key={s.id} className="block rounded-lg p-2 transition hover:bg-muted/50">
                  <p className="font-medium text-sm">{s.title}</p>
                  <p className="text-xs text-muted-foreground">{s.company} · {s.location}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      {job && isJobSeeker && (
        <ReportContentDialog
          open={reportOpen}
          onOpenChange={setReportOpen}
          targetType="job"
          targetId={job.id}
          targetTitle={`${job.title} at ${job.company}`}
        />
      )}

      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} title={job.title} url={window.location.href} />
    </PublicOrAppLayout>
  );
};

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between border-b border-border/50 pb-2">
    <span className="text-muted-foreground">{label}</span>
    <span className="font-medium">{value}</span>
  </div>
);

export default JobDetails;
