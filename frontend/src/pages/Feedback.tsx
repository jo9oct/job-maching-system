import { useCallback, useEffect, useState } from "react";
import { MessageSquare, Send } from "lucide-react";
import { PublicOrAppLayout } from "@/components/layout/PublicOrAppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tokenStorage } from "@/lib/authApi";
import {
  feedbackApi,
  type FeedbackCategory,
  type FeedbackItem,
  type FeedbackPagination,
  type FeedbackStatus,
} from "@/lib/feedbackApi";
import { useT } from "@/lib/language";

const categories: Array<{ value: FeedbackCategory; label: string }> = [
  { value: "feature_suggestion", label: "Feature suggestion" },
  { value: "bug_report", label: "Bug report" },
  { value: "user_experience", label: "User experience" },
  { value: "general_suggestion", label: "General suggestion" },
];

const isFeedbackCategory = (value: string): value is FeedbackCategory =>
  categories.some((category) => category.value === value);

const statusLabels: Record<FeedbackStatus, string> = {
  pending: "Pending",
  under_review: "Under Review",
  resolved: "Resolved",
  rejected: "Rejected",
};

const statusStyles: Record<FeedbackStatus, string> = {
  pending: "border-amber-500/30 bg-amber-500/10 text-amber-600",
  under_review: "border-blue-500/30 bg-blue-500/10 text-blue-600",
  resolved: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600",
  rejected: "border-destructive/30 bg-destructive/10 text-destructive",
};

