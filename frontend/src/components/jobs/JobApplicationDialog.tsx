import { useEffect, useMemo, useRef, useState } from "react";
import { Check, FileText, Loader2, Send, Upload } from "lucide-react";
import { toast } from "sonner";
import type { Job } from "@/lib/mockData";
import { useApp } from "@/store/AppStore";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { getApplicationDeadlineInfo } from "@/lib/jobDeadline";
import { useT } from "@/lib/language";

const resumeMimeTypes = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const resumeFileExtensions = /\.(pdf|doc|docx)$/i;

type Props = {
  job: Job;
  applied: boolean;
  size?: "sm" | "lg";
  className?: string;
};

export const JobApplicationDialog = ({
  job,
  applied,
  size = "sm",
  className,
}: Props) => {
  const t = useT();
  const { applyToJob, documents, uploadMediaFile } = useApp();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [description, setDescription] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [uploadedResume, setUploadedResume] = useState<{ url: string; name: string; type: string } | null>(null);
  const resumeInputRef = useRef<HTMLInputElement>(null);
  const [, setDeadlineCheck] = useState(0);
  const deadlineInfo = getApplicationDeadlineInfo(job.applicationDeadline);
  const deadlinePassed = deadlineInfo?.expired || false;

  useEffect(() => {
    if (!job.applicationDeadline) return;

    let timeoutId: number | undefined;
    const checkDeadline = () => {
      const remaining = new Date(job.applicationDeadline).getTime() - Date.now();
      if (!Number.isFinite(remaining)) return;
      if (remaining <= 0) {
        setDeadlineCheck((current) => current + 1);
        return;
      }
      timeoutId = window.setTimeout(checkDeadline, Math.min(remaining, 2_147_483_647));
    };

    checkDeadline();
    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
    };
  }, [job.applicationDeadline]);

  const resumes = useMemo(() => {
    const options = documents.flatMap((document) =>
      document.kind === "CV/Resume" && document.url
        ? [{ url: document.url, name: document.name, type: "CV/Resume" as const }]
        : []
    );
    if (uploadedResume) options.push(uploadedResume);
    return Array.from(new Map(options.map((option) => [option.url, option])).values());
  }, [documents, uploadedResume]);

  const openForm = () => {
    setDescription("");
    setResumeUrl("");
    setUploadedResume(null);
    setOpen(true);
  };

  const uploadResume = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    const supportedType = resumeMimeTypes.has(file.type) ||
      (!file.type && resumeFileExtensions.test(file.name));
    if (!supportedType) {
      toast.error(t("Choose a PDF, DOC, or DOCX resume."));
      return;
    }

    setUploadingResume(true);
    try {
      const uploadedResume = await uploadMediaFile(file);
      setResumeUrl(uploadedResume.url);
      setUploadedResume({ url: uploadedResume.url, name: uploadedResume.name, type: "Document" });
      toast.success(`${uploadedResume.name} ${t("uploaded and selected.")}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not upload the resume."));
    } finally {
      setUploadingResume(false);
    }
  };

  const submitApplication = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (getApplicationDeadlineInfo(job.applicationDeadline)?.expired) {
      toast.error(t("The application deadline has passed."));
      setOpen(false);
      return;
    }

    const applicationDescription = description.trim();
    if (!applicationDescription) {
      toast.error(t("Add a description before submitting your application."));
      return;
    }

    setSubmitting(true);
    try {
      await applyToJob(job.id, {
        coverLetter: applicationDescription,
        resumeUrl: resumeUrl || uploadedResume?.url || undefined,
      });
      toast.success(t("Application submitted!"), {
        description: `${t("Applied to")} ${job.title} ${t("at")} ${job.company}`,
      });
      setOpen(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not submit your application."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Button
        size={size}
        className={className}
        onClick={openForm}
        disabled={applied || deadlinePassed}
        variant={applied || deadlinePassed ? "secondary" : "default"}
        title={deadlinePassed ? t("The application deadline has passed.") : undefined}
      >
        {applied ? <><Check className="mr-2 h-4 w-4" />{t("Applied")}</> : deadlinePassed ? t("Applications closed") : t("Apply")}
      </Button>
      {deadlineInfo && (
        <span className={`text-xs ${deadlinePassed ? "text-destructive" : "text-muted-foreground"}`}>
          {deadlinePassed
            ? <>{t("Applications closed")} {deadlineInfo.formatted}</>
            : <>{t("Apply by")} {deadlineInfo.formatted}</>}
        </span>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <div className="mb-1 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
              <Send className="h-5 w-5" />
            </div>
            <DialogTitle>{t("Apply to")} {job.title}</DialogTitle>
            <DialogDescription>
              {t("Describe your interest in the role. This description is required; attaching a resume is optional.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={submitApplication} className="space-y-4 py-2">
            <div>
              <Label htmlFor={`application-description-${job.id}`}>
                {t("Application description (required)")}
              </Label>
              <Textarea
                id={`application-description-${job.id}`}
                rows={6}
                maxLength={10000}
                required
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder={t("Tell the employer about your relevant experience and why you're interested in this job.")}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor={`application-resume-${job.id}`}>{t("Resume (optional)")}</Label>
              <div className="mt-1 flex flex-col gap-2 sm:flex-row">
                <Select value={resumeUrl} onValueChange={setResumeUrl}>
                  <SelectTrigger id={`application-resume-${job.id}`} disabled={uploadingResume || submitting}>
                    <SelectValue placeholder={t("Choose a saved resume")} />
                  </SelectTrigger>
                  <SelectContent>
                    {resumes.map((resume) => (
                      <SelectItem key={resume.url} value={resume.url}>
                        {resume.name} ({resume.type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <input
                  ref={resumeInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  aria-label={t("Upload a resume from your device")}
                  className="sr-only"
                  disabled={uploadingResume || submitting}
                  onChange={uploadResume}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="shrink-0"
                  disabled={uploadingResume || submitting}
                  onClick={() => resumeInputRef.current?.click()}
                >
                  {uploadingResume
                    ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    : <Upload className="mr-2 h-4 w-4" />}
                  {uploadingResume ? t("Uploading...") : t("Upload from device")}
                </Button>
              </div>
              {resumes.length === 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("No saved resumes yet. Choose a file from your device or apply with a description only.")}
                </p>
              )}
              {uploadedResume && (!resumeUrl || resumeUrl === uploadedResume.url) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("Selected resume:")} {uploadedResume.name}
                </p>
              )}
              {(resumeUrl || uploadedResume) && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="mt-1 px-0 text-muted-foreground"
                  onClick={() => {
                    setResumeUrl("");
                    setUploadedResume(null);
                  }}
                >
                  <FileText className="mr-1.5 h-3.5 w-3.5" />{t("Remove resume")}
                </Button>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline"               disabled={submitting || uploadingResume} onClick={() => setOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button type="submit" className="glow-gold" disabled={submitting || uploadingResume || !description.trim() || deadlinePassed}>
                {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {submitting ? t("Submitting...") : deadlinePassed ? t("Applications closed") : t("Submit application")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
};
