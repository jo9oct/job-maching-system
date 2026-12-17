import { useState } from "react";
import { Mail, MapPin, Send } from "lucide-react";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useT } from "@/lib/language";
import { contactApi } from "@/lib/contactApi";

const PublicContact = () => {
  const t = useT();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "success" | "error">("idle");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    setIsSubmitting(true);
    setSubmissionStatus("idle");

    try {
      await contactApi.sendMessage({
        name: String(formData.get("name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        subject: String(formData.get("subject") || "").trim(),
        message: String(formData.get("message") || "").trim(),
      });
      form.reset();
      setSubmissionStatus("success");
    } catch {
      setSubmissionStatus("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicLayout
      title="Contact Us | GoldHire"
      description="Contact the GoldHire team for account, job application, subscription, and payment support."
    >
      <div className="mx-auto max-w-5xl">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">GoldHire</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{t("Contact Us")}</h1>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            {t("Send a message about your account, a job application, or a payment.")}
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.8fr)]">
          <form
            onSubmit={handleSubmit}
            onChange={() => submissionStatus !== "idle" && setSubmissionStatus("idle")}
            className="card-elevated space-y-5 p-5 sm:p-7"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="contact-name">{t("Name")}</Label>
                <Input id="contact-name" name="name" autoComplete="name" maxLength={120} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contact-email">{t("Email")}</Label>
                <Input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254} required />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-subject">{t("Subject")}</Label>
              <Input id="contact-subject" name="subject" maxLength={160} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="contact-message">{t("Message")}</Label>
              <Textarea id="contact-message" name="message" rows={6} maxLength={5000} required />
            </div>
            {submissionStatus === "success" && (
              <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-muted-foreground">
                {t("Your message has been sent to GoldHire support. We will reply to your email address.")}
              </p>
            )}
            {submissionStatus === "error" && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-muted-foreground">
                {t("We could not send your message. Please email support directly at")}{" "}
                <a className="font-medium text-primary underline underline-offset-2" href="mailto:jops7326@gmail.com">
                  jops7326@gmail.com
                </a>
                .
              </p>
            )}
            <Button type="submit" className="font-semibold" disabled={isSubmitting}>
              <Send className="mr-2 h-4 w-4" />{isSubmitting ? t("Sending...") : t("Submit message")}
            </Button>
          </form>

          <aside className="card-elevated h-fit p-5 sm:p-6">
            <h2 className="text-lg font-semibold">{t("Contact information")}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t("For support with your account, applications, or payments, email us at the address below.")}
            </p>
            <div className="mt-5 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="text-muted-foreground">{t("Support email:")}</span>
                <a className="break-all font-medium text-primary underline underline-offset-2" href="mailto:jops7326@gmail.com">
                  jops7326@gmail.com
                </a>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span className="text-muted-foreground">{t("Business address: [To be confirmed]")}</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </PublicLayout>
  );
};

export default PublicContact;
