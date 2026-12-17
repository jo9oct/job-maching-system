import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import type { Job } from "@/lib/mockData";
import { jobApi, mapEmploymentTypeToBackend } from "@/lib/jobApi";
import { useT } from "@/lib/language";
import { getErrorMessage } from "@/lib/errorMessage";

type PostJobFormState = {
  title: string;
  city: string;
  country: string;
  address: string;
  type: Job["type"];
  workMode: "onsite" | "remote" | "hybrid";
  experienceLevel: "entry" | "junior" | "mid" | "senior" | "lead";
  openings: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  salaryPeriod: "hourly" | "monthly" | "yearly" | "project";
  description: string;
  skills: string;
  requirements: string;
  responsibilities: string;
  benefits: string;
  applicationDeadline: string;
  status: "open" | "draft";
};

const createInitialFormState = (): PostJobFormState => ({
  title: "",
  city: "",
  country: "Ethiopia",
  address: "",
  type: "Full-time",
  workMode: "remote",
  experienceLevel: "mid",
  openings: "1",
  salaryMin: "",
  salaryMax: "",
  salaryCurrency: "ETB",
  salaryPeriod: "monthly",
  description: "",
  skills: "",
  requirements: "",
  responsibilities: "",
  benefits: "",
  applicationDeadline: "",
  status: "open",
});

const parseListLines = (raw: string): string[] =>
  raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*[-•*]\s*/, "").trim())
    .filter(Boolean);

const extractErrorMessage = (error: unknown, t: (phrase: string) => string): string => {
  if (error && typeof error === "object" && "response" in error) {
    const response = error.response;
    if (response && typeof response === "object" && "data" in response) {
      const data = response.data;
      if (data && typeof data === "object") {
        if ("errors" in data && Array.isArray(data.errors)) {
          const firstError: unknown = data.errors[0];
          if (firstError && typeof firstError === "object" && "message" in firstError &&
            typeof firstError.message === "string") {
            return firstError.message;
          }
        }
      }
    }
  }
  return getErrorMessage(error, t("Failed to post job."));
};

