import { useState } from "react";
import { Sparkles, Loader2, Check, X, ArrowRight, Sliders, Briefcase } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApp } from "@/store/AppStore";
import { recommendationApi, type JobMatchItem } from "@/lib/recommendationApi";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { getErrorMessage } from "@/lib/errorMessage";

export const AiRecommendationsDialog = ({ trigger }: { trigger?: React.ReactNode }) => {
  const t = useT();
  const { candidate, jobs } = useApp();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [matches, setMatches] = useState<JobMatchItem[]>([]);

  // Input fields for recommendations
  const [skillsInput, setSkillsInput] = useState(candidate.skills.slice(0, 6).join(", "));
  const [workMode, setWorkMode] = useState<string>("all");
  const [experienceLevel, setExperienceLevel] = useState<string>("all");
  const [limit, setLimit] = useState<number>(10);

  const handleGenerate = async () => {
    setLoading(true);
    try {
      const skillsArray = skillsInput
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);

      // Call live backend recommendations endpoint
      const result = await recommendationApi.getJobMatches({
        limit,
        skills: skillsArray.length > 0 ? skillsArray : undefined,
        workMode: workMode !== "all" ? workMode : undefined,
        experienceLevel: experienceLevel !== "all" ? experienceLevel : undefined,
      });

      setMatches(result);
      if (result.length > 0) {
        toast.success(`${t("Found")} ${result.length} ${t("AI-matched jobs!")}`);
        // Also persist to backend recommendations history
        recommendationApi
          .generateRecommendations({
            limit,
            skills: skillsArray,
          })
          .catch(() => {});
      } else {
        toast.info(t("No matching jobs found with current criteria."));
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to generate recommendations.")));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" className="border-primary/40 text-primary hover:bg-primary/10">
            <Sparkles className="mr-2 h-4 w-4" />{t("AI Recommendations")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-primary/15 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <DialogTitle className="text-xl">{t("AI Job Recommendations & Matching")}</DialogTitle>
              <DialogDescription>
                {t("Tune your skills and career preferences to generate real-time AI job matches.")}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* INPUT FIELDS SECTION */}
        <div className="card-elevated p-4 space-y-3 bg-muted/20 border border-border">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Sliders className="h-3.5 w-3.5" />{t("Match Parameters")}
          </div>

          <div>
            <Label className="text-xs">{t("Target / Profile Skills (comma-separated)")}</Label>
            <Input
              value={skillsInput}
              onChange={(e) => setSkillsInput(e.target.value)}
              placeholder={t("e.g. React, TypeScript, Node.js, Tailwind, Docker")}
              className="mt-1 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <Label className="text-xs">{t("Work Mode")}</Label>
              <Select value={workMode} onValueChange={setWorkMode}>
                <SelectTrigger className="mt-1 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("Any Work Mode")}</SelectItem>
                  <SelectItem value="remote">{t("Remote")}</SelectItem>
                  <SelectItem value="hybrid">{t("Hybrid")}</SelectItem>
                  <SelectItem value="onsite">{t("On-site")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">{t("Seniority Level")}</Label>
              <Select value={experienceLevel} onValueChange={setExperienceLevel}>
                <SelectTrigger className="mt-1 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("Any Level")}</SelectItem>
                  <SelectItem value="junior">{t("Junior")}</SelectItem>
                  <SelectItem value="mid">{t("Mid-level")}</SelectItem>
                  <SelectItem value="senior">{t("Senior")}</SelectItem>
                  <SelectItem value="lead">{t("Lead")}</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">{t("Max Recommendations")}</Label>
              <Select
                value={String(limit)}
                onValueChange={(v) => setLimit(Number(v))}
              >
                <SelectTrigger className="mt-1 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="5">{t("Top 5 matches")}</SelectItem>
                  <SelectItem value="10">{t("Top 10 matches")}</SelectItem>
                  <SelectItem value="20">{t("Top 20 matches")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full mt-2 glow-gold"
          >
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {loading ? t("Analyzing & Matching Open Jobs...") : t("Generate AI Job Matches")}
          </Button>
        </div>

        {/* OUTPUT DISPLAY SECTION */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold flex items-center gap-1.5">
              <Briefcase className="h-4 w-4 text-primary" />
              {t("Recommendation Results")} ({matches.length})
            </h3>
            {matches.length > 0 && (
              <Badge variant="secondary" className="bg-primary/10 text-primary text-xs">
                {t("Algorithm: Hybrid Skill & Role Overlap")}
              </Badge>
            )}
          </div>

          {matches.length === 0 && !loading && (
            <div className="card-elevated p-8 text-center text-muted-foreground border-dashed">
              <Sparkles className="mx-auto h-8 w-8 text-muted-foreground/50 mb-2" />
              <p className="text-sm">{t("No recommendations generated yet.")}</p>
              <p className="text-xs mt-1">{t('Adjust your skills above and click "Generate AI Job Matches".')}</p>
            </div>
          )}

          {matches.map((m) => {
            const correspondingJob = jobs.find((j) => j.id === m.jobId);
            return (
              <div
                key={m.jobId}
                className="card-elevated p-4 border border-border/70 hover:border-primary/50 transition space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/jobs/${m.jobId}`}
                      onClick={() => setOpen(false)}
                      className="font-semibold text-base hover:text-primary transition flex items-center gap-1.5"
                    >
                      {m.title || correspondingJob?.title || t("Job Listing")}
                      <ArrowRight className="h-3.5 w-3.5 opacity-50" />
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {correspondingJob?.company || "Acme Technologies"} · {correspondingJob?.location || "Remote"}
                    </p>
                  </div>
                  <div className="text-right">
                    <Badge
                      className={`${
                        m.score >= 80
                          ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/20"
                          : m.score >= 50
                          ? "bg-primary/15 text-primary border-primary/20"
                          : "bg-muted text-muted-foreground"
                      } font-bold text-sm px-2.5 py-0.5`}
                    >
                      {m.score}% {t("Match")}
                    </Badge>
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {m.confidence}% {t("Confidence")}
                    </p>
                  </div>
                </div>

                <Progress value={m.score} className="h-1.5" />

                <div className="text-xs text-muted-foreground bg-muted/30 p-2.5 rounded-lg border border-border/50">
                  <p className="font-medium text-foreground">{m.explanation}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-[10px] font-semibold uppercase text-emerald-500 block mb-1">
                      {t("Matched Skills")} ({m.matchedSkills.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {m.matchedSkills.map((s) => (
                        <Badge
                          key={s}
                          variant="secondary"
                          className="bg-emerald-500/10 text-emerald-500 text-[10px] py-0 px-1.5"
                        >
                          <Check className="mr-1 h-2.5 w-2.5" />
                          {s}
                        </Badge>
                      ))}
                      {m.matchedSkills.length === 0 && (
                        <span className="text-muted-foreground text-[10px]">{t("None")}</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase text-amber-500 block mb-1">
                      {t("Skill Gaps")} ({m.missingSkills.length})
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {m.missingSkills.map((s) => (
                        <Badge
                          key={s}
                          variant="outline"
                          className="text-muted-foreground text-[10px] py-0 px-1.5 border-dashed"
                        >
                          <X className="mr-1 h-2.5 w-2.5 text-amber-500" />
                          {s}
                        </Badge>
                      ))}
                      {m.missingSkills.length === 0 && (
                        <span className="text-emerald-500 text-[10px]">{t("No missing skills!")}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end pt-1">
                  <Button
                    size="sm"
                    asChild
                    variant="outline"
                    className="text-xs"
                    onClick={() => setOpen(false)}
                  >
                    <Link to={`/jobs/${m.jobId}`}>{t("View & Apply")}</Link>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};
