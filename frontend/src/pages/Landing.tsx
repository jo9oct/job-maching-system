import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Briefcase, MapPin, Search, Sparkles, Target, Users } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { jobApi } from "@/lib/jobApi";
import type { Job } from "@/lib/mockData";
import { useT } from "@/lib/language";

const features = [
  { icon: Target, title: "Skill-first discovery", desc: "Explore public roles and find opportunities that match your skills." },
  { icon: Users, title: "Tools for both sides", desc: "Job seekers and employers get workflows designed for their needs." },
  { icon: Sparkles, title: "AI-assisted tools", desc: "Use matching and other AI features when enabled and included in your plan." },
  { icon: Briefcase, title: "Application tracking", desc: "Manage applications and follow hiring updates from your account." },
];

const Landing = () => {
  const t = useT();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [latestJobs, setLatestJobs] = useState<Job[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [reloadJobs, setReloadJobs] = useState(0);

  useEffect(() => {
    let active = true;
    setJobsLoading(true);
    setJobsError(null);
    jobApi.searchJobs({ limit: 3, sortBy: "createdAt", sortOrder: "desc" })
      .then(({ jobs }) => {
        if (active) setLatestJobs(jobs);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setLatestJobs([]);
        setJobsError(error instanceof Error ? error.message : t("Unable to load public jobs."));
      })
      .finally(() => {
        if (active) setJobsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadJobs, t]);

  const submitSearch = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = query.trim();
    navigate(value ? `/jobs?q=${encodeURIComponent(value)}` : "/jobs");
  };

  return (
    <PublicLayout
      title="GoldHire — Find Your Next Opportunity"
      description="Browse public jobs, connect with employers, and manage your career journey with GoldHire."
    >
      <section className="grid items-center gap-10 py-4 lg:grid-cols-2 lg:gap-14 lg:py-10">
        <div className="animate-fade-in">
          <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" />{t("Skill-first job matching")}
          </span>
          <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
            {t("Find work that fits")} <span className="text-gradient-gold">{t("your next step.")}</span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {t("GoldHire helps job seekers discover opportunities and employers connect with candidates. Browse public listings before creating an account.")}
          </p>
          <form onSubmit={submitSearch} className="mt-7 flex flex-col gap-2 rounded-2xl border border-border bg-card p-2 shadow-sm sm:flex-row">
            <label htmlFor="landing-job-search" className="sr-only">{t("Search jobs by title, company, or skill")}</label>
            <div className="relative min-w-0 flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="landing-job-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t("Job title, company, or skill")}
                className="h-11 border-0 pl-9 shadow-none focus-visible:ring-0"
              />
            </div>
            <Button type="submit" className="h-11 font-semibold">
              <Search className="mr-2 h-4 w-4" />{t("Find Jobs")}
            </Button>
          </form>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild size="lg" className="font-semibold">
              <Link to="/signup">{t("Create a free account")}<ArrowRight className="ml-2 h-4 w-4" /></Link>
            </Button>
            <Button asChild size="lg" variant="outline"><Link to="/login">{t("Login")}</Link></Button>
          </div>
        </div>

        <figure className="relative mx-auto w-full max-w-2xl">
          <div aria-hidden="true" className="absolute inset-[15%] rounded-full bg-primary/15 blur-3xl" />
          <img
            src="/goldhire-career-illustration.png"
            alt={t("Illustration of job matching, candidates, and career opportunities.")}
            className="relative aspect-[16/10] w-full object-contain drop-shadow-2xl"
          />
        </figure>
      </section>

      <section className="py-8 sm:py-12" aria-labelledby="public-features-title">
        <div className="mb-5">
          <h2 id="public-features-title" className="text-2xl font-bold">{t("A clearer path from search to hire")}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t("Explore the tools available to job seekers and employers.")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {features.map(({ icon: Icon, title, desc }) => (
            <article key={title} className="card-elevated hover-lift p-5">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary"><Icon className="h-5 w-5" /></div>
              <h3 className="mt-4 font-semibold">{t(title)}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t(desc)}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="py-8 sm:py-12" aria-labelledby="latest-jobs-title">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="latest-jobs-title" className="text-2xl font-bold">{t("Latest public jobs")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("Explore current published opportunities. Sign in is required to apply.")}</p>
          </div>
          <Button asChild variant="outline"><Link to="/jobs">{t("Browse all jobs")}<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </div>
        {jobsLoading ? (
          <div className="card-elevated p-8 text-center text-sm text-muted-foreground" role="status">{t("Loading public jobs...")}</div>
        ) : jobsError ? (
          <div className="card-elevated space-y-3 p-8 text-center" role="alert">
            <p className="text-sm text-destructive">{jobsError}</p>
            <Button variant="outline" onClick={() => setReloadJobs((key) => key + 1)}>{t("Try again")}</Button>
          </div>
        ) : latestJobs.length ? (
          <div className="grid gap-4 md:grid-cols-3">
            {latestJobs.map((job) => (
              <Link key={job.id} to={`/jobs/${job.id}`} className="card-elevated hover-lift block p-5 transition-colors hover:border-primary/40">
                <h3 className="line-clamp-2 font-semibold">{job.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{job.company}</p>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.location}</span>
                  <span>{job.type}</span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="card-elevated p-8 text-center text-sm text-muted-foreground">{t("No public job listings are available right now.")}</div>
        )}
      </section>

      <section className="rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:p-8">
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-xl font-bold">{t("Ready to take the next step?")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("Create an account to apply, build your profile, or recruit candidates.")}</p>
          </div>
          <Button asChild className="shrink-0 font-semibold"><Link to="/signup">{t("Sign Up")}<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
        </div>
      </section>
    </PublicLayout>
  );
};

export default Landing;
