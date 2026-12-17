import { useCallback, useEffect, useState } from "react";
import { MessageSquare, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import {
  feedbackApi,
  type FeedbackCategory,
  type FeedbackItem,
  type FeedbackPagination,
  type FeedbackStatus,
  type FeedbackUser,
} from "@/lib/feedbackApi";

const categories: Array<{ value: FeedbackCategory; label: string }> = [
  { value: "feature_suggestion", label: "Feature suggestion" },
  { value: "bug_report", label: "Bug report" },
  { value: "user_experience", label: "User experience" },
  { value: "general_suggestion", label: "General suggestion" },
];

const statuses: FeedbackStatus[] = ["pending", "under_review", "resolved", "rejected"];

const isCategoryFilter = (value: string): value is FeedbackCategory | "" =>
  value === "" || categories.some((category) => category.value === value);
const isFeedbackStatus = (value: string): value is FeedbackStatus =>
  statuses.some((status) => status === value);

const statusStyles: Record<FeedbackStatus, string> = {
  pending: "bg-amber-500/10 text-amber-600",
  under_review: "bg-blue-500/10 text-blue-600",
  resolved: "bg-emerald-500/10 text-emerald-600",
  rejected: "bg-destructive/10 text-destructive",
};

const getUser = (submitter: FeedbackItem["submitterId"]): FeedbackUser | null =>
  submitter && typeof submitter === "object" ? submitter : null;

const FeedbackManagement = () => {
  const t = useT();
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [meta, setMeta] = useState<FeedbackPagination | null>(null);
  const [category, setCategory] = useState<FeedbackCategory | "">("");
  const [status, setStatus] = useState<FeedbackStatus | "">("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<FeedbackItem | null>(null);
  const [editStatus, setEditStatus] = useState<FeedbackStatus>("pending");
  const [adminResponse, setAdminResponse] = useState("");
  const [saving, setSaving] = useState(false);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const response = await feedbackApi.listAdmin({
        page,
        limit: 20,
        category: category || undefined,
        status: status || undefined,
      });
      setItems(response.data);
      setMeta(response.meta);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not load feedback."));
    } finally {
      setLoading(false);
    }
  }, [category, page, status, t]);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  const openFeedback = (item: FeedbackItem) => {
    setSelected(item);
    setEditStatus(item.status);
    setAdminResponse(item.adminResponse || "");
  };

  const saveFeedback = async () => {
    if (!selected) return;
    try {
      setSaving(true);
      await feedbackApi.updateAdmin(selected._id, {
        status: editStatus,
        adminResponse: adminResponse.trim(),
      });
      toast.success(t("Feedback updated."));
      setSelected(null);
      await loadFeedback();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not update feedback."));
    } finally {
      setSaving(false);
    }
  };

  const changeCategory = (value: string) => {
    if (!isCategoryFilter(value)) return;
    setPage(1);
    setCategory(value);
  };
  const changeStatus = (value: string) => {
    if (value !== "" && !isFeedbackStatus(value)) return;
    setPage(1);
    setStatus(value);
  };

  const selectedUser = selected ? getUser(selected.submitterId) : null;
  const selectedName = selectedUser
    ? `${selectedUser.firstName || ""} ${selectedUser.lastName || ""}`.trim()
    : selected?.submitterName || "";
  const selectedEmail = selectedUser?.email || selected?.contactEmail;

  return (
    <div className="space-y-5 animate-fade-in">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t("Feedback Management")}</h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Review feedback from visitors and registered users, update status, and respond.")}
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadFeedback()} disabled={loading}>
          <RefreshCw className={`mr-2 h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          {t("Refresh")}
        </Button>
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="admin-feedback-category">{t("Filter by category")}</Label>
          <select
            id="admin-feedback-category"
            value={category}
            onChange={(event) => changeCategory(event.target.value)}
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="">{t("All categories")}</option>
            {categories.map((item) => (
              <option key={item.value} value={item.value}>{t(item.label)}</option>
            ))}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-feedback-status">{t("Filter by status")}</Label>
          <select
            id="admin-feedback-status"
            value={status}
            onChange={(event) => changeStatus(event.target.value)}
            className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="">{t("All statuses")}</option>
            {statuses.map((item) => (
              <option key={item} value={item}>{t(item.replace("_", " "))}</option>
            ))}
          </select>
        </div>
      </div>

      {loading && items.length === 0 && (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">{t("Loading feedback...")}</p>
      )}
      {!loading && items.length === 0 && (
        <div className="card-elevated py-10 text-center text-sm text-muted-foreground">
          {t("No feedback matches these filters.")}
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => {
          const user = getUser(item.submitterId);
          const userName = user
            ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
            : item.submitterName;
          const email = user?.email || item.contactEmail;
          const categoryLabel = categories.find((entry) => entry.value === item.category)?.label || item.category;

          return (
            <article key={item._id} className="card-elevated space-y-3 p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{item.subject}</h2>
                    <Badge variant="outline" className="text-[10px]">{t(categoryLabel)}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {user ? t("Registered user") : t("Visitor")}
                    {userName && ` · ${userName}`}
                    {` · ${new Date(item.createdAt).toLocaleString()}`}
                    {email && (
                      <>
                        {" · "}
                        <a
                          className="font-medium text-primary underline underline-offset-2"
                          href={`mailto:${email}?subject=${encodeURIComponent(`GoldHire feedback: ${item.subject}`)}`}
                        >
                          {email}
                        </a>
                      </>
                    )}
                  </p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${statusStyles[item.status]}`}>
                  {t(item.status.replace("_", " "))}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm text-muted-foreground">{item.message}</p>
              {item.adminResponse && (
                <p className="line-clamp-2 rounded-md bg-muted/50 p-3 text-sm">
                  <span className="font-medium">{t("Admin response:")}</span> {item.adminResponse}
                </p>
              )}
              <div className="flex justify-end">
                <Button type="button" size="sm" variant="outline" onClick={() => openFeedback(item)}>
                  <MessageSquare className="mr-2 h-3.5 w-3.5" />
                  {t("Review and respond")}
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!meta.hasPreviousPage || loading}
            onClick={() => setPage((current) => current - 1)}
          >
            {t("Previous")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {t("Page")} {meta.page} {t("of")} {meta.totalPages} · {meta.total} {t("submissions")}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!meta.hasNextPage || loading}
            onClick={() => setPage((current) => current + 1)}
          >
            {t("Next")}
          </Button>
        </div>
      )}

      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && !saving && setSelected(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{selected?.subject || t("Review feedback")}</DialogTitle>
            <DialogDescription>
              {selected && `${t(categories.find((item) => item.value === selected.category)?.label || selected.category)} · ${new Date(selected.createdAt).toLocaleString()}`}
            </DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4 py-2">
              <div className="rounded-lg bg-muted/40 p-3 text-sm">
                <p className="whitespace-pre-wrap">{selected.message}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {selectedUser ? t("Registered user") : t("Visitor")}: {selectedName || t("Anonymous")}
                  {selectedEmail && (
                    <>
                      {" · "}
                      <a
                        className="font-medium text-primary underline underline-offset-2"
                        href={`mailto:${selectedEmail}?subject=${encodeURIComponent(`GoldHire feedback: ${selected.subject}`)}`}
                      >
                        {selectedEmail}
                      </a>
                    </>
                  )}
                </p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="feedback-admin-status">{t("Status")}</Label>
                <select
                  id="feedback-admin-status"
                  value={editStatus}
                  onChange={(event) => {
                    if (isFeedbackStatus(event.target.value)) setEditStatus(event.target.value);
                  }}
                  disabled={saving}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm"
                >
                  {statuses.map((item) => (
                    <option key={item} value={item}>{t(statusLabels[item])}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="feedback-admin-response">{t("Response to user")}</Label>
                <Textarea
                  id="feedback-admin-response"
                  value={adminResponse}
                  onChange={(event) => setAdminResponse(event.target.value)}
                  rows={5}
                  maxLength={5000}
                  disabled={saving}
                  placeholder={t("Write a response that will be visible to the submitter.")}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelected(null)} disabled={saving}>
              {t("Cancel")}
            </Button>
            <Button type="button" onClick={() => void saveFeedback()} disabled={saving || !selected}>
              {saving ? t("Saving...") : t("Save status and response")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

const statusLabels: Record<FeedbackStatus, string> = {
  pending: "Pending",
  under_review: "Under Review",
  resolved: "Resolved",
  rejected: "Rejected",
};

export default FeedbackManagement;
