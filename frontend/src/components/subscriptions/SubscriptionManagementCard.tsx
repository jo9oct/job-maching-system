import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Crown,
  CreditCard,
  RefreshCw,
  ExternalLink,
  Plus,
  Loader2,
  Calendar,
  CheckCircle,
  XCircle,
  AlertCircle,
  Clock,
  ShieldCheck,
} from "lucide-react";
import {
  defaultProPlans,
  subscriptionApi,
  type BackendSubscription,
  type SubscriptionAccess,
  type SubscriptionPlanItem,
} from "@/lib/subscriptionApi";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";
import { useT } from "@/lib/language";
import { getErrorMessage } from "@/lib/errorMessage";

export const SubscriptionManagementCard = () => {
  const t = useT();
  const { isVip, currentSubscription, refreshSubscription, cancelSubscription } = useApp();
  const [plans, setPlans] = useState<SubscriptionPlanItem[]>(defaultProPlans);
  const [history, setHistory] = useState<BackendSubscription[]>([]);
  const [access, setAccess] = useState<SubscriptionAccess | null>(null);
  const [loading, setLoading] = useState(false);
  const [subscribing, setSubscribing] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  // New subscription dialog state
  const [newSubOpen, setNewSubOpen] = useState(false);
  const [selectedCycle, setSelectedCycle] = useState<"monthly" | "yearly">("monthly");
  const [phone, setPhone] = useState("0911223344");

  const selectedPlan =
    plans.find((plan) => plan.billingCycle === selectedCycle) ||
    defaultProPlans.find((plan) => plan.billingCycle === selectedCycle) ||
    defaultProPlans[0];

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [plansRes, historyRes, accessRes] = await Promise.all([
        subscriptionApi.getPlans().catch(() => ({ data: { plans: [] } })),
        subscriptionApi.getMySubscriptions({ limit: 20 }).catch(() => ({ data: [] })),
        subscriptionApi.getAccess().catch(() => null),
      ]);
      const availablePlans = plansRes.data?.plans;
      const proPlans = availablePlans?.filter(
        (plan) =>
          plan.name.toLowerCase() === "pro" &&
          plan.enabled !== false &&
          (plan.billingCycle === "monthly" || plan.billingCycle === "yearly"),
      );
      setPlans(
        Array.isArray(availablePlans) && availablePlans.some((plan) => plan.name === "pro")
          ? proPlans || []
          : defaultProPlans,
      );
      if (accessRes?.data) setAccess(accessRes.data);
      if (historyRes.data) setHistory(historyRes.data);
      await refreshSubscription();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to load subscription details.")));
    } finally {
      setLoading(false);
    }
  }, [refreshSubscription, t]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubscribing(true);
    try {
      const res = await subscriptionApi.createSubscription({
        plan: "pro",
        billingCycle: selectedCycle,
        phoneNumber: phone.trim() || "0911223344",
      });

      if (res.data?.checkoutUrl) {
        window.location.assign(res.data.checkoutUrl);
        return;
      }

      toast.error(t("Subscription was created, but the payment checkout link is unavailable."));
      await loadData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to create subscription.")));
    } finally {
      setSubscribing(false);
    }
  };

  const handleVerify = async (txRef: string, subId: string) => {
    setVerifyingId(subId);
    try {
      const res = await subscriptionApi.verifySubscription({ txRef });
      if (res.data?.subscription?.status === "active") {
        toast.success(t("Subscription verified and activated! 🎉"));
      } else {
        toast.info(t("Payment still pending. Please complete transaction on Chapa."));
      }
      await loadData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Verification failed.")));
    } finally {
      setVerifyingId(null);
    }
  };

  const handleCancel = async (subId: string) => {
    setCancellingId(subId);
    try {
      await cancelSubscription(subId);
      toast.success(t("Subscription cancelled successfully."));
      await loadData();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to cancel subscription.")));
    } finally {
      setCancellingId(null);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return (
          <Badge className="bg-success/20 text-success border-success/30 flex items-center gap-1">
            <CheckCircle className="h-3 w-3" /> Active
          </Badge>
        );
      case "pending":
        return (
          <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/30 flex items-center gap-1">
            <Clock className="h-3 w-3" /> Pending
          </Badge>
        );
      case "cancelled":
        return (
          <Badge className="bg-destructive/20 text-destructive border-destructive/30 flex items-center gap-1">
            <XCircle className="h-3 w-3" /> Cancelled
          </Badge>
        );
      case "expired":
        return (
          <Badge variant="secondary" className="flex items-center gap-1">
            <AlertCircle className="h-3 w-3" /> Expired
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="card-elevated overflow-hidden space-y-4">
      {/* Header */}
      <div className="border-b border-border px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold text-lg flex items-center gap-2">
            <Crown className="h-5 w-5 text-primary" />
            {t("Pro Subscription")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("Free and Pro plans with configurable limits and verified Chapa billing.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={loadData}
            disabled={loading}
            className="text-xs"
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("Refresh")}
          </Button>
          <Button
            size="sm"
            onClick={() => setNewSubOpen(true)}
            className="glow-gold text-xs"
            disabled={plans.length === 0}
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {t("New Subscription")}
          </Button>
        </div>
      </div>

      {/* Active Subscription Summary Box */}
      <div className="px-6 py-2">
        <div className="rounded-xl border border-primary/30 bg-gradient-to-r from-primary/10 via-card to-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/20 text-primary">
                <ShieldCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">
                  {t("Current Status")}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  <h3 className="text-lg font-bold capitalize">
                    {currentSubscription ? `${currentSubscription.plan} ${t("Plan")}` : isVip ? t("VIP Active") : t("Free Plan")}
                  </h3>
                  {currentSubscription ? (
                    getStatusBadge(currentSubscription.status)
                  ) : isVip ? (
                    <Badge className="bg-success/20 text-success">VIP</Badge>
                  ) : (
                    <Badge variant="outline">{t("Standard")}</Badge>
                  )}
                </div>
              </div>

              {access && (
                <div className="mx-6 rounded-lg border border-border bg-muted/30 p-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <p className="font-semibold capitalize">{access.plan} {t("plan limits")}</p>
                    <p className="text-xs text-muted-foreground">
                      {t("Resets")} {new Date(access.usage.resetsAt).toLocaleDateString()}
                    </p>
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {t("Ask AI remaining")}: {access.usage.askAi.remaining} / {access.usage.askAi.limit}
                    {" · "}
                    {t("Attachments remaining")}: {access.usage.attachments.remaining} / {access.usage.attachments.limit}
                    {" · "}
                    {t("Job matches")}: {access.limits.jobMatches}
                    {" · "}
                    {t("Active job posts")}: {access.limits.jobPosts}
                  </p>
                  {access.plan === "free" && (
                    <p className="mt-2 text-xs text-primary">
                      {t("Upgrade to Pro for advanced recommendations, resume guidance, candidate tools, and larger limits.")}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              {currentSubscription?.status === "pending" && currentSubscription.txRef && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleVerify(currentSubscription.txRef!, currentSubscription._id)}
                  disabled={verifyingId === currentSubscription._id}
                  className="text-xs"
                >
                  {verifyingId === currentSubscription._id ? (
                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-1 h-3.5 w-3.5" />
                  )}
                  {t("Verify Pending")}
                </Button>
              )}

              {currentSubscription?.checkoutUrl && currentSubscription.status === "pending" && (
                <Button asChild size="sm" className="glow-gold text-xs">
                  <a href={currentSubscription.checkoutUrl} target="_blank" rel="noreferrer">
                    {t("Pay Now")} <ExternalLink className="ml-1 h-3.5 w-3.5" />
                  </a>
                </Button>
              )}

              {currentSubscription && (currentSubscription.status === "active" || currentSubscription.status === "pending") && (
                <Button
                  size="sm"
                  variant="outline"
                  className="text-destructive hover:bg-destructive/10 text-xs"
                  onClick={() => handleCancel(currentSubscription._id)}
                  disabled={cancellingId === currentSubscription._id}
                >
                  {cancellingId === currentSubscription._id && (
                    <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
                  )}
                  {t("Cancel Subscription")}
                </Button>
              )}
            </div>
          </div>

          {currentSubscription && (
            <div className="grid sm:grid-cols-4 gap-2 pt-2 border-t border-border/50 text-xs">
              <div>
                <span className="text-muted-foreground text-[11px]">{t("Pricing Rate")}</span>
                <p className="font-semibold">{currentSubscription.amount} {currentSubscription.currency} / {currentSubscription.billingCycle}</p>
              </div>
              <div>
                <span className="text-muted-foreground text-[11px]">{t("Duration")}</span>
                <p className="font-semibold">{currentSubscription.durationDays} {t("Days")}</p>
              </div>
              <div>
                <span className="text-muted-foreground text-[11px]">{t("Started Date")}</span>
                <p className="font-semibold">
                  {currentSubscription.startDate ? new Date(currentSubscription.startDate).toLocaleDateString() : t("Pending Activation")}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground text-[11px]">{t("Next Renewal / Expiry")}</span>
                <p className="font-semibold">
                  {currentSubscription.endDate ? new Date(currentSubscription.endDate).toLocaleDateString() : t("Upon Verification")}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Available Plans Grid */}
      <div className="px-6 py-2 space-y-2">
        <h3 className="text-sm font-semibold text-muted-foreground">{t("Pro Billing Options")}</h3>
        <div className="grid sm:grid-cols-2 gap-2.5">
          {plans.map((p) => {
            const isCurrent =
              currentSubscription?.plan === "pro" &&
              currentSubscription.billingCycle === p.billingCycle &&
              currentSubscription.status === "active";
            return (
              <div
                key={`${p.name}-${p.billingCycle}`}
                className={`rounded-xl border p-3.5 space-y-1.5 transition ${
                  isCurrent ? "border-primary bg-primary/10 shadow-sm" : "border-border/60 bg-card/60"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-primary">
                    Pro {p.billingCycle}
                  </span>
                  {isCurrent && <Badge className="text-[10px] bg-primary text-primary-foreground">{t("Current")}</Badge>}
                </div>
                <p className="text-xl font-bold">
                  {p.amount.toLocaleString()} <span className="text-xs font-normal text-muted-foreground">{p.currency}</span>
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {t("Cycle")}: {p.billingCycle} ({p.durationDays} {t("days")})
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Subscription History Table */}
      <div className="px-6 pb-6 space-y-3">
        <h3 className="text-sm font-semibold text-muted-foreground">{t("Subscription Records & History")}</h3>
        {history.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 p-6 text-center text-xs text-muted-foreground">
            {t("No previous subscription records found in MongoDB.")}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase">
                <tr>
                  <th className="px-4 py-3">{t("Plan")}</th>
                  <th className="px-4 py-3">{t("Amount")}</th>
                  <th className="px-4 py-3">{t("Status")}</th>
                  <th className="px-4 py-3">{t("Cycle")}</th>
                  <th className="px-4 py-3">{t("Created")}</th>
                  <th className="px-4 py-3">{t("Expires")}</th>
                  <th className="px-4 py-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {history.map((sub) => (
                  <tr key={sub._id} className="hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-3 font-medium capitalize flex items-center gap-1.5">
                      <Crown className="h-3.5 w-3.5 text-primary" />
                      {sub.plan}
                    </td>
                    <td className="px-4 py-3 font-semibold">
                      {sub.amount} {sub.currency}
                    </td>
                    <td className="px-4 py-3">{getStatusBadge(sub.status)}</td>
                    <td className="px-4 py-3 capitalize text-muted-foreground">
                      {sub.billingCycle} ({sub.durationDays}d)
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {new Date(sub.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {sub.endDate ? new Date(sub.endDate).toLocaleDateString() : "—"}
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {sub.status === "pending" && sub.txRef && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-primary"
                          onClick={() => handleVerify(sub.txRef!, sub._id)}
                          disabled={verifyingId === sub._id}
                        >
                          {verifyingId === sub._id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            t("Verify")
                          )}
                        </Button>
                      )}

                      {sub.status === "pending" && sub.checkoutUrl && (
                        <Button asChild size="sm" variant="ghost" className="h-7 text-xs glow-gold">
                          <a href={sub.checkoutUrl} target="_blank" rel="noreferrer">
                            {t("Pay")} <ExternalLink className="ml-1 h-3 w-3" />
                          </a>
                        </Button>
                      )}

                      {(sub.status === "active" || sub.status === "pending") && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-7 text-xs text-destructive hover:bg-destructive/10"
                          onClick={() => handleCancel(sub._id)}
                          disabled={cancellingId === sub._id}
                        >
                          {t("Cancel")}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* New Subscription Dialog */}
      <Dialog open={newSubOpen} onOpenChange={setNewSubOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleCreateSubscription}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <Crown className="h-5 w-5 text-primary" />
                {t("Initialize Subscription")}
              </DialogTitle>
              <DialogDescription>
                {t("Choose monthly or yearly Pro billing and pay with Chapa (Telebirr / CBE Birr).")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-3">
              <div>
                <Label className="text-xs">{t("Billing Cycle")}</Label>
                <Select
                  value={selectedCycle}
                  onValueChange={(value) => {
                    if (value === "monthly" || value === "yearly") setSelectedCycle(value);
                  }}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {plans.map((plan) => (
                      <SelectItem key={plan.billingCycle} value={plan.billingCycle}>
                        <span className="capitalize font-medium">{plan.billingCycle}</span> — {plan.amount} {plan.currency} ({plan.durationDays} {t("days")})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Pro: {selectedPlan.amount} {selectedPlan.currency} / {selectedCycle}
                </p>
              </div>

              <div>
                <Label className="text-xs">{t("Payer Phone Number (Telebirr / CBE Birr)")}</Label>
                <Input
                  className="mt-1 font-mono text-xs"
                  placeholder="0911223344"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  required
                />
              </div>

              <div className="rounded-lg bg-muted/40 p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("Provider")}</span>
                  <span className="font-semibold">Chapa Technologies</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">{t("Accepted Methods")}</span>
                  <span className="font-semibold">Telebirr, CBE Birr, Cards</span>
                </div>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewSubOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={subscribing || plans.length === 0} className="glow-gold">
                {subscribing && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {subscribing ? t("Initializing...") : t("Proceed to Chapa Checkout")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
};
