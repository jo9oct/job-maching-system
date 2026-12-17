import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Crown, Check, Sparkles, Loader2, ExternalLink, RefreshCw, XCircle } from "lucide-react";
import { useApp } from "@/store/AppStore";
import {
  defaultProPlans,
  subscriptionApi,
  type BackendSubscription,
  type SubscriptionPlanItem,
} from "@/lib/subscriptionApi";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/language";
import { getErrorMessage } from "@/lib/errorMessage";

const perks = [
  "Up to 20 advanced job matches",
  "Detailed job match analysis",
  "AI resume guidance and optimization",
  "AI resume screening for up to 10 jobs per month",
  "Advanced candidate discovery",
  "Higher job-posting and attachment limits",
  "AI-assisted post writing",
  "Advertising campaign creation, management, and Pro discount",
];

export const VipUpgradeDialog = ({ trigger }: { trigger: React.ReactNode }) => {
  const t = useT();
  const { isVip, currentSubscription, refreshSubscription, cancelSubscription } = useApp();
  const [open, setOpen] = useState(false);
  const [availablePlans, setAvailablePlans] = useState<SubscriptionPlanItem[]>(defaultProPlans);
  const [selectedCycle, setSelectedCycle] = useState<"monthly" | "yearly">("monthly");
  const [phone, setPhone] = useState("0911223344");
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [activeSub, setActiveSub] = useState<BackendSubscription | null>(null);

  useEffect(() => {
    subscriptionApi
      .getPlans()
      .then((res) => {
        if (res.data?.plans?.length) {
          const proPlans = res.data.plans.filter(
            (plan) =>
              plan.name.toLowerCase() === "pro" &&
              (plan.billingCycle === "monthly" || plan.billingCycle === "yearly"),
          );
          if (proPlans.length) setAvailablePlans(proPlans);
        }
      })
      .catch(() => {});
  }, []);

  const selectedPlanObj =
    availablePlans.find((plan) => plan.billingCycle === selectedCycle) ||
    defaultProPlans.find((plan) => plan.billingCycle === selectedCycle) ||
    defaultProPlans[0];

  const handleCheckout = async () => {
    setLoading(true);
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
      setActiveSub(res.data);
      toast.error(t("Subscription was created, but the payment checkout link is unavailable."));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to initialize subscription.")));
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async () => {
    const txRef = activeSub?.txRef || currentSubscription?.txRef;
    if (!txRef) {
      toast.error(t("No transaction reference found to verify."));
      return;
    }
    setVerifying(true);
    try {
      const res = await subscriptionApi.verifySubscription({ txRef });
      if (res.data?.subscription?.status === "active") {
        toast.success(t("Welcome to GoldHire Pro! 👑"), { description: t("Your subscription is now active.") });
        await refreshSubscription();
        setOpen(false);
      } else {
        toast.info(t("Payment pending. Please complete transaction in Chapa payment window."));
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Payment verification failed.")));
    } finally {
      setVerifying(false);
    }
  };

  const handleCancel = async () => {
    if (!currentSubscription?._id) return;
    setCancelling(true);
    try {
      await cancelSubscription(currentSubscription._id);
      toast.success(t("Subscription cancelled successfully."));
      setOpen(false);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to cancel subscription.")));
    } finally {
      setCancelling(false);
    }
  };

  if (isVip && currentSubscription?.status === "active") {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-xl">
              <Crown className="h-5 w-5 text-primary" />{t("Active Pro Subscription")}
            </DialogTitle>
            <DialogDescription>{t("Your Pro subscription is active with all included features.")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2 text-xs">
            <div className="rounded-xl border border-primary/20 bg-primary/10 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold uppercase tracking-wider text-primary">
                  {currentSubscription.plan} Plan
                </span>
                <Badge className="bg-success/20 text-success border-success/30">{t("Active")}</Badge>
              </div>
              <p className="text-sm font-semibold">
                {currentSubscription.amount} {currentSubscription.currency} / {currentSubscription.billingCycle || "cycle"}
              </p>
              {currentSubscription.endDate && (
                <p className="text-muted-foreground text-[11px]">
                  {t("Renews on:")} {new Date(currentSubscription.endDate).toLocaleDateString()}
                </p>
              )}
            </div>

            <ul className="space-y-1.5 rounded-xl bg-muted/40 p-3 text-muted-foreground">
              {perks.slice(0, 4).map((p) => (
                <li key={p} className="flex gap-2 items-center">
                  <Check className="h-3.5 w-3.5 text-primary shrink-0" />
                  {t(p)}
                </li>
              ))}
            </ul>
          </div>

          <DialogFooter className="flex items-center justify-between gap-2">
            <Button
              variant="outline"
              size="sm"
              className="text-destructive hover:bg-destructive/10"
              onClick={handleCancel}
              disabled={cancelling}
            >
              {cancelling && <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />}
              {t("Cancel Membership")}
            </Button>
            <Button size="sm" onClick={() => setOpen(false)}>
              {t("Close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        setOpen(v);
        if (!v) setActiveSub(null);
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-2xl">
            <Crown className="h-6 w-6 text-primary" />{t("Upgrade to Pro")}
          </DialogTitle>
          <DialogDescription>
          {t("Get hired faster with Pro tools, Chapa / Telebirr payments, and instant alerts.")}
          </DialogDescription>
        </DialogHeader>

        {!activeSub ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
              {availablePlans.map((p) => (
                <button
                  key={`${p.name}-${p.billingCycle}`}
                  type="button"
                  onClick={() => setSelectedCycle(p.billingCycle)}
                  className={cn(
                    "rounded-xl border-2 p-3 text-left transition capitalize",
                    selectedCycle === p.billingCycle ? "border-primary bg-primary/5" : "border-border"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-muted-foreground">Pro</p>
                    <span className="text-[10px] text-muted-foreground">{p.durationDays}d</span>
                  </div>
                  <p className="mt-1">
                    <span className="text-lg font-bold">{p.amount} {p.currency}</span>
                    <span className="text-xs text-muted-foreground">/{t(p.billingCycle)}</span>
                  </p>
                </button>
              ))}
            </div>

            <div>
              <Label className="text-xs">{t("Phone Number (for Telebirr / CBE Birr on Chapa)")}</Label>
              <Input
                placeholder="0911223344"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 text-xs font-mono"
              />
            </div>

            <ul className="space-y-2 rounded-xl bg-muted/50 p-4 text-xs">
              {perks.slice(0, 5).map((p) => (
                <li key={p} className="flex gap-2 items-center">
                  <Check className="h-4 w-4 shrink-0 text-primary" />
                  {t(p)}
                </li>
              ))}
            </ul>

            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>
                {t("Maybe later")}
              </Button>
              <Button onClick={handleCheckout} disabled={loading} className="font-semibold glow-gold">
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading ? t("Initializing...") : `${t("Pay")} ${selectedPlanObj.amount} ${selectedPlanObj.currency} ${t("via Chapa")}`}
              </Button>
            </DialogFooter>
          </div>
        ) : (
          <div className="space-y-4 py-2 text-xs">
            <div className="rounded-xl bg-primary/10 p-4 border border-primary/20 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-primary uppercase text-[10px]">
                  {t("Subscription Session Initialized")}
                </span>
                <span className="text-xs font-bold text-foreground">
                  {activeSub.amount} {activeSub.currency}
                </span>
              </div>
              <p className="text-muted-foreground capitalize">{t("Plan:")} {activeSub.plan} ({activeSub.billingCycle})</p>
              <p className="font-mono text-[11px] text-muted-foreground break-all">
                {t("TxRef:")} {activeSub.txRef}
              </p>
            </div>

            <div className="space-y-2">
              {activeSub.checkoutUrl && (
                <Button asChild className="w-full glow-gold">
                  <a href={activeSub.checkoutUrl} target="_blank" rel="noreferrer">
                    {t("Open Chapa Payment Window")} <ExternalLink className="ml-2 h-4 w-4" />
                  </a>
                </Button>
              )}

              <Button
                variant="outline"
                className="w-full text-xs"
                onClick={handleVerify}
                disabled={verifying}
              >
                {verifying ? (
                  <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="mr-2 h-3.5 w-3.5" />
                )}
                {t("Verify & Activate VIP Membership")}
              </Button>
            </div>

            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                {t("Cancel")}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

