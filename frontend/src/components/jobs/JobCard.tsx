import { Bookmark, BookmarkCheck, MapPin, MessageCircle, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import type { Job } from "@/lib/mockData";
import { cn } from "@/lib/utils";
import { JobApplicationDialog } from "./JobApplicationDialog";
import { useT } from "@/lib/language";
import { tokenStorage } from "@/lib/authApi";

export const JobCard = ({ job, compact = false }: { job: Job; compact?: boolean }) => {
  const t = useT();
  const { savedIds, appliedIds, toggleSave, role } = useApp();
  const authenticated = Boolean(tokenStorage.get());
  const isJobSeeker = authenticated && role === "user";
  const isVisitor = !authenticated;
  const saved = savedIds.includes(job.id);
  const applied = appliedIds.includes(job.id);

  const matchColor =
    job.match >= 90 ? "text-success" : job.match >= 75 ? "text-primary" : "text-muted-foreground";

  const onSave = () => {
    toggleSave(job.id);
    toast.success(t(saved ? "Removed from saved" : "Saved"), { description: job.title });
  };

  return (
    <article className="card-elevated hover-lift group relative p-5">
      <div className="flex gap-4">
        <Avatar className="h-12 w-12 rounded-xl">
          <AvatarImage src={job.companyLogo} className="object-cover" />
          <AvatarFallback className="rounded-xl">{job.company[0] || "?"}</AvatarFallback>
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <Link to={`/jobs/${job.id}`} className="line-clamp-1 font-semibold hover:text-primary">{job.title}</Link>
              <p className="text-sm text-muted-foreground">{job.company}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{job.location}</span>
                <span>·</span>
                <span>{job.type}</span>
                <span>·</span>
                <span className="text-foreground/80">{job.salary}</span>
              </div>
            </div>
            {isJobSeeker && job.match > 0 && <div className="shrink-0 text-right">
              <div className={cn("text-2xl font-bold leading-none", matchColor)}>{job.match}%</div>
              <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{t("AI Match")}</p>
            </div>}
          </div>

          {!compact && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {job.skills.slice(0, 4).map((s) => (
                <Badge key={s} variant="secondary" className="rounded-full bg-muted text-xs font-medium">{s}</Badge>
              ))}
            </div>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {isJobSeeker && (
              <JobApplicationDialog job={job} applied={applied} />
            )}
            {isVisitor && (
              <Button size="sm" asChild>
                <Link to="/signup" state={{ from: { pathname: `/jobs/${job.id}` } }}>
                  {t("Sign up to apply")}
                </Link>
              </Button>
            )}
            {isJobSeeker && (
              <>
                <Button size="sm" variant="outline" onClick={onSave}>
                  {saved ? <BookmarkCheck className="mr-1.5 h-3.5 w-3.5 text-primary" /> : <Bookmark className="mr-1.5 h-3.5 w-3.5" />}
                  {t(saved ? "Saved" : "Save")}
                </Button>
                {job.employerId ? (
                  <Button size="sm" variant="ghost" className="text-muted-foreground" asChild>
                    <Link to={`/messages?userId=${job.employerId}&with=${encodeURIComponent(job.company)}`}>
                      <MessageCircle className="mr-1.5 h-3.5 w-3.5" />{t("Message recruiter")}
                    </Link>
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" className="text-muted-foreground" disabled title={t("Recruiter account is not available for this listing.")}>
                    <MessageCircle className="mr-1.5 h-3.5 w-3.5" />{t("Message recruiter")}
                  </Button>
                )}
              </>
            )}
            <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground">
              <Users className="h-3 w-3" />{job.applicants} {t("applicants")} · {job.posted}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};
