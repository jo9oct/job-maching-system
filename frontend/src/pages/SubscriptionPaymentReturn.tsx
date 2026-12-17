import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, Loader2, RotateCw, XCircle } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errorMessage";
import { subscriptionApi } from "@/lib/subscriptionApi";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";

type VerificationState = "checking" | "success" | "failed" | "pending" | "error";
const MAX_AUTO_RETRIES = 3;

const SubscriptionPaymentReturn = () => {
  const t = useT();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshSubscription } = useApp();
  const txRef = searchParams.get("tx_ref")
    || searchParams.get("trx_ref")
    || searchParams.get("txRef");
  const [verificationState, setVerificationState] = useState<VerificationState>("checking");
  const [retryCount, setRetryCount] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");

  const verifyPayment = useCallback(async () => {
    if (!txRef) {
      setVerificationState("error");
      setErrorMessage(t("The payment return did not include a transaction reference."));
      return;
    }

    setVerificationState("checking");
    setErrorMessage("");
    try {
      const result = await subscriptionApi.verifySubscription({ txRef });
      const payment = result.data?.payment;
      const paymentStatus = typeof payment === "string" ? undefined : payment;
      if (result.data?.subscription?.status === "active") {
        await refreshSubscription();
        setVerificationState("success");
      } else if (
        paymentStatus?.verificationStatus === "failed"
        || (paymentStatus?.status !== undefined && ["failed", "cancelled", "refunded"].includes(paymentStatus.status))
      ) {
        setVerificationState("failed");
      } else {
        setVerificationState("pending");
      }
    } catch (error: unknown) {
      setVerificationState("error");
      setErrorMessage(getErrorMessage(error, t("We could not verify this payment. Please try again.")));
    }
  }, [refreshSubscription, t, txRef]);

  useEffect(() => {
    void verifyPayment();
  }, [verifyPayment]);

  useEffect(() => {
    if (verificationState !== "pending" || retryCount >= MAX_AUTO_RETRIES) return;
    const retryTimer = window.setTimeout(() => {
      setRetryCount((count) => count + 1);
      void verifyPayment();
    }, 2500);
    return () => window.clearTimeout(retryTimer);
  }, [retryCount, verificationState, verifyPayment]);

  useEffect(() => {
    if (verificationState !== "success") return;
    const redirectTimer = window.setTimeout(
      () => navigate("/settings", { replace: true }),
      2500,
    );
    return () => window.clearTimeout(redirectTimer);
  }, [navigate, verificationState]);

  const title = {
    checking: t("Checking your subscription payment"),
    success: t("Pro subscription activated"),
    failed: t("Payment not completed"),
    pending: t("Payment is still processing"),
    error: t("Could not verify payment"),
  }[verificationState];

  return (
    <AppLayout right={false}>
      <section className="card-elevated mx-auto max-w-xl space-y-5 p-6 text-center sm:p-8" aria-live="polite">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-muted">
          {verificationState === "checking" && <Loader2 className="h-7 w-7 animate-spin text-primary" />}
          {verificationState === "success" && <CheckCircle2 className="h-7 w-7 text-emerald-600" />}
          {verificationState === "failed" && <XCircle className="h-7 w-7 text-destructive" />}
          {verificationState === "pending" && <Clock3 className="h-7 w-7 text-amber-600" />}
          {verificationState === "error" && <XCircle className="h-7 w-7 text-destructive" />}
        </div>

        <div>
          <h1 className="text-xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {verificationState === "checking" && t("We are confirming your transaction directly with Chapa.")}
            {verificationState === "success" && t("Your Pro access is active. Returning to billing settings…")}
            {verificationState === "failed" && t("No successful payment was confirmed. Return to billing to try again.")}
            {verificationState === "pending" && t("We will check again shortly while Chapa completes verification.")}
            {verificationState === "error" && errorMessage}
          </p>
        </div>

        {txRef && (
          <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
            <p className="text-muted-foreground">{t("Transaction reference")}</p>
            <p className="break-all font-mono text-xs">{txRef}</p>
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2">
          {(verificationState === "pending" || verificationState === "error") && txRef && (
            <Button
              type="button"
              onClick={() => {
                setRetryCount(0);
                void verifyPayment();
              }}
            >
              <RotateCw className="mr-2 h-4 w-4" />
              {t("Check payment again")}
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/settings">{t("Return to billing")}</Link>
          </Button>
        </div>
      </section>
    </AppLayout>
  );
};

export default SubscriptionPaymentReturn;
