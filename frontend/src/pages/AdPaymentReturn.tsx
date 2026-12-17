import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { CheckCircle2, Clock3, Loader2, RotateCw, XCircle } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { getErrorMessage } from "@/lib/errorMessage";
import { paymentApi, type BackendPayment } from "@/lib/paymentApi";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";

type VerificationState = "checking" | "success" | "failed" | "pending" | "error";

const isSuccessfulStatus = (status: BackendPayment["status"]) =>
  ["successful", "success", "completed"].includes(status);

const AdPaymentReturn = () => {
  const t = useT();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshAds } = useApp();
  const txRef = searchParams.get("tx_ref")
    || searchParams.get("trx_ref")
    || searchParams.get("txRef");
  const [verificationState, setVerificationState] = useState<VerificationState>("checking");
  const [payment, setPayment] = useState<BackendPayment | null>(null);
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
      const result = await paymentApi.verifyPayment(txRef);
      setPayment(result);

      if (result.verificationStatus === "verified" && isSuccessfulStatus(result.status)) {
        setVerificationState("success");
        await refreshAds();
      } else if (
        result.verificationStatus === "failed"
        || ["failed", "cancelled"].includes(result.status)
      ) {
        setVerificationState("failed");
        await refreshAds();
      } else {
        setVerificationState("pending");
      }
    } catch (error: unknown) {
      setVerificationState("error");
      setErrorMessage(getErrorMessage(error, t("We could not verify this payment. Please try again.")));
    }
  }, [refreshAds, t, txRef]);

  useEffect(() => {
    void verifyPayment();
  }, [verifyPayment]);

  useEffect(() => {
    if (verificationState !== "success" && verificationState !== "failed") return;
    const redirectTimer = window.setTimeout(
      () => navigate("/employer?tab=ads", { replace: true }),
      3000,
    );
    return () => window.clearTimeout(redirectTimer);
  }, [navigate, verificationState]);

  const title = {
    checking: t("Checking your payment"),
    success: t("Payment verified"),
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
            {verificationState === "checking" && t("We are confirming the transaction directly with Chapa.")}
            {verificationState === "success" && t("Your advertisement payment is confirmed. Returning you to your campaigns…")}
            {verificationState === "failed" && t("No successful payment was confirmed. Returning you to your campaigns so you can retry.")}
            {verificationState === "pending" && t("Chapa has not confirmed the payment yet. You can check again shortly.")}
            {verificationState === "error" && errorMessage}
          </p>
        </div>

        {txRef && (
          <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
            <p className="text-muted-foreground">{t("Transaction reference")}</p>
            <p className="break-all font-mono text-xs">{txRef}</p>
            {payment && (
              <p className="font-semibold">
                {Number(payment.amount).toLocaleString()} {payment.currency}
              </p>
            )}
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2">
          {(verificationState === "pending" || verificationState === "error") && txRef && (
            <Button type="button" onClick={() => void verifyPayment()}>
              <RotateCw className="mr-2 h-4 w-4" />
              {t("Check payment again")}
            </Button>
          )}
          <Button asChild variant="outline">
            <Link to="/employer?tab=ads">{t("Return to campaigns")}</Link>
          </Button>
        </div>
      </section>
    </AppLayout>
  );
};

export default AdPaymentReturn;
