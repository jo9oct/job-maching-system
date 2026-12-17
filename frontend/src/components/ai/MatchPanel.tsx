import { useState } from "react";
import { Sparkles, Loader2, Check, X, RefreshCw, Copy, FileCheck2, Lightbulb, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useApp } from "@/store/AppStore";
import { localMatch } from "@/lib/ai";
import { tokenStorage } from "@/lib/authApi";
import { recommendationApi, type JobMatchItem, type TailorJobResult } from "@/lib/recommendationApi";
import type { Job } from "@/lib/mockData";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";
import { getErrorMessage } from "@/lib/errorMessage";

type OutputState = {
  kind: "resume" | "standout";
  title: string;
  summary: string;
  bulletSuggestions: string[];
  keywordsToInclude: string[];
  text: string;
  usedAi: boolean;
};

export const MatchPanel = ({ job }: { job: Job }) => {
  const t = useT();
  const { candidate, updateCandidate, role, isVip } = useApp();
  const [match, setMatch] = useState<JobMatchItem | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [output, setOutput] = useState<OutputState | null>(null);
  const [copied, setCopied] = useState(false);
  const [applyingBio, setApplyingBio] = useState(false);

  // Input field for what-if skills simulation
  const [extraSkillsInput, setExtraSkillsInput] = useState("");

  const buildLocalMatchItem = (activeSkills: string[]): JobMatchItem => {
    const local = localMatch({ ...candidate, skills: activeSkills }, job);
    return {
      jobId: job.id,
      title: job.title,
      score: local.score,
      confidence: candidate.skills.length > 0 ? 84 : 70,
      matchedSkills: local.matched,
      missingSkills: local.missing,
      matchingFactors: local.reasons,
      gaps: local.missing.length > 0 ? [`Missing required skills: ${local.missing.join(", ")}`] : [],
      explanation:
        local.reasons.join(" ") ||
        `Matches ${local.matched.length} of ${job.skills.length} listed skills.`,
    };
  };

  const showDetails = async (customSkills?: string[]) => {
    setLoading("details");
    const activeSkills =
      customSkills && customSkills.length > 0 ? customSkills : candidate.skills;

    try {
      const canCallBackend = Boolean(tokenStorage.get()) && /^[a-f\d]{24}$/i.test(job.id);
      if (canCallBackend) {
        const res = await recommendationApi.getJobMatch(job.id, {
          skills: activeSkills,
        });
        if (res) {
          setMatch(res);
          return;
        }
      }
      setMatch(buildLocalMatchItem(activeSkills));
    } catch {
      setMatch(buildLocalMatchItem(activeSkills));
    } finally {
      setLoading(null);
    }
  };

  const handleSimulateSkills = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!extraSkillsInput.trim()) {
      toast.info(t("Enter one or more comma-separated skills to simulate."));
      return;
    }
    const added = extraSkillsInput
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const combined = Array.from(new Set([...candidate.skills, ...added]));
    await showDetails(combined);
    toast.success(`${t("Recalculated AI fit with")} +${added.length} ${t(added.length > 1 ? "simulated skills!" : "simulated skill!")}`);
  };

  const run = async (kind: "resume" | "standout") => {
    setLoading(kind);
    setCopied(false);
    try {
      const canCallBackend = Boolean(tokenStorage.get()) && /^[a-f\d]{24}$/i.test(job.id);
      if (!canCallBackend) {
        throw new Error(t("Sign in and open a published job to use Pro resume guidance."));
      }

      const res: TailorJobResult = await recommendationApi.tailorForJob(job.id, {
        mode: kind,
        skills: candidate.skills,
      });
      setOutput({
        kind,
        title: res.title || t(kind === "resume" ? "Tailored resume summary" : "How to stand out"),
        summary: res.summary,
        bulletSuggestions: res.bulletSuggestions || [],
        keywordsToInclude: res.keywordsToInclude || [],
        text: res.text,
        usedAi: Boolean(res.usedAi),
      });
    } catch (e) {
      toast.error(getErrorMessage(e, t("Could not generate Pro resume guidance.")));
    } finally {
      setLoading(null);
    }
  };

  const handleCopyOutput = async () => {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(
        output.kind === "resume" ? output.summary : output.text
      );
      setCopied(true);
      toast.success(
        output.kind === "resume"
          ? t("Tailored summary copied to clipboard!")
          : t("Stand-out tips copied to clipboard!")
      );
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error(t("Could not copy to clipboard."));
    }
  };

  const handleApplyToBio = async () => {
    if (!output || output.kind !== "resume") return;
    setApplyingBio(true);
    try {
      await updateCandidate({ bio: output.summary });
      toast.success(t("Saved tailored summary to your profile bio!"));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to update profile summary.")));
    } finally {
      setApplyingBio(false);
    }
  };

  const normalizedCandidateSkills = new Set(candidate.skills.map((s) => s.toLowerCase()));

  return (
    <div className="card-elevated overflow-hidden">
      <div className="bg-[var(--gradient-hero)] p-5">
        <h2 className="text-lg font-bold">{t("How your profile and resume fit this job")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {isVip
            ? t("Review your match details and use Pro AI to tailor your resume for this role.")
            : t("Review basic match details for this role. Upgrade to Pro for AI resume guidance and optimization.")}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant={match ? "default" : "outline"}
            size="sm"
            onClick={() => showDetails()}
            disabled={loading === "details"}
          >
            {loading === "details" ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="mr-1.5 h-4 w-4" />
            )}
            {t("Show match details")}
          </Button>
          {isVip ? (
            <>
              <Button
                variant={output?.kind === "resume" ? "default" : "outline"}
                size="sm"
                onClick={() => run("resume")}
                disabled={loading === "resume"}
              >
                {loading === "resume" ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <FileCheck2 className="mr-1.5 h-4 w-4" />
                )}
                {t("Tailor my resume")}
              </Button>
              <Button
                variant={output?.kind === "standout" ? "default" : "outline"}
                size="sm"
                onClick={() => run("standout")}
                disabled={loading === "standout"}
              >
                {loading === "standout" ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Lightbulb className="mr-1.5 h-4 w-4" />
                )}
                {t("Help me stand out")}
              </Button>
            </>
          ) : (
            <VipUpgradeDialog
              trigger={
                <Button size="sm" variant="outline">
                  <FileCheck2 className="mr-1.5 h-4 w-4" />
                  {t("Unlock Pro resume guidance")}
                </Button>
              }
            />
          )}
        </div>
      </div>

      {match && (
        <div className="space-y-4 p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {t("Match Breakdown")}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground"
              onClick={() => setMatch(null)}
            >
              {t("Hide")}
            </Button>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-sm">
              <span className="font-semibold flex items-center gap-1.5">
                {t("AI Match Score")}
                <Badge variant="outline" className="text-[10px] py-0">
                  {match.confidence}% {t("Confidence")}
                </Badge>
              </span>
              <span className="font-bold text-primary text-base">{match.score}%</span>
            </div>
            <Progress value={match.score} className="h-2" />
          </div>

          {match.explanation && (
            <div className="rounded-lg bg-primary/5 p-3 border border-primary/20 text-xs leading-relaxed">
              <p className="font-semibold uppercase tracking-wider text-primary text-[10px]">{t("AI Assessment")}</p>
              <p className="mt-1 text-foreground">{match.explanation}</p>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-emerald-500">
                {t("Matched skills")} ({match.matchedSkills.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {match.matchedSkills.length ? (
                  match.matchedSkills.map((s) => (
                    <Badge key={s} className="bg-emerald-500/15 text-emerald-500">
                      <Check className="mr-1 h-3 w-3" />
                      {s}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">{t("None yet")}</span>
                )}
              </div>
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-500">
                {t("Skill gaps")} ({match.missingSkills.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {match.missingSkills.length ? (
                  match.missingSkills.map((s) => (
                    <Badge key={s} variant="secondary" className="text-muted-foreground">
                      <X className="mr-1 h-3 w-3" />
                      {s}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">{t("No gaps")}</span>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Skill Simulation Input */}
          <form onSubmit={handleSimulateSkills} className="pt-2 border-t border-border">
            <Label className="text-xs text-muted-foreground">
              {t("Simulate Skills Fit: Enter additional skills to see how your AI match score improves")}
            </Label>
            <div className="flex gap-2 mt-1.5">
              <Input
                placeholder={t("e.g. AWS, Docker, GraphQL, Kubernetes")}
                value={extraSkillsInput}
                onChange={(e) => setExtraSkillsInput(e.target.value)}
                className="text-xs h-9"
              />
              <Button type="submit" size="sm" variant="outline" className="text-xs shrink-0" disabled={loading === "details"}>
                <RefreshCw className={`mr-1.5 h-3 w-3 text-primary ${loading === "details" ? "animate-spin" : ""}`} />
                {t("Simulate")}
              </Button>
            </div>
          </form>

          {match.matchingFactors && match.matchingFactors.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {t("Matching Factors")}
              </p>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                {match.matchingFactors.map((r, i) => (
                  <li key={i} className="flex gap-2">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                    {r}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {match.gaps && match.gaps.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-500">
                {t("Areas to Strengthen")}
              </p>
              <ul className="space-y-1.5 text-sm text-muted-foreground">
                {match.gaps.map((g, i) => (
                  <li key={i} className="flex gap-2">
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                    {g}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {output && (
        <div className="border-t border-border p-5 space-y-4 animate-fade-in">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {output.kind === "resume" ? (
                <FileCheck2 className="h-4 w-4 text-primary" />
              ) : (
                <Lightbulb className="h-4 w-4 text-primary" />
              )}
              <p className="text-sm font-semibold">{output.title}</p>
              <Badge variant="outline" className="text-[10px]">
                {t(output.usedAi ? "AI Generated" : "Profile Tailored")}
              </Badge>
            </div>
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={handleCopyOutput}>
                {copied ? <Check className="mr-1 h-3 w-3 text-emerald-500" /> : <Copy className="mr-1 h-3 w-3" />}
                {t(copied ? "Copied" : output.kind === "resume" ? "Copy summary" : "Copy tips")}
              </Button>
              {output.kind === "resume" && role === "user" && (
                <Button
                  size="sm"
                  variant="default"
                  className="h-7 text-xs"
                  disabled={applyingBio}
                  onClick={handleApplyToBio}
                >
                  {applyingBio && <Loader2 className="mr-1 h-3 w-3 animate-spin" />}
                  {t("Save to Profile Bio")}
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => setOutput(null)}
              >
                {t("Close")}
              </Button>
            </div>
          </div>

          {output.kind === "resume" ? (
            <div className="space-y-3">
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3.5 text-sm leading-relaxed text-foreground">
                <p className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {t("Recommended Summary")}
                </p>
                <p className="whitespace-pre-wrap">{output.summary}</p>
              </div>

              {output.bulletSuggestions.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Resume Framing Tips")}
                  </p>
                  <ul className="space-y-1.5 text-sm text-muted-foreground">
                    {output.bulletSuggestions.map((item, idx) => (
                      <li key={idx} className="flex gap-2">
                        <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-bold text-primary">
                          {idx + 1}
                        </span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {output.keywordsToInclude.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {t("Priority Keywords for ATS")}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {output.keywordsToInclude.map((kw) => {
                      const hasKw = normalizedCandidateSkills.has(kw.toLowerCase());
                      return (
                        <Badge
                          key={kw}
                          variant={hasKw ? "default" : "outline"}
                          className={
                            hasKw
                              ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                              : "text-muted-foreground"
                          }
                        >
                          {hasKw && <Check className="mr-1 h-3 w-3" />}
                          {kw}
                        </Badge>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {output.bulletSuggestions.length > 0 ? (
                <ul className="space-y-2.5">
                  {output.bulletSuggestions.map((tip, idx) => (
                    <li
                      key={idx}
                      className="flex gap-3 rounded-lg border border-border/70 bg-muted/20 p-3 text-sm leading-relaxed text-foreground"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-bold text-primary">
                        {idx + 1}
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {output.text}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
