import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Briefcase, Eye, Loader2, MapPin, Pencil, Plus, RefreshCw, Send, Trash2, Users } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { PostJobDialog } from "@/components/jobs/PostJobDialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { jobApi, type BackendJob } from "@/lib/jobApi";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import { useT } from "@/lib/language";

type EditJobForm = {
  title: string;
  description: string;
  employmentType: string;
  workMode: string;
  experienceLevel: "entry" | "junior" | "mid" | "senior" | "lead";
  city: string;
  country: string;
  address: string;
  openings: string;
  skills: string;
  salaryMin: string;
  salaryMax: string;
  salaryCurrency: string;
  salaryPeriod: string;
  applicationDeadline: string;
  requirements: string;
  responsibilities: string;
  benefits: string;
};

const createEditForm = (job: BackendJob): EditJobForm => {
  const deadline = job.applicationDeadline ? new Date(job.applicationDeadline) : null;
  const localDeadline = deadline && !Number.isNaN(deadline.getTime())
    ? new Date(deadline.getTime() - deadline.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    : "";
  return {
    title: job.title,
    description: job.description,
    employmentType: job.employmentType,
    workMode: job.workMode,
    experienceLevel: job.experienceLevel,
    city: job.location?.city || "",
    country: job.location?.country || "",
    address: job.location?.address || "",
    openings: String(job.vacancies || 1),
    skills: (job.skills || []).join(", "),
    salaryMin: job.salary?.min == null ? "" : String(job.salary.min),
    salaryMax: job.salary?.max == null ? "" : String(job.salary.max),
    salaryCurrency: job.salary?.currency || "ETB",
    salaryPeriod: job.salary?.period || "monthly",
    applicationDeadline: localDeadline,
    requirements: (job.requirements || []).join("\n"),
    responsibilities: (job.responsibilities || []).join("\n"),
    benefits: (job.benefits || []).join("\n"),
  };
};

const MyJobs = () => {
  const t = useT();
  const loadErrorMessage = t("Unable to load your job listings.");
  const { refreshJobs } = useApp();
  const [jobs, setJobs] = useState<BackendJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalJobs, setTotalJobs] = useState(0);
  const [updatingJobId, setUpdatingJobId] = useState<string | null>(null);
  const [editingJob, setEditingJob] = useState<BackendJob | null>(null);
  const [editForm, setEditForm] = useState<EditJobForm | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingJob, setDeletingJob] = useState<BackendJob | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [reviewReasons, setReviewReasons] = useState<Record<string, string>>({});
  const [reviewingJobId, setReviewingJobId] = useState<string | null>(null);

  const loadJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await jobApi.getMyJobs({
        page,
        limit: 10,
        status: statusFilter === "all" ? undefined : statusFilter,
      });
      setJobs(result.jobs);
      setTotalPages(Math.max(1, result.meta?.totalPages || 1));
      setTotalJobs(result.meta?.total ?? result.jobs.length);
    } catch (loadError) {
      const message = loadError instanceof Error ? loadError.message : loadErrorMessage;
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, loadErrorMessage]);

  useEffect(() => {
    void loadJobs();
  }, [loadJobs]);

  const filteredJobs = jobs;
  const openCount = jobs.filter((job) => job.status === "open" || job.status === "published").length;
  const applicantCount = jobs.reduce((sum, job) => sum + (job.applicationCount || 0), 0);
  const pageNumbers = Array.from(
    { length: Math.min(5, totalPages) },
    (_, index) => Math.max(1, Math.min(page - 2, totalPages - 4)) + index
  );

  const updateStatus = async (job: BackendJob, status: "open" | "draft" | "closed" | "filled" | "archived") => {
    setUpdatingJobId(job._id);
    try {
      await jobApi.changeJobStatus(job._id, status);
      await refreshJobs();
      await loadJobs();
      toast.success(`${job.title} ${t("is now")} ${t(status.charAt(0).toUpperCase() + status.slice(1))}.`);
    } catch (updateError) {
      toast.error(updateError instanceof Error ? updateError.message : t("Unable to update this job."));
    } finally {
      setUpdatingJobId(null);
    }
  };

  const submitReviewRequest = async (job: BackendJob) => {
    const reason = (reviewReasons[job._id] || "").trim();
    if (reason.length < 10) {
      toast.error(t("Explain why this listing should be reviewed (at least 10 characters)."));
      return;
    }

    setReviewingJobId(job._id);
    try {
      const response = await jobApi.createJobReviewRequest(job._id, reason);
      setJobs((current) => current.map((item) => item._id === job._id ? response.data.job : item));
      setReviewReasons((current) => ({ ...current, [job._id]: "" }));
      toast.success(t("Review request sent to the admin team."));
    } catch (reviewError) {
      toast.error(reviewError instanceof Error ? reviewError.message : t("Unable to submit the review request."));
    } finally {
      setReviewingJobId(null);
    }
  };

  const saveJobChanges = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editingJob || !editForm) return;
    const title = editForm.title.trim();
    const description = editForm.description.trim();
    if (title.length < 2) {
      toast.error(t("Job title must be at least 2 characters."));
      return;
    }
    const openings = Number(editForm.openings);
    if (!Number.isInteger(openings) || openings < 1) {
      toast.error(t("Number of openings must be at least 1."));
      return;
    }
    if (description.length < 20) {
      toast.error(t("Description must be at least 20 characters."));
      return;
    }

    const min = editForm.salaryMin.trim() ? Number(editForm.salaryMin) : undefined;
    const max = editForm.salaryMax.trim() ? Number(editForm.salaryMax) : undefined;
    if ((min !== undefined && (!Number.isFinite(min) || min < 0)) ||
        (max !== undefined && (!Number.isFinite(max) || max < 0)) ||
        (min !== undefined && max !== undefined && min > max)) {
      toast.error(t("Enter a valid salary range."));
      return;
    }

    setSavingEdit(true);
    try {
      await jobApi.updateJob(editingJob._id, {
        title,
        description,
        employmentType: editForm.employmentType as BackendJob["employmentType"],
        workMode: editForm.workMode as BackendJob["workMode"],
        experienceLevel: editForm.experienceLevel as BackendJob["experienceLevel"],
        location: { city: editForm.city.trim(), country: editForm.country.trim(), address: editForm.address.trim() },
        openings,
        vacancies: openings,
        skills: editForm.skills.split(",").map((skill) => skill.trim()).filter(Boolean),
        salary: min !== undefined || max !== undefined
          ? {
              min: min ?? null,
              max: max ?? null,
              currency: editForm.salaryCurrency.trim() || "ETB",
              period: editForm.salaryPeriod as "hourly" | "monthly" | "yearly" | "project",
            }
          : undefined,
        applicationDeadline: editForm.applicationDeadline
          ? new Date(editForm.applicationDeadline).toISOString()
          : null,
        requirements: editForm.requirements.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        responsibilities: editForm.responsibilities.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
        benefits: editForm.benefits.split(/\r?\n/).map((item) => item.trim()).filter(Boolean),
      });
      await refreshJobs();
      toast.success(t("Job listing updated."));
      setEditingJob(null);
      setEditForm(null);
      await loadJobs();
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : t("Unable to update this job."));
    } finally {
      setSavingEdit(false);
    }
  };

  const confirmDeleteJob = async () => {
    if (!deletingJob) return;
    setDeleting(true);
    try {
      await jobApi.deleteJob(deletingJob._id);
      await refreshJobs();
      toast.success(`${deletingJob.title} ${t("was deleted.")}`);
      setDeletingJob(null);
      if (jobs.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        await loadJobs();
      }
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : t("Unable to delete this job."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout right={false}>
      <div className="space-y-5">
        <section className="relative overflow-hidden rounded-3xl border border-primary/15 bg-gradient-to-br from-primary/15 via-card to-card p-6 sm:p-8">
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
            <div>
              <Badge variant="outline" className="mb-3 border-primary/30 text-primary">{t("Employer workspace")}</Badge>
              <h1 className="text-3xl font-bold tracking-tight">{t("My Jobs")}</h1>
              <p className="mt-2 max-w-xl text-sm text-muted-foreground">
                {t("Review and manage only the jobs you posted. Browse every employer's openings separately.")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" asChild>
                <Link to="/jobs"><Briefcase className="mr-2 h-4 w-4" />{t("Browse Jobs")}</Link>
              </Button>
              <PostJobDialog
                onCreated={() => void loadJobs()}
                trigger={<Button><Plus className="mr-2 h-4 w-4" />{t("Post a Job")}</Button>}
              />
            </div>
          </div>
          <Briefcase className="absolute -bottom-8 -right-4 h-40 w-40 rotate-12 text-primary/10" />
        </section>

        <section className="grid gap-3 sm:grid-cols-3">
          <SummaryCard label={t("Listings on this page")} value={jobs.length} icon={<Briefcase className="h-5 w-5" />} />
          <SummaryCard label={t("Open jobs on this page")} value={openCount} icon={<Eye className="h-5 w-5" />} />
          <SummaryCard label={t("Applicants on this page")} value={applicantCount} icon={<Users className="h-5 w-5" />} />
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{t("Your job listings")}</h2>
            <p className="text-xs text-muted-foreground">{totalJobs} {totalJobs === 1 ? t("listing") : t("listings")} · {t("page")} {page} {t("of")} {totalPages}</p>
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label={t("Filter jobs by status")}
              value={statusFilter}
              onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}
              className="h-9 rounded-md border border-border bg-background px-3 text-sm"
            >
              <option value="all">{t("All statuses")}</option>
              <option value="open">{t("Open")}</option>
              <option value="published">{t("Published")}</option>
              <option value="draft">{t("Draft")}</option>
              <option value="paused">{t("Paused")}</option>
              <option value="closed">{t("Closed")}</option>
              <option value="filled">{t("Filled")}</option>
              <option value="archived">{t("Archived")}</option>
              <option value="expired">{t("Expired")}</option>
            </select>
            <Button variant="outline" size="icon" aria-label={t("Refresh my jobs")} onClick={() => void loadJobs()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="card-elevated p-12 text-center text-sm text-muted-foreground">{t("Loading your job listings...")}</div>
        ) : error ? (
          <div role="alert" className="card-elevated space-y-3 p-8 text-center">
            <p className="text-sm text-destructive">{error}</p>
            <Button variant="outline" onClick={() => void loadJobs()}><RefreshCw className="mr-2 h-4 w-4" />{t("Try again")}</Button>
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="card-elevated p-10 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Briefcase className="h-7 w-7" />
            </div>
            <h3 className="mt-4 font-semibold">{statusFilter !== "all" ? t("No listings in this status") : t("You haven't posted a job yet")}</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              {statusFilter !== "all" ? t("Choose another status filter to see your other listings.") : t("Create your first listing to start receiving applications.")}
            </p>
            {statusFilter === "all" && (
              <PostJobDialog
                onCreated={() => void loadJobs()}
                trigger={<Button className="mt-4"><Plus className="mr-2 h-4 w-4" />{t("Post your first job")}</Button>}
              />
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredJobs.map((job) => (
              <article key={job._id} className="card-elevated flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold">{job.title}</h3>
                    <Badge variant={job.status === "open" || job.status === "published" ? "default" : "secondary"} className="capitalize">
                      {job.approvalStatus === "pending" ? t("Awaiting approval") : t(job.status.charAt(0).toUpperCase() + job.status.slice(1))}
                    </Badge>
                    {job.isBlocked && <Badge variant="destructive">{t("Blocked")}</Badge>}
                    {!job.isBlocked && job.reviewRequest?.status === "approved" && (
                      <Badge variant="outline" className="text-emerald-600">{t("Review approved")}</Badge>
                    )}
                  </div>
                  {job.approvalStatus === "pending" && (
                    <p className="text-sm text-muted-foreground">
                      {t("This listing will be published after an administrator approves it.")}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{[job.location?.city, job.location?.country].filter(Boolean).join(", ") || t("Location not specified")}</span>
                    <span>{job.employmentType?.replace("_", " ") || t("Job")} · {job.workMode || t("Work mode not specified")}</span>
                    <span>{job.applicationCount || 0} {t("applicants")}</span>
                    <span>{t("Posted")} {new Date(job.createdAt).toLocaleDateString()}</span>
                  </div>
                  {job.isBlocked && (
                    <div className="space-y-3 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
                        <div className="space-y-1">
                          <p className="text-sm font-medium text-destructive">{t("This listing was blocked by the admin team.")}</p>
                          <p className="text-sm text-muted-foreground">
                            <span className="font-medium text-foreground">{t("Reason:")} </span>
                            {job.blockReason || t("No reason was provided.")}
                          </p>
                        </div>
                      </div>
                      {job.reviewRequest?.status === "pending" ? (
                        <div className="rounded-md bg-background/70 p-3 text-sm">
                          <p className="font-medium">{t("Review request pending")}</p>
                          <p className="mt-1 text-muted-foreground">{job.reviewRequest.reason}</p>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {job.reviewRequest?.status === "rejected" && (
                            <div className="rounded-md bg-background/70 p-3 text-sm">
                              <p className="font-medium">{t("Previous review was not approved")}</p>
                              {job.reviewRequest.decisionReason && (
                                <p className="mt-1 text-muted-foreground">{job.reviewRequest.decisionReason}</p>
                              )}
                            </div>
                          )}
                          <Label htmlFor={`review-reason-${job._id}`}>{t("Request a review")}</Label>
                          <Textarea
                            id={`review-reason-${job._id}`}
                            value={reviewReasons[job._id] || ""}
                            onChange={(event) => setReviewReasons((current) => ({
                              ...current,
                              [job._id]: event.target.value,
                            }))}
                            maxLength={1000}
                            rows={3}
                            placeholder={t("Explain why this job posting should be reviewed.")}
                          />
                          <Button
                            size="sm"
                            onClick={() => void submitReviewRequest(job)}
                            disabled={reviewingJobId === job._id}
                          >
                            {reviewingJobId === job._id
                              ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                              : <Send className="mr-2 h-4 w-4" />}
                            {t("Submit review request")}
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/jobs/${job._id}`}>{t("View listing")}</Link>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setEditingJob(job);
                      setEditForm(createEditForm(job));
                    }}
                  >
                    <Pencil className="mr-1.5 h-3.5 w-3.5" />{t("Edit")}
                  </Button>
                  {job.status === "open" || job.status === "published" ? (
                    <Button variant="outline" size="sm" onClick={() => void updateStatus(job, "closed")} disabled={updatingJobId === job._id}>
                      {t("Close job")}
                    </Button>
                  ) : (job.status === "draft" && job.approvalStatus !== "pending") || job.status === "closed" ? (
                    <Button size="sm" onClick={() => void updateStatus(job, "open")} disabled={updatingJobId === job._id}>
                      {t("Publish job")}
                    </Button>
                  ) : null}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => setDeletingJob(job)}
                    disabled={deleting}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />{t("Delete")}
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
        {!loading && !error && totalPages > 1 && (
          <nav aria-label={t("My job listing pages")} className="flex flex-wrap items-center justify-center gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>
              {t("Previous")}
            </Button>
            {pageNumbers.map((pageNumber) => (
              <Button
                key={pageNumber}
                variant={pageNumber === page ? "default" : "outline"}
                size="icon"
                aria-current={pageNumber === page ? "page" : undefined}
                aria-label={`${t("Go to page")} ${pageNumber}`}
                onClick={() => setPage(pageNumber)}
              >
                {pageNumber}
              </Button>
            ))}
            <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page === totalPages}>
              {t("Next")}
            </Button>
          </nav>
        )}
      </div>

      <Dialog
        open={Boolean(editingJob)}
        onOpenChange={(open) => {
          if (!open && !savingEdit) {
            setEditingJob(null);
            setEditForm(null);
          }
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <form onSubmit={saveJobChanges} className="space-y-4">
            <DialogHeader>
              <DialogTitle>{t("Edit job listing")}</DialogTitle>
              <DialogDescription>{t("Update the details candidates see on your job posting.")}</DialogDescription>
            </DialogHeader>
            {editForm && (
              <>
                <div>
                  <Label htmlFor="edit-job-title">{t("Job title")}</Label>
                  <Input id="edit-job-title" className="mt-1" value={editForm.title} onChange={(event) => setEditForm({ ...editForm, title: event.target.value })} required />
                </div>
                <div>
                  <Label htmlFor="edit-job-description">{t("Description")}</Label>
                  <Textarea id="edit-job-description" rows={5} className="mt-1" value={editForm.description} onChange={(event) => setEditForm({ ...editForm, description: event.target.value })} required />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="edit-job-type">{t("Employment type")}</Label>
                    <select id="edit-job-type" value={editForm.employmentType} onChange={(event) => setEditForm({ ...editForm, employmentType: event.target.value })} className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm">
                      <option value="full_time">{t("Full-time")}</option><option value="part_time">{t("Part-time")}</option><option value="contract">{t("Contract")}</option><option value="temporary">{t("Temporary")}</option><option value="internship">{t("Internship")}</option><option value="freelance">{t("Freelance")}</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="edit-job-mode">{t("Work mode")}</Label>
                    <select id="edit-job-mode" value={editForm.workMode} onChange={(event) => setEditForm({ ...editForm, workMode: event.target.value })} className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm">
                      <option value="onsite">{t("On-site")}</option><option value="remote">{t("Remote")}</option><option value="hybrid">{t("Hybrid")}</option>
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="edit-job-experience">{t("Experience level")}</Label>
                    <select id="edit-job-experience" value={editForm.experienceLevel} onChange={(event) => setEditForm({ ...editForm, experienceLevel: event.target.value })} className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm">
                      <option value="entry">{t("Entry")}</option><option value="junior">{t("Junior")}</option><option value="mid">{t("Mid")}</option><option value="senior">{t("Senior")}</option><option value="lead">{t("Lead")}</option>
                    </select>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div><Label htmlFor="edit-job-city">{t("City")}</Label><Input id="edit-job-city" className="mt-1" value={editForm.city} onChange={(event) => setEditForm({ ...editForm, city: event.target.value })} /></div>
                  <div><Label htmlFor="edit-job-country">{t("Country")}</Label><Input id="edit-job-country" className="mt-1" value={editForm.country} onChange={(event) => setEditForm({ ...editForm, country: event.target.value })} /></div>
                  <div><Label htmlFor="edit-job-openings">{t("Openings")}</Label><Input id="edit-job-openings" type="number" min="1" step="1" className="mt-1" value={editForm.openings} onChange={(event) => setEditForm({ ...editForm, openings: event.target.value })} required /></div>
                </div>
                <div><Label htmlFor="edit-job-address">{t("Street address")}</Label><Input id="edit-job-address" className="mt-1" value={editForm.address} onChange={(event) => setEditForm({ ...editForm, address: event.target.value })} /></div>
                <div>
                  <Label htmlFor="edit-job-skills">{t("Skills (comma-separated)")}</Label>
                  <Input id="edit-job-skills" className="mt-1" value={editForm.skills} onChange={(event) => setEditForm({ ...editForm, skills: event.target.value })} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><Label htmlFor="edit-job-salary-min">{t("Minimum salary")}</Label><Input id="edit-job-salary-min" type="number" min="0" className="mt-1" value={editForm.salaryMin} onChange={(event) => setEditForm({ ...editForm, salaryMin: event.target.value })} /></div>
                  <div><Label htmlFor="edit-job-salary-max">{t("Maximum salary")}</Label><Input id="edit-job-salary-max" type="number" min="0" className="mt-1" value={editForm.salaryMax} onChange={(event) => setEditForm({ ...editForm, salaryMax: event.target.value })} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div><Label htmlFor="edit-job-currency">{t("Currency")}</Label><Input id="edit-job-currency" className="mt-1" value={editForm.salaryCurrency} onChange={(event) => setEditForm({ ...editForm, salaryCurrency: event.target.value })} /></div>
                  <div>
                    <Label htmlFor="edit-job-period">{t("Salary period")}</Label>
                    <select id="edit-job-period" value={editForm.salaryPeriod} onChange={(event) => setEditForm({ ...editForm, salaryPeriod: event.target.value })} className="mt-1 h-10 w-full rounded-md border border-border bg-background px-3 text-sm">
                      <option value="hourly">{t("Hourly")}</option><option value="monthly">{t("Monthly")}</option><option value="yearly">{t("Yearly")}</option><option value="project">{t("Project")}</option>
                    </select>
                  </div>
                  <div><Label htmlFor="edit-job-deadline">{t("Application deadline")}</Label><Input id="edit-job-deadline" type="datetime-local" className="mt-1" value={editForm.applicationDeadline} onChange={(event) => setEditForm({ ...editForm, applicationDeadline: event.target.value })} /></div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <div><Label htmlFor="edit-job-requirements">{t("Requirements (one per line)")}</Label><Textarea id="edit-job-requirements" rows={3} className="mt-1" value={editForm.requirements} onChange={(event) => setEditForm({ ...editForm, requirements: event.target.value })} /></div>
                  <div><Label htmlFor="edit-job-responsibilities">{t("Responsibilities (one per line)")}</Label><Textarea id="edit-job-responsibilities" rows={3} className="mt-1" value={editForm.responsibilities} onChange={(event) => setEditForm({ ...editForm, responsibilities: event.target.value })} /></div>
                  <div><Label htmlFor="edit-job-benefits">{t("Benefits (one per line)")}</Label><Textarea id="edit-job-benefits" rows={3} className="mt-1" value={editForm.benefits} onChange={(event) => setEditForm({ ...editForm, benefits: event.target.value })} /></div>
                </div>
              </>
            )}
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setEditingJob(null); setEditForm(null); }} disabled={savingEdit}>{t("Cancel")}</Button>
              <Button type="submit" disabled={savingEdit}>
                {savingEdit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {t("Save changes")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deletingJob)} onOpenChange={(open) => !open && !deleting && setDeletingJob(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete this job listing?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("This permanently removes")} “{deletingJob?.title}”. {t("This action cannot be undone.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                void confirmDeleteJob();
              }}
            >
              {deleting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("Delete job")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

const SummaryCard = ({ label, value, icon }: { label: string; value: number; icon: ReactNode }) => (
  <div className="card-elevated flex items-center justify-between p-4">
    <div>
      <p className="text-2xl font-bold">{value.toLocaleString()}</p>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
    <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">{icon}</div>
  </div>
);

export default MyJobs;
