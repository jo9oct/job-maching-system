import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Filter, Search, SlidersHorizontal, Briefcase, ShieldCheck, RefreshCw } from "lucide-react";
import { PublicOrAppLayout } from "@/components/layout/PublicOrAppLayout";
import { JobCard } from "@/components/jobs/JobCard";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Checkbox } from "@/components/ui/checkbox";
import { useApp } from "@/store/AppStore";
import { AdSlot } from "@/components/ads/AdSlot";
import { AiRecommendationsDialog } from "@/components/jobs/AiRecommendationsDialog";
import { jobApi, mapEmploymentTypeToBackend } from "@/lib/jobApi";
import type { Job } from "@/lib/mockData";
import { useT } from "@/lib/language";
import { tokenStorage } from "@/lib/authApi";

const filters = ["All", "Remote", "Full-time", "Internship", "Part-time"];
const JOBS_PER_PAGE = 10;

const Jobs = () => {
  const t = useT();
  const { role } = useApp();
  const isPublic = !tokenStorage.get();
  const isJobSeeker = !isPublic && role === "user";
  const [searchParams] = useSearchParams();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalJobs, setTotalJobs] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [active, setActive] = useState("All");
  const [query, setQuery] = useState("");
  const [locationQuery, setLocationQuery] = useState("");
  const [minMatch, setMinMatch] = useState([0]);
  const [skillFilters, setSkillFilters] = useState<string[]>([]);
  const allSkills = useMemo(() => Array.from(new Set(jobs.flatMap((j) => j.skills))).slice(0, 10), [jobs]);

  useEffect(() => {
    const employmentType = searchParams.get("employmentType");
    const workMode = searchParams.get("workMode");
    setActive(employmentType || (workMode === "remote" ? "Remote" : "All"));
    setQuery(searchParams.get("q") || "");
    setLocationQuery(searchParams.get("location") || "");
    setMinMatch([0]);
    setSkillFilters([]);
    setPage(1);
  }, [searchParams]);

  useEffect(() => {
    let activeRequest = true;
    const timer = window.setTimeout(async () => {
      setJobsLoading(true);
      setJobsError(null);
      try {
        const result = await jobApi.searchJobs({
          page,
          limit: JOBS_PER_PAGE,
          keyword: query.trim() || undefined,
          location: locationQuery.trim() || undefined,
          employmentType: active !== "All" && active !== "Remote"
            ? mapEmploymentTypeToBackend(active)
            : undefined,
          workMode: active === "Remote" ? "remote" : undefined,
          skills: skillFilters.length ? skillFilters.join(",") : undefined,
        });
        if (!activeRequest) return;
        setJobs(result.jobs);
        setTotalPages(Math.max(1, result.meta?.totalPages || 1));
        setTotalJobs(result.meta?.total ?? result.jobs.length);
      } catch (error) {
        if (!activeRequest) return;
        setJobsError(error instanceof Error ? error.message : "Unable to load jobs.");
        setJobs([]);
      } finally {
        if (activeRequest) setJobsLoading(false);
      }
    }, 250);
    return () => {
      activeRequest = false;
      window.clearTimeout(timer);
    };
  }, [page, active, query, locationQuery, skillFilters, reloadKey]);

  const filtered = jobs
    .filter((j) => !isJobSeeker || j.match >= minMatch[0]);

  const toggleSkill = (skill: string) => {
    setPage(1);
    setSkillFilters((previous) =>
      previous.includes(skill)
        ? previous.filter((item) => item !== skill)
        : [...previous, skill]
    );
  };

  const pageNumbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => Math.max(1, Math.min(page - 2, totalPages - 4)) + index
  );

  return (
    <PublicOrAppLayout
      isPublic={isPublic}
      title="Find Jobs | GoldHire"
      description="Search public GoldHire job listings by title, location, employment type, and skills."
      rightVariant="jobs"
    >
      <div className="space-y-4">
        {!isPublic && role === "employer" && (
          <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/20 text-primary shrink-0">
                <Briefcase className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-sm">{t("Employer Hiring Mode")}</p>
                <p className="text-xs text-muted-foreground">{t("Looking to hire? Post new vacancies and manage incoming candidates in your Employer Portal.")}</p>
              </div>
            </div>
            <Button size="sm" className="font-semibold glow-gold" asChild>
              <Link to="/employer">{t("Open Employer Portal")}</Link>
            </Button>
          </div>
        )}

        {!isPublic && role === "admin" && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3 animate-fade-in">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-lg bg-amber-500/20 text-amber-600 shrink-0">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="font-semibold text-sm">{t("Administrative Job Oversight")}</p>
                <p className="text-xs text-muted-foreground">{t("Review flagged listings, manage job statuses, or feature postings in the Admin Console.")}</p>
              </div>
            </div>
            <Button size="sm" variant="outline" className="border-amber-500/40 font-semibold" asChild>
              <Link to="/admin">{t("Moderate Jobs in Admin")}</Link>
            </Button>
          </div>
        )}

        <div className="card-elevated p-5">
          <h1 className="text-2xl font-bold">{t("Find your next opportunity")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t("Browse open job listings published by employers.")}</p>
          <div className="mt-4 flex gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder={t("Job title, company, or skill...")} className="h-11 rounded-full pl-9" />
            </div>
            {isJobSeeker && <AiRecommendationsDialog />}
            <Sheet>
              <SheetTrigger asChild>
                <Button size="lg" className="rounded-full font-semibold"><SlidersHorizontal className="mr-2 h-4 w-4" />{t("Filters")}</Button>
              </SheetTrigger>
              <SheetContent>
                <SheetHeader>
                  <SheetTitle>{t("Advanced filters")}</SheetTitle>
                  <SheetDescription>
                    {role === "employer" ? t("Narrow down listings by role requirements.") : t("Narrow down jobs by match score and skills.")}
                  </SheetDescription>
                </SheetHeader>
                <div className="space-y-6 py-6">
                    {isJobSeeker && <div>
                    <Label>{t("Minimum AI match:")} <span className="font-semibold text-primary">{minMatch[0]}%</span></Label>
                    <Slider value={minMatch} onValueChange={setMinMatch} max={100} step={5} className="mt-3" />
                    </div>}
                  <div>
                    <Label className="mb-3 block">{t("Skills")}</Label>
                    <div className="space-y-2">
                      {allSkills.map((s) => (
                        <label key={s} className="flex items-center gap-2 text-sm">
                          <Checkbox checked={skillFilters.includes(s)} onCheckedChange={() => toggleSkill(s)} />
                          {s}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
                <SheetFooter>
                  <Button variant="outline" onClick={() => { setMinMatch([0]); setSkillFilters([]); setPage(1); }}>{t("Reset")}</Button>
                </SheetFooter>
              </SheetContent>
            </Sheet>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {filters.map((f) => (
              <button
                key={f}
                onClick={() => { setActive(f); setPage(1); }}
                className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                  active === f ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {t(f)}
              </button>
            ))}
            {locationQuery && <Badge variant="outline">{t("Location:")} {locationQuery}</Badge>}
          </div>
        </div>

        <div className="flex items-center justify-between px-1">
          <p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{totalJobs}</span> {t("jobs match your filters · page")} {page} {t("of")} {totalPages}</p>
          <Badge variant="secondary" className="bg-primary/15 text-primary"><Filter className="mr-1 h-3 w-3" />{t("Database listings")}</Badge>
        </div>

        <div className="space-y-3">
          {jobsLoading ? (
            <div className="card-elevated p-12 text-center text-muted-foreground">{t("Loading jobs...")}</div>
          ) : jobsError ? (
            <div role="alert" className="card-elevated space-y-3 p-8 text-center">
              <p className="text-sm text-destructive">{jobsError}</p>
              <Button variant="outline" onClick={() => setReloadKey((key) => key + 1)}>
                <RefreshCw className="mr-2 h-4 w-4" />{t("Retry")}
              </Button>
            </div>
          ) : filtered.length > 0 ? filtered.map((j, index) => (
            <Fragment key={j.id}>
              {index === Math.floor(filtered.length / 2) && <AdSlot compact placement="jobs" />}
              <div>
                <JobCard job={j} />
              </div>
            </Fragment>
          )) : (
            <div className="card-elevated p-12 text-center text-muted-foreground">
              {jobs.length === 0 && totalJobs === 0 ? t("No open jobs are currently available.") : t("No jobs on this page match your filters.")}
            </div>
          )}
        </div>
        {!jobsLoading && !jobsError && totalPages > 1 && (
          <nav aria-label={t("Job listing pages")} className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>
              {t("Previous")}
            </Button>
            {pageNumbers.map((pageNumber) => (
              <Button
                key={pageNumber}
                variant={pageNumber === page ? "default" : "outline"}
                size="icon"
                aria-current={pageNumber === page ? "page" : undefined}
                aria-label={`${t("Go to page")} ${pageNumber}`}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </Button>
            ))}
            <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>
              {t("Next")}
            </Button>
          </nav>
        )}
      </div>
    </PublicOrAppLayout>
  );
};

export default Jobs;
