import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Crown, Loader2, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";
import { subscriptionApi, type SubscriptionPlanItem } from "@/lib/subscriptionApi";
import { tokenStorage } from "@/lib/authApi";
import { useT } from "@/lib/language";

type BillingCycle = "monthly" | "yearly";

const freeBenefits = [
  "Essential account and profile tools",
  "Browse, search, and apply to public jobs",
  "Basic networking, community, messaging, and notifications",
  "View advertisements",
];

const proFeatureLabels: Record<string, string> = {
  advancedRecommendations: "Advanced job recommendations",
  detailedMatchAnalysis: "Detailed job match analysis",
  resumeGuidance: "AI resume guidance and optimization",
  resumeScreening: "AI resume screening",
  candidateRanking: "AI candidate ranking",
  candidateDiscovery: "Advanced candidate discovery",
  aiPostWriting: "AI-assisted job post writing",
  advertisingCampaigns: "Advertising campaign creation and management",
};

const formatPrice = (amount: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);

const PublicPricing = () => {
  const t = useT();
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const authenticated = Boolean(tokenStorage.get());

  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await subscriptionApi.getPlans();
      setPlans(response.data.plans);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("Could not load plan details."));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadPlans();
  }, [loadPlans]);

  const freePlan = useMemo(() => plans.find((plan) => plan.name.toLowerCase() === "free"), [plans]);
  const selectedProPlan = useMemo(
    () => plans.find((plan) => plan.name.toLowerCase() === "pro" && plan.billingCycle === cycle && plan.enabled !== false),
    [cycle, plans],
  );
  const proFeatures = Object.entries(selectedProPlan?.features || {})
    .filter(([key, enabled]) => enabled && proFeatureLabels[key])
    .map(([key]) => proFeatureLabels[key]);

  const freeLimits = freePlan?.limits;
  const proLimits = selectedProPlan?.limits;
  const planLink = authenticated ? "/settings" : "/signup";

  return (
    <PublicLayout
      title="Pricing and Plans | GoldHire"
      description="Compare GoldHire Free and Pro plans, prices, features, usage limits, and monthly reset rules."
    >
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto mb-8 max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">GoldHire</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{t("Plans for every stage")}</h1>
          <p className="mt-3 text-muted-foreground">
            {t("Start with essential tools, then choose Pro for higher limits and advanced AI features.")}
          </p>
        </div>

        {loading ? (
          <div className="card-elevated flex items-center justify-center gap-2 p-12 text-muted-foreground" role="status">
            <Loader2 className="h-5 w-5 animate-spin" />{t("Loading current plan configuration...")}
          </div>
        ) : error ? (
          <div className="card-elevated space-y-3 p-8 text-center" role="alert">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => void loadPlans()}>
              <RefreshCw className="mr-2 h-4 w-4" />{t("Retry")}
            </Button>
          </div>
        ) : !freePlan || !selectedProPlan ? (
          <div className="card-elevated p-8 text-center text-muted-foreground" role="status">
            {t("Plan pricing is not currently available. Please check back later.")}
          </div>
        ) : (
          <>
            <div className="mb-5 flex justify-center">
              <div className="inline-flex rounded-full border border-border bg-card p-1" role="group" aria-label={t("Pro billing cycle")}>
                {(["monthly", "yearly"] as const).map((value) => (
                  <Button
                    key={value}
                    type="button"
                    size="sm"
                    variant={cycle === value ? "default" : "ghost"}
                    className="rounded-full"
                    aria-pressed={cycle === value}
                    onClick={() => setCycle(value)}
                  >
                    {t(value === "monthly" ? "Monthly" : "Yearly")}
                  </Button>
                ))}
              </div>
            </div>

            <div className="grid items-stretch gap-5 lg:grid-cols-2">
              <section className="card-elevated flex flex-col p-6 sm:p-8">
                <div>
                  <Badge variant="outline">{t("Free")}</Badge>
                  <h2 className="mt-4 text-2xl font-bold">{t("Free")}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{t("Core tools to explore jobs and get started.")}</p>
                  <p className="mt-5 text-3xl font-bold">{formatPrice(freePlan.amount, freePlan.currency)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{t("No paid subscription required")}</p>
                </div>
                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {freeBenefits.map((benefit) => (
                    <li key={benefit} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t(benefit)}
                    </li>
                  ))}
                  {[
                    ["jobMatches", "Basic job matches"],
                    ["askAi", "Ask AI uses per calendar month"],
                    ["jobPosts", "Active job posts"],
                    ["resumeScreeningJobs", "AI screening jobs per calendar month"],
                    ["attachmentsPerPeriod", "Message attachments per calendar month"],
                    ["maxAttachmentSizeMb", "Maximum attachment size (MB)"],
                  ].map(([key, label]) => (
                    <li key={key} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {t(label)}: {freeLimits?.[key] ?? "—"}
                    </li>
                  ))}
                  <li className="flex gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    {t("Resume screening")}: {freePlan.features?.resumeScreening ? t("Included") : t("Not included")}
                  </li>
                </ul>
                <Button asChild variant="outline" className="mt-8 w-full">
                  <Link to={authenticated ? "/jobs" : "/signup"}>{t(authenticated ? "Browse jobs" : "Create a free account")}</Link>
                </Button>
              </section>

              <section className="card-elevated relative flex flex-col overflow-hidden border-primary/40 p-6 shadow-[var(--shadow-gold)] sm:p-8">
                <div aria-hidden="true" className="absolute inset-x-0 top-0 h-1 gold-gradient" />
                <div>
                  <Badge className="gap-1"><Crown className="h-3 w-3" />{t("Pro")}</Badge>
                  <h2 className="mt-4 text-2xl font-bold">{t("Pro")}</h2>
                  <p className="mt-2 text-sm text-muted-foreground">{t("More capacity and advanced tools for active job seekers and employers.")}</p>
                  <p className="mt-5 text-3xl font-bold">
                    {formatPrice(selectedProPlan.amount, selectedProPlan.currency)}
                    <span className="ml-2 text-sm font-normal text-muted-foreground">
                      / {selectedProPlan.durationDays} {t("days")}
                    </span>
                  </p>
                </div>
                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  {proFeatures.map((feature) => (
                    <li key={feature} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />{t(feature)}
                    </li>
                  ))}
                  {[
                    ["jobMatches", "Advanced job matches"],
                    ["askAi", "Ask AI uses per calendar month"],
                    ["jobPosts", "Active job posts"],
                    ["resumeScreeningJobs", "AI screening jobs per calendar month"],
                    ["attachmentsPerPeriod", "Message attachments per calendar month"],
                    ["maxAttachmentSizeMb", "Maximum attachment size (MB)"],
                  ].map(([key, label]) => (
                    <li key={key} className="flex gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {t(label)}: {proLimits?.[key] ?? "—"}
                    </li>
                  ))}
                </ul>
                {authenticated ? (
                  <VipUpgradeDialog
                    trigger={<Button className="mt-8 w-full font-semibold">{t("Manage or upgrade plan")}</Button>}
                  />
                ) : (
                  <Button asChild className="mt-8 w-full font-semibold">
                    <Link to={planLink}>{t("Sign up to choose Pro")}</Link>
                  </Button>
                )}
              </section>
            </div>
            <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-relaxed text-muted-foreground">
              {t("Usage limits reset on the first day of each calendar month (UTC), including for yearly Pro subscriptions. Pro term duration is shown above. Subscription and advertising campaign payments are separate.")}
            </p>
          </>
        )}
      </div>
    </PublicLayout>
  );
};

export default PublicPricing;