export const PostJobDialog = ({ trigger, onCreated }: { trigger: React.ReactNode; onCreated?: () => void }) => {
  const t = useT();
  const { postJob } = useApp();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState<PostJobFormState>(createInitialFormState);

  const reset = () => {
    setForm(createInitialFormState());
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = form.title.trim();
    const description = form.description.trim();

    if (title.length < 2) {
      toast.error(t("Job title must be at least 2 characters."));
      return;
    }

    if (description.length < 20) {
      toast.error(t("Description must be at least 20 characters."));
      return;
    }

    const openingsNum = Number(form.openings);
    if (!Number.isInteger(openingsNum) || openingsNum < 1) {
      toast.error(t("Number of openings must be at least 1."));
      return;
    }

    const minNum = form.salaryMin.trim() ? Number(form.salaryMin) : undefined;
    const maxNum = form.salaryMax.trim() ? Number(form.salaryMax) : undefined;
    if (
      (minNum !== undefined && (!Number.isFinite(minNum) || minNum < 0)) ||
      (maxNum !== undefined && (!Number.isFinite(maxNum) || maxNum < 0))
    ) {
      toast.error(t("Salary amounts must be valid non-negative numbers."));
      return;
    }
    if (minNum !== undefined && maxNum !== undefined && minNum > maxNum) {
      toast.error(t("Minimum salary cannot exceed maximum salary."));
      return;
    }

    const deadlineTime = form.applicationDeadline
      ? new Date(form.applicationDeadline).getTime()
      : null;
    if (deadlineTime !== null && (!Number.isFinite(deadlineTime) || deadlineTime <= Date.now())) {
      toast.error(t("Choose an application deadline in the future."));
      return;
    }

    const requirements = parseListLines(form.requirements);
    const responsibilities = parseListLines(form.responsibilities);
    const benefits = parseListLines(form.benefits);
    const skills = form.skills
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const salaryObj =
      minNum !== undefined || maxNum !== undefined
        ? {
            min: minNum ?? null,
            max: maxNum ?? null,
            currency: form.salaryCurrency || "ETB",
            period: form.salaryPeriod || "monthly",
          }
        : undefined;

    setLoading(true);
    try {
      const created = await jobApi.createJob({
        title,
        description,
        skills,
        requirements,
        responsibilities,
        benefits,
        employmentType: mapEmploymentTypeToBackend(form.type),
        workMode: form.workMode,
        experienceLevel: form.experienceLevel,
        openings: openingsNum,
        vacancies: openingsNum,
        applicationDeadline: form.applicationDeadline
          ? new Date(form.applicationDeadline).toISOString()
          : undefined,
        location: {
          city: form.city.trim(),
          country: form.country.trim() || "Ethiopia",
          address: form.address.trim(),
        },
        salary: salaryObj,
        status: form.status,
      });

      if (form.status === "open" && created.approvalStatus !== "pending") {
        postJob(created);
      }
      if (created.approvalStatus === "pending") {
        toast.success(t("Job submitted for admin approval."), {
          description: `${title} ${t("will appear publicly after it is approved.")}`,
        });
      } else {
        toast.success(
          form.status === "open" ? t("Job posted successfully!") : t("Job saved as draft!"),
          {
            description:
              form.status === "open"
                ? `${title} ${t("is now live in the database.")}`
                : `${title} ${t("has been saved to drafts.")}`,
          }
        );
      }
      onCreated?.();
      setOpen(false);
      reset();
    } catch (error) {
      toast.error(extractErrorMessage(error, t));
    } finally {
      setLoading(false);
    }
  };

  const localNow = new Date();
  localNow.setMinutes(localNow.getMinutes() - localNow.getTimezoneOffset());
  const minApplicationDeadline = localNow.toISOString().slice(0, 16);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("Post a new job")}</DialogTitle>
          <DialogDescription>
            {t("Provide complete role details, requirements, responsibilities, and benefits for better AI matching.")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} className="space-y-4">
          {/* Core Role Details */}
          <div className="space-y-3">
            <div>
              <Label htmlFor="job-title">{t("Job title")} *</Label>
              <Input
                id="job-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder={t("e.g. Junior Frontend Developer")}
                className="mt-1"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label>{t("Employment type")} *</Label>
                <Select
                  value={form.type}
                  onValueChange={(v) => setForm({ ...form, type: v as Job["type"] })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Full-time">{t("Full-time")}</SelectItem>
                    <SelectItem value="Part-time">{t("Part-time")}</SelectItem>
                    <SelectItem value="Contract">{t("Contract")}</SelectItem>
                    <SelectItem value="Temporary">{t("Temporary")}</SelectItem>
                    <SelectItem value="Internship">{t("Internship")}</SelectItem>
                    <SelectItem value="Freelance">{t("Freelance")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{t("Work mode")} *</Label>
                <Select
                  value={form.workMode}
                  onValueChange={(v) => setForm({ ...form, workMode: v as typeof form.workMode })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="onsite">{t("On-site")}</SelectItem>
                    <SelectItem value="hybrid">{t("Hybrid")}</SelectItem>
                    <SelectItem value="remote">{t("Remote")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label>{t("Experience level")} *</Label>
                <Select
                  value={form.experienceLevel}
                  onValueChange={(v) =>
                    setForm({ ...form, experienceLevel: v as typeof form.experienceLevel })
                  }
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="entry">{t("Entry level")}</SelectItem>
                    <SelectItem value="junior">{t("Junior")}</SelectItem>
                    <SelectItem value="mid">{t("Mid level")}</SelectItem>
                    <SelectItem value="senior">{t("Senior")}</SelectItem>
                    <SelectItem value="lead">{t("Lead")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* Location & Openings */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <Label htmlFor="job-city">{t("City")}</Label>
              <Input
                id="job-city"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder={t("e.g. Addis Ababa")}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="job-country">{t("Country")}</Label>
              <Input
                id="job-country"
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder={t("e.g. Ethiopia")}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="job-openings">{t("Openings / Vacancies")}</Label>
              <Input
                id="job-openings"
                type="number"
                min={1}
                max={10000}
                value={form.openings}
                onChange={(e) => setForm({ ...form, openings: e.target.value })}
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="job-address">{t("Street Address / Office Area (optional)")}</Label>
            <Input
              id="job-address"
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder={t("e.g. Bole Sub-city, Main Road")}
              className="mt-1"
            />
          </div>

          {/* Salary Range */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <Label htmlFor="salary-min">{t("Min Salary")}</Label>
              <Input
                id="salary-min"
                type="number"
                min={0}
                value={form.salaryMin}
                onChange={(e) => setForm({ ...form, salaryMin: e.target.value })}
                placeholder={t("e.g. 15000")}
                className="mt-1"
              />
            </div>

            <div>
              <Label htmlFor="salary-max">{t("Max Salary")}</Label>
              <Input
                id="salary-max"
                type="number"
                min={0}
                value={form.salaryMax}
                onChange={(e) => setForm({ ...form, salaryMax: e.target.value })}
                placeholder={t("e.g. 30000")}
                className="mt-1"
              />
            </div>

            <div>
              <Label>{t("Currency")}</Label>
              <Select
                value={form.salaryCurrency}
                onValueChange={(v) => setForm({ ...form, salaryCurrency: v })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ETB">ETB</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label>{t("Pay Period")}</Label>
              <Select
                value={form.salaryPeriod}
                onValueChange={(v) =>
                  setForm({ ...form, salaryPeriod: v as typeof form.salaryPeriod })
                }
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">{t("Monthly")}</SelectItem>
                  <SelectItem value="yearly">{t("Yearly")}</SelectItem>
                  <SelectItem value="hourly">{t("Hourly")}</SelectItem>
                  <SelectItem value="project">{t("Per Project")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Timeline & Status */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="job-application-deadline">{t("Application deadline (optional)")}</Label>
              <Input
                id="job-application-deadline"
                type="datetime-local"
                min={minApplicationDeadline}
                value={form.applicationDeadline}
                onChange={(e) => setForm({ ...form, applicationDeadline: e.target.value })}
                className="mt-1"
              />
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Applications close automatically after this date and time.")}
              </p>
            </div>

            <div>
              <Label>{t("Publish Status")}</Label>
              <Select
                value={form.status}
                onValueChange={(v) => setForm({ ...form, status: v as "open" | "draft" })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="open">{t("Publish immediately (Open)")}</SelectItem>
                  <SelectItem value="draft">{t("Save as Draft")}</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Skills & Description */}
          <div>
            <Label htmlFor="job-skills">{t("Required skills (comma separated)")}</Label>
            <Input
              id="job-skills"
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              placeholder={t("React, TypeScript, Tailwind CSS, Node.js")}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="job-description">{t("About the role / Description")} *</Label>
            <Textarea
              id="job-description"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              placeholder={t("Describe the role, team context, and what success looks like (min 20 characters)...")}
              className="mt-1"
              required
            />
          </div>

          {/* Requirements, Responsibilities, Benefits */}
          <div>
            <Label htmlFor="job-requirements">{t("Requirements (one per line)")}</Label>
            <Textarea
              id="job-requirements"
              value={form.requirements}
              onChange={(e) => setForm({ ...form, requirements: e.target.value })}
              rows={3}
              placeholder={t("Bachelor's degree in Computer Science or equivalent experience\n2+ years building production React applications\nStrong understanding of REST APIs and Git")}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="job-responsibilities">{t("Responsibilities (one per line)")}</Label>
            <Textarea
              id="job-responsibilities"
              value={form.responsibilities}
              onChange={(e) => setForm({ ...form, responsibilities: e.target.value })}
              rows={3}
              placeholder={t("Build and maintain responsive web interfaces\nCollaborate with backend engineers and product designers\nWrite clean, well-tested code and participate in code reviews")}
              className="mt-1"
            />
          </div>

          <div>
            <Label htmlFor="job-benefits">{t("Benefits & Perks (one per line)")}</Label>
            <Textarea
              id="job-benefits"
              value={form.benefits}
              onChange={(e) => setForm({ ...form, benefits: e.target.value })}
              rows={3}
              placeholder={t("Health and medical insurance coverage\nFlexible hybrid schedule & remote work allowance\nAnnual learning & certification stipend")}
              className="mt-1"
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={loading} onClick={() => setOpen(false)}>
              {t("Cancel")}
            </Button>
            <Button type="submit" disabled={loading} className="glow-gold">
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {loading ? t("Saving...") : form.status === "open" ? t("Publish job") : t("Save draft")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
