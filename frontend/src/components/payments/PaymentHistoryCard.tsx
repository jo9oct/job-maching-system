import { useEffect, useState } from "react";
import {
  CreditCard,
  CheckCircle2,
  Clock,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Plus,
  Copy,
  Receipt,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import { paymentApi, type BackendPayment } from "@/lib/paymentApi";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { getErrorMessage } from "@/lib/errorMessage";

type PaymentPurpose = "subscription" | "advertisement" | "other";

const isPaymentPurpose = (value: string): value is PaymentPurpose =>
  value === "subscription" || value === "advertisement" || value === "other";

export const PaymentHistoryCard = () => {
  const t = useT();
  const { upgradeVip, candidate } = useApp();
  const [payments, setPayments] = useState<BackendPayment[]>([]);
  const [loading, setLoading] = useState(false);
  const [verifyingTx, setVerifyingTx] = useState<string | null>(null);

  // Custom new payment dialog
  const [newPayOpen, setNewPayOpen] = useState(false);
  const [initLoading, setInitLoading] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: "499",
    currency: "ETB" as "ETB" | "USD",
    description: "GoldHire VIP Pro Membership",
    paymentType: "subscription" as "subscription" | "advertisement" | "other",
    phoneNumber: "0911223344",
  });
  const [activePaymentResult, setActivePaymentResult] = useState<BackendPayment | null>(null);

  const fetchPayments = async () => {
    setLoading(true);
    try {
      const res = await paymentApi.getMyPayments({ limit: 50 });
      setPayments(res.payments);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const handleVerify = async (txRef: string) => {
    setVerifyingTx(txRef);
    try {
      const res = await paymentApi.verifyPayment(txRef);
      toast.success(t("Payment verified successfully!"), {
        description: `Status: ${res.status} | Ref: ${res.chapaReference || txRef}`,
      });
      if (res.status === "successful" || res.status === "success" || res.status === "completed") {
        upgradeVip();
      }
      fetchPayments();
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Payment verification failed.")));
    } finally {
      setVerifyingTx(null);
    }
  };

  const handleInitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payForm.amount || Number(payForm.amount) <= 0) {
      toast.error(t("Please enter a valid amount."));
      return;
    }

    setInitLoading(true);
    try {
      const res = await paymentApi.initializePayment({
        amount: Number(payForm.amount),
        currency: payForm.currency,
        description: payForm.description,
        paymentType: payForm.paymentType,
        phoneNumber: payForm.phoneNumber,
        firstName: candidate.name.split(" ")[0] || "Alex",
        lastName: candidate.name.split(" ")[1] || "Morgan",
      });

      setActivePaymentResult(res);
      toast.success(t("Payment initialized with Chapa!"));
      fetchPayments();

      if (res.checkoutUrl) {
        window.open(res.checkoutUrl, "_blank");
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to initialize payment with Chapa.")));
    } finally {
      setInitLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast.success(t("Copied to clipboard!"));
  };

  return (
    <div className="card-elevated p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-4">
        <div>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            {t("Billing & Payment Transactions")}
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {t("Real-time Chapa transaction records, payment statuses, and verification history.")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchPayments}
            disabled={loading}
          >
            <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {t("Refresh")}
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setActivePaymentResult(null);
              setNewPayOpen(true);
            }}
            className="glow-gold"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            {t("New Payment")}
          </Button>
        </div>
      </div>

      {loading && payments.length === 0 && (
        <div className="py-12 text-center text-muted-foreground">
          <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary mb-2" />
          <p className="text-xs">{t("Loading transaction records from database...")}</p>
        </div>
      )}

      {!loading && payments.length === 0 && (
        <div className="py-10 text-center text-muted-foreground border border-dashed rounded-xl p-8">
          <CreditCard className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
          <p className="text-sm font-medium">{t("No payment transactions yet.")}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {t("Initialize a membership upgrade or advertising payment via Chapa.")}
          </p>
          <Button
            size="sm"
            onClick={() => setNewPayOpen(true)}
            variant="outline"
            className="mt-3 text-xs"
          >
            {t("Make First Payment")}
          </Button>
        </div>
      )}

      {payments.length > 0 && (
        <div className="divide-y divide-border/60">
          {payments.map((p) => {
            const isSuccess =
              p.status === "successful" || p.status === "success" || p.status === "completed";
            const isPending = p.status === "pending" || p.status === "processing";

            return (
              <div
                key={p._id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0 max-w-md">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-sm text-foreground truncate">
                      {p.description || t("Platform Transaction")}
                    </p>
                    <Badge
                      variant="secondary"
                      className={`text-[10px] uppercase font-bold py-0 ${
                        isSuccess
                          ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/20"
                          : isPending
                          ? "bg-amber-500/15 text-amber-500 border-amber-500/20"
                          : "bg-destructive/15 text-destructive border-destructive/20"
                      }`}
                    >
                      {isSuccess ? (
                        <CheckCircle2 className="mr-1 h-2.5 w-2.5" />
                      ) : isPending ? (
                        <Clock className="mr-1 h-2.5 w-2.5" />
                      ) : (
                        <AlertCircle className="mr-1 h-2.5 w-2.5" />
                      )}
                      {p.status}
                    </Badge>
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {p.paymentType}
                    </Badge>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-muted-foreground text-[11px]">
                    <span className="font-mono flex items-center gap-1">
                      Ref: {p.txRef.slice(0, 24)}...
                      <button
                        type="button"
                        onClick={() => copyToClipboard(p.txRef)}
                        className="hover:text-primary"
                        title={t("Copy TxRef")}
                      >
                        <Copy className="h-3 w-3" />
                      </button>
                    </span>
                    <span>·</span>
                    <span>
                      {p.createdAt
                        ? new Date(p.createdAt).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : t("Recent")}
                    </span>
                    {p.paymentMethod && (
                      <>
                        <span>·</span>
                        <span className="font-medium text-foreground">{p.paymentMethod}</span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="font-bold text-base text-foreground">
                      {p.amount.toLocaleString()} {p.currency}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {t("Verified")}: {p.verificationStatus}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {p.checkoutUrl && isPending && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-xs h-8"
                        asChild
                      >
                        <a href={p.checkoutUrl} target="_blank" rel="noreferrer">
                          {t("Pay Now")} <ExternalLink className="ml-1 h-3 w-3" />
                        </a>
                      </Button>
                    )}

                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-xs h-8 text-primary"
                      disabled={verifyingTx === p.txRef}
                      onClick={() => handleVerify(p.txRef)}
                    >
                      {verifyingTx === p.txRef ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                      ) : (
                        <RefreshCw className="h-3 w-3 mr-1" />
                      )}
                      {t("Verify")}
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* NEW PAYMENT INITIALIZATION DIALOG */}
      <Dialog open={newPayOpen} onOpenChange={setNewPayOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              {t("Initialize Chapa Payment")}
            </DialogTitle>
            <DialogDescription>
              {t("Process transactions via Chapa (Telebirr, CBE Birr, M-Pesa, Debit/Credit Card).")}
            </DialogDescription>
          </DialogHeader>

          {!activePaymentResult ? (
            <form onSubmit={handleInitPayment} className="space-y-3 py-2 text-xs">
              <div>
                <Label className="text-xs">{t("Payment Purpose")}</Label>
                <Select
                  value={payForm.paymentType}
                  onValueChange={(v) => {
                    if (!isPaymentPurpose(v)) return;
                    const desc =
                      v === "subscription"
                        ? "GoldHire VIP Pro Membership"
                        : v === "advertisement"
                        ? "Featured Job Promotion & Ad Credits"
                        : "Platform Services";
                    setPayForm({ ...payForm, paymentType: v, description: desc });
                  }}
                >
                  <SelectTrigger className="mt-1 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="subscription">{t("VIP Membership Subscription")}</SelectItem>
                    <SelectItem value="advertisement">{t("Sponsored Ad / Job Promotion")}</SelectItem>
                    <SelectItem value="other">{t("Platform Wallet / Other")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">{t("Amount")} *</Label>
                  <Input
                    type="number"
                    min="1"
                    value={payForm.amount}
                    onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                    className="mt-1 text-xs"
                    required
                  />
                </div>
                <div>
                  <Label className="text-xs">{t("Currency")}</Label>
                  <Select
                    value={payForm.currency}
                    onValueChange={(v) => {
                      if (v === "ETB" || v === "USD") setPayForm({ ...payForm, currency: v });
                    }}
                  >
                    <SelectTrigger className="mt-1 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ETB">{t("ETB (Ethiopian Birr)")}</SelectItem>
                      <SelectItem value="USD">{t("USD ($)")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-xs">{t("Phone Number (for Telebirr / CBE Birr)")}</Label>
                <Input
                  placeholder="0911223344"
                  value={payForm.phoneNumber}
                  onChange={(e) => setPayForm({ ...payForm, phoneNumber: e.target.value })}
                  className="mt-1 text-xs"
                />
              </div>

              <div>
                <Label className="text-xs">{t("Description")}</Label>
                <Input
                  value={payForm.description}
                  onChange={(e) => setPayForm({ ...payForm, description: e.target.value })}
                  className="mt-1 text-xs"
                />
              </div>

              <DialogFooter className="pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setNewPayOpen(false)}
                >
                  {t("Cancel")}
                </Button>
                <Button
                  type="submit"
                  disabled={initLoading}
                  className="glow-gold"
                >
                  {initLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {initLoading ? t("Initializing...") : t("Proceed to Chapa")}
                </Button>
              </DialogFooter>
            </form>
          ) : (
            <div className="space-y-4 py-2 text-xs">
              <div className="rounded-xl bg-primary/10 p-4 border border-primary/20 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-primary uppercase text-[10px]">
                    {t("Transaction Initialized")}
                  </span>
                  <Badge variant="outline" className="text-[10px]">
                    {activePaymentResult.status}
                  </Badge>
                </div>
                <p className="text-base font-bold text-foreground">
                  {activePaymentResult.amount} {activePaymentResult.currency}
                </p>
                <p className="text-muted-foreground">{activePaymentResult.description}</p>
                <p className="font-mono text-[11px] break-all text-muted-foreground pt-1">
                  {t("TxRef")}: {activePaymentResult.txRef}
                </p>
              </div>

              <div className="space-y-2">
                {activePaymentResult.checkoutUrl && (
                  <Button asChild className="w-full glow-gold">
                    <a
                      href={activePaymentResult.checkoutUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {t("Open Chapa Checkout Portal")} <ExternalLink className="ml-2 h-4 w-4" />
                    </a>
                  </Button>
                )}

                <Button
                  variant="outline"
                  className="w-full text-xs"
                  onClick={() => handleVerify(activePaymentResult.txRef)}
                  disabled={verifyingTx === activePaymentResult.txRef}
                >
                  {verifyingTx === activePaymentResult.txRef ? (
                    <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 h-3.5 w-3.5" />
                  )}
                  {t("Check & Verify Payment")}
                </Button>
              </div>

              <DialogFooter>
                <Button variant="ghost" onClick={() => setNewPayOpen(false)}>
                  {t("Close")}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PaymentHistoryCard;
