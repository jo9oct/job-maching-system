import { useState } from "react";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import type { ReportItem } from "@/lib/mockApi";
import { useT } from "@/lib/language";

type ReportReason = ReportItem["reason"];

interface ReportContentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  targetType: "job" | "post" | "comment" | "user";
  targetId: string;
  targetTitle: string;
}

export const ReportContentDialog = ({
  open,
  onOpenChange,
  targetType,
  targetId,
  targetTitle,
}: ReportContentDialogProps) => {
  const t = useT();
  const { submitReport, candidate, professional } = useApp();
  const [reason, setReason] = useState<ReportReason>("inappropriate");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const urgentSafety = reason === "serious_threat";

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await submitReport({
        targetType,
        targetId,
        targetTitle,
        reason,
        description: description.trim(),
        reporterName: candidate.name || "Platform user",
        reporterEmail: professional.email || "",
      });
      toast.success(t("Report submitted"), {
        description: t("The moderation team will review this content."),
      });
      setDescription("");
      setReason("inappropriate");
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Failed to submit report."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-destructive/10 text-destructive">
            <AlertTriangle className="h-5 w-5" />
          </div>
          <DialogTitle>
            {t("Report")} {targetType === "job" ? t("job posting") : targetType === "user" ? t("profile") : targetType}
          </DialogTitle>
          <DialogDescription>
            Choose the reason that best describes the issue. Serious-threat reports require details and are sent to admins immediately.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div>
            <Label htmlFor={`report-content-reason-${targetId}`}>{t("Reason")}</Label>
            <Select value={reason} onValueChange={(value) => setReason(value as ReportReason)}>
              <SelectTrigger id={`report-content-reason-${targetId}`} className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="spam">{t("Spam or scam")}</SelectItem>
                <SelectItem value="fraud">{t("Fraud or misleading information")}</SelectItem>
                <SelectItem value="harassment">{t("Harassment or abuse")}</SelectItem>
                <SelectItem value="inappropriate">{t("Inappropriate content")}</SelectItem>
                <SelectItem value="serious_threat">{t("Serious threat to safety (urgent)")}</SelectItem>
                <SelectItem value="other">{t("Other issue")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor={`report-content-description-${targetId}`}>
              Details {urgentSafety ? "(required)" : "(optional)"}
            </Label>
            <Textarea
              id={`report-content-description-${targetId}`}
              rows={4}
              maxLength={5000}
              minLength={urgentSafety ? 20 : undefined}
              placeholder={t("Share any context that will help the moderators review this report.")}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              className="mt-1"
            />
            {urgentSafety && (
              <p className="mt-1 text-xs font-medium text-destructive">
                This report is sent to admins immediately. Include at least 20 characters describing the serious threat.
              </p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void handleSubmit()}
            disabled={submitting || (urgentSafety && description.trim().length < 20)}
          >
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Submit report
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