const Feedback = () => {
  const t = useT();
  const authenticated = Boolean(tokenStorage.get());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionStatus, setSubmissionStatus] = useState<"idle" | "success" | "error">("idle");
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [historyMeta, setHistoryMeta] = useState<FeedbackPagination | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const loadMine = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");
    try {
      const response = await feedbackApi.listMine({ page: historyPage, limit: 20 });
      setItems(response.data);
      setHistoryMeta(response.meta);
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : t("Could not load your feedback."));
    } finally {
      setHistoryLoading(false);
    }
  }, [historyPage, t]);

  useEffect(() => {
    if (authenticated) void loadMine();
  }, [authenticated, loadMine]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const category = String(formData.get("category") || "");
    if (!isFeedbackCategory(category)) {
      setSubmissionStatus("error");
      return;
    }

    setIsSubmitting(true);
    setSubmissionStatus("idle");

    try {
      await feedbackApi.submit({
        category,
        subject: String(formData.get("subject") || "").trim(),
        message: String(formData.get("message") || "").trim(),
        name: String(formData.get("name") || "").trim(),
        email: String(formData.get("email") || "").trim(),
        website: String(formData.get("website") || ""),
      });
      form.reset();
      setSubmissionStatus("success");
      if (authenticated) {
        if (historyPage === 1) {
          await loadMine();
        } else {
          setHistoryPage(1);
        }
      }
    } catch {
      setSubmissionStatus("error");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <PublicOrAppLayout
      isPublic={!authenticated}
      title="Feedback | GoldHire"
      description="Share a suggestion, report a problem, or tell us how to improve GoldHire."
      right={false}
    >
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <MessageSquare className="h-4 w-4" />
            {t("Help us improve GoldHire")}
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t("Share your feedback")}</h1>
          <p className="max-w-2xl text-muted-foreground">
            {t("Send a feature idea, report a bug, or tell us about your experience.")}
          </p>
        </header>

        <section className="card-elevated p-5 sm:p-7" aria-labelledby="feedback-form-heading">
          <h2 id="feedback-form-heading" className="mb-5 text-lg font-semibold">
            {t("Submit feedback")}
          </h2>
          <form
            onSubmit={handleSubmit}
            onChange={() => submissionStatus !== "idle" && setSubmissionStatus("idle")}
            className="space-y-5"
          >
            {!authenticated && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="feedback-name">{t("Name (optional)")}</Label>
                  <Input id="feedback-name" name="name" autoComplete="name" maxLength={120} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="feedback-email">{t("Email for follow-up (optional)")}</Label>
                  <Input id="feedback-email" name="email" type="email" autoComplete="email" maxLength={254} />
                </div>
              </div>
            )}
            {authenticated && (
              <p className="text-sm text-muted-foreground">
                {t("Your account will be attached to this feedback so you can follow its status.")}
              </p>
            )}

            <div className="space-y-2">
              <Label htmlFor="feedback-category">{t("Feedback category")}</Label>
              <select
                id="feedback-category"
                name="category"
                required
                defaultValue=""
                className="h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="" disabled>{t("Choose a category")}</option>
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>{t(category.label)}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="feedback-subject">{t("Subject")}</Label>
              <Input id="feedback-subject" name="subject" minLength={3} maxLength={160} required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="feedback-message">{t("Details")}</Label>
              <Textarea id="feedback-message" name="message" rows={6} minLength={5} maxLength={5000} required />
            </div>

            <div
              aria-hidden="true"
              className="absolute -left-[10000px] h-px w-px overflow-hidden"
            >
              <Label htmlFor="feedback-website">{t("Leave this field empty")}</Label>
              <Input id="feedback-website" name="website" tabIndex={-1} autoComplete="off" />
            </div>

            {submissionStatus === "success" && (
              <p role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
                {t("Thank you. Your feedback has been submitted.")}
                {authenticated && ` ${t("You can follow its status below.")}`}
              </p>
            )}
            {submissionStatus === "error" && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {t("Your feedback could not be submitted. Please try again.")}
              </p>
            )}

            <Button type="submit" disabled={isSubmitting} className="font-semibold">
              <Send className="mr-2 h-4 w-4" />
              {isSubmitting ? t("Submitting...") : t("Submit feedback")}
            </Button>
          </form>
        </section>

        {authenticated && (
          <section className="space-y-4" aria-labelledby="my-feedback-heading">
            <div>
              <h2 id="my-feedback-heading" className="text-xl font-semibold">{t("Your submitted feedback")}</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("Review the status and any response from the GoldHire team.")}
              </p>
            </div>

            {historyError && (
              <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
                {historyError}
              </p>
            )}
            {historyLoading && (
              <p role="status" className="text-sm text-muted-foreground">{t("Loading your feedback...")}</p>
            )}
            {!historyLoading && !historyError && items.length === 0 && (
              <div className="card-elevated p-6 text-center text-sm text-muted-foreground">
                {t("You have not submitted any feedback yet.")}
              </div>
            )}
            <div className="space-y-3">
              {items.map((item) => (
                <article key={item._id} className="card-elevated space-y-3 p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-primary">{t(categories.find((category) => category.value === item.category)?.label || item.category)}</p>
                      <h3 className="mt-1 font-semibold">{item.subject}</h3>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${statusStyles[item.status]}`}>
                      {t(statusLabels[item.status])}
                    </span>
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.message}</p>
                  <p className="text-xs text-muted-foreground">
                    {t("Submitted")} {new Date(item.createdAt).toLocaleString()}
                  </p>
                  {item.adminResponse && (
                    <div className="rounded-md border border-primary/20 bg-primary/5 p-3">
                      <p className="text-xs font-semibold text-primary">{t("Response from GoldHire")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm">{item.adminResponse}</p>
                      {item.respondedAt && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {new Date(item.respondedAt).toLocaleString()}
                        </p>
                      )}
                    </div>
                  )}
                </article>
              ))}
            </div>

            {historyMeta && historyMeta.totalPages > 1 && (
              <div className="flex items-center justify-between">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!historyMeta.hasPreviousPage || historyLoading}
                  onClick={() => setHistoryPage((page) => page - 1)}
                >
                  {t("Previous")}
                </Button>
                <span className="text-xs text-muted-foreground">
                  {t("Page")} {historyMeta.page} {t("of")} {historyMeta.totalPages}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!historyMeta.hasNextPage || historyLoading}
                  onClick={() => setHistoryPage((page) => page + 1)}
                >
                  {t("Next")}
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
    </PublicOrAppLayout>
  );
};

export default Feedback;
