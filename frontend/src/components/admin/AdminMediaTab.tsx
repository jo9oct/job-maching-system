import { useEffect, useState } from "react";
import { Ban, Eye, FileImage, Loader2, Play, RefreshCw, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { adminApi, type AdminMediaPost } from "@/lib/adminApi";
import { toast } from "sonner";
import { useT } from "@/lib/language";

const ownerName = (post: AdminMediaPost, t: (phrase: string) => string) =>
  `${post.owner?.firstName || ""} ${post.owner?.lastName || ""}`.trim() ||
  post.owner?.email ||
  t("Unknown owner");

const getSafeMediaUrl = (value: string) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

interface AdminMediaTabProps {
  focusPost?: AdminMediaPost | null;
  onFocusPostHandled?: () => void;
}

export const AdminMediaTab = ({ focusPost, onFocusPostHandled }: AdminMediaTabProps) => {
  const t = useT();
  const [posts, setPosts] = useState<AdminMediaPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState<"all" | "active" | "blocked" | "review" | "removed">("all");
  const [search, setSearch] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedPost, setSelectedPost] = useState<AdminMediaPost | null>(null);
  const [blockingPost, setBlockingPost] = useState<AdminMediaPost | null>(null);
  const [blockReason, setBlockReason] = useState("");
  const [decisionReason, setDecisionReason] = useState("");
  const [moderating, setModerating] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    adminApi.listMediaPosts({
      page,
      limit: 20,
      status: status === "all" ? undefined : status,
      search: search.trim() || undefined,
    })
      .then((response) => {
        if (active) {
          setPosts(response.data || []);
          setTotalPages(Math.max(1, response.meta?.totalPages || 1));
        }
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(error instanceof Error ? error.message : t("Unable to load media posts."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [page, status, search, refreshKey, t]);

  useEffect(() => {
    if (!focusPost) return;
    setSelectedPost(focusPost);
    setDecisionReason("");
    onFocusPostHandled?.();
  }, [focusPost, onFocusPostHandled]);

  const setPostBlocked = async (post: AdminMediaPost, blocked: boolean, reason = "") => {
    if (moderating) return;
    if (blocked && reason.trim().length < 10) {
      toast.error(t("Enter a block reason with at least 10 characters."));
      return;
    }
    setModerating(true);
    try {
      const response = await adminApi.setMediaPostBlocked(post._id, blocked, reason.trim());
      const updatedPost = { ...post, ...response.data, reportCount: post.reportCount };
      toast.success(blocked ? t("Post blocked.") : t("Post unblocked."));
      setSelectedPost((current) => current?._id === post._id ? updatedPost : current);
      setPosts((current) => current.map((item) => item._id === post._id ? updatedPost : item));
      setBlockingPost(null);
      setBlockReason("");
      setRefreshKey((current) => current + 1);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to update this post."));
    } finally {
      setModerating(false);
    }
  };

  const decideReview = async (decision: "approve" | "reject") => {
    if (!selectedPost || moderating) return;
    setModerating(true);
    try {
      const response = await adminApi.decideMediaPostReview(
        selectedPost._id,
        decision,
        decisionReason.trim(),
      );
      const updatedPost = { ...selectedPost, ...response.data, reportCount: selectedPost.reportCount };
      setSelectedPost(updatedPost);
      setPosts((current) => current.map((item) => item._id === selectedPost._id ? updatedPost : item));
      setDecisionReason("");
      setRefreshKey((current) => current + 1);
      toast.success(decision === "approve" ? t("Review approved; post unblocked.") : t("Review rejected; post remains blocked."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to decide this review request."));
    } finally {
      setModerating(false);
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <FileImage className="h-5 w-5 text-primary" />
            <h1 className="text-2xl font-bold tracking-tight">{t("Media Posts")}</h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{t("Review posts, manage blocks, and decide creator review requests.")}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setRefreshKey((current) => current + 1)} disabled={loading}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh
        </Button>
      </header>

      <section className="card-elevated grid gap-3 p-4 sm:grid-cols-[1fr_220px]">
        <div>
          <Label htmlFor="admin-media-search">{t("Search post text or media URL")}</Label>
          <Input
            id="admin-media-search"
            className="mt-1"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder={t("Search media posts")}
          />
        </div>
        <div>
          <Label htmlFor="admin-media-status">{t("Status")}</Label>
          <Select value={status} onValueChange={(value) => {
            if (value === "all" || value === "active" || value === "blocked" || value === "removed" || value === "review") {
              setStatus(value);
              setPage(1);
            }
          }}>
            <SelectTrigger id="admin-media-status" className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("All posts")}</SelectItem>
              <SelectItem value="active">{t("Active")}</SelectItem>
              <SelectItem value="blocked">{t("Blocked")}</SelectItem>
              <SelectItem value="review">{t("Review requested")}</SelectItem>
              <SelectItem value="removed">{t("Removed")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </section>

      <section className="card-elevated divide-y divide-border overflow-hidden">
        {loading && posts.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground"><Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />{t("Loading posts…")}</div>
        ) : posts.length === 0 ? (
          <div className="p-10 text-center text-sm text-muted-foreground">{t("No posts match these filters.")}</div>
        ) : posts.map((post) => (
          <article key={post._id} className="flex flex-col justify-between gap-4 p-4 md:flex-row md:items-center">
            <div className="flex min-w-0 items-start gap-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted">
                {post.media?.some((media) => media.type === "video" || media.resourceType === "video")
                  ? <Video className="h-5 w-5 text-muted-foreground" />
                  : <FileImage className="h-5 w-5 text-muted-foreground" />}
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={post.isBlocked || post.deletedAt ? "destructive" : "default"}>
                    {post.isBlocked
                      ? t("Blocked")
                      : post.deletedAt
                        ? post.moderationStatus === "removed" ? t("Legacy removed") : t("Deleted by owner")
                        : t("Active")}
                  </Badge>
                  <Badge variant="secondary">{post.reportCount} {t(post.reportCount === 1 ? "report" : "reports")}</Badge>
                  {post.reviewRequest?.status === "pending" && <Badge>{t("Review requested")}</Badge>}
                  <Badge variant="outline">{post.visibility}</Badge>
                </div>
                <p className="line-clamp-2 whitespace-pre-wrap text-sm">{post.content || t("Media-only post")}</p>
                <p className="text-xs text-muted-foreground">
                  {t("By")} {ownerName(post, t)} · {new Date(post.createdAt).toLocaleDateString()} · {post.media?.length || 0} {t(post.media?.length === 1 ? "attachment" : "attachments")}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 gap-2">
              {!post.deletedAt && (
                <Button
                  size="sm"
                  variant={post.isBlocked ? "outline" : "destructive"}
                  onClick={() => {
                    if (post.isBlocked) {
                      void setPostBlocked(post, false);
                    } else {
                      setBlockingPost(post);
                      setBlockReason("");
                    }
                  }}
                >
                  {post.isBlocked
                    ? <><Play className="mr-2 h-4 w-4" />{t("Unblock")}</>
                    : <><Ban className="mr-2 h-4 w-4" />{t("Block")}</>}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => {
                setSelectedPost(post);
                setDecisionReason("");
              }}>
                <Eye className="mr-2 h-4 w-4" />Details
              </Button>
            </div>
          </article>
        ))}
      </section>

      <div className="flex items-center justify-center gap-3">
        <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading}>{t("Previous")}</Button>
        <span className="text-xs text-muted-foreground">{t("Page")} {page} {t("of")} {totalPages}</span>
        <Button variant="outline" size="sm" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || loading}>{t("Next")}</Button>
      </div>

      <Dialog open={Boolean(selectedPost)} onOpenChange={(open) => { if (!open && !moderating) setSelectedPost(null); }}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t("Media post details")}</DialogTitle>
            <DialogDescription>
              {selectedPost ? `${ownerName(selectedPost, t)} · ${new Date(selectedPost.createdAt).toLocaleString()}` : ""}
            </DialogDescription>
          </DialogHeader>
          {selectedPost && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge variant={selectedPost.isBlocked || selectedPost.deletedAt ? "destructive" : "default"}>
                  {selectedPost.isBlocked
                    ? t("Blocked")
                    : selectedPost.deletedAt
                      ? selectedPost.moderationStatus === "removed" ? t("Legacy removed") : t("Deleted by owner")
                      : t("Active")}
                </Badge>
                <Badge variant="secondary">{selectedPost.reportCount} {t(selectedPost.reportCount === 1 ? "report" : "reports")}</Badge>
                <Badge variant="outline">{selectedPost.visibility}</Badge>
                {selectedPost.reviewRequest?.status && (
                  <Badge variant={selectedPost.reviewRequest.status === "pending" ? "default" : "secondary"}>
                    Review {selectedPost.reviewRequest.status}
                  </Badge>
                )}
              </div>
              <p className="whitespace-pre-wrap text-sm">{selectedPost.content || t("Media-only post")}</p>
              {selectedPost.media?.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2">
                  {selectedPost.media.map((media, index) => {
                    const url = getSafeMediaUrl(media.url);
                    return (
                      <div key={`${media.url}-${index}`} className="overflow-hidden rounded-lg border border-border">
                        {url ? (
                          media.type === "video" || media.resourceType === "video"
                            ? <video src={url} controls className="max-h-64 w-full bg-black" />
                            : <a href={url} target="_blank" rel="noreferrer">
                                <img src={url} alt={`${t("Post attachment")} ${index + 1}`} className="max-h-64 w-full object-contain" />
                              </a>
                        ) : (
                          <p className="p-3 text-xs text-muted-foreground">{t("Attachment unavailable.")}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
              {(selectedPost.blockReason || selectedPost.moderationReason) && (
                <p className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
                  <span className="font-medium">{t("Block reason:")}</span> {selectedPost.blockReason || selectedPost.moderationReason}
                </p>
              )}
              {selectedPost.reviewRequest && (
                <section className="space-y-2 rounded-lg border p-4">
                  <h3 className="font-semibold">{t("Creator review request")}</h3>
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                    {selectedPost.reviewRequest.reason || t("No review message provided.")}
                  </p>
                  {selectedPost.reviewRequest.decisionReason && (
                    <p className="text-sm"><span className="font-medium">{t("Previous decision:")}</span> {selectedPost.reviewRequest.decisionReason}</p>
                  )}
                  {selectedPost.reviewRequest.status === "pending" && (
                    <div className="space-y-3 pt-2">
                      <div>
                        <Label htmlFor="post-review-decision-reason">{t("Decision message (optional)")}</Label>
                        <Textarea
                          id="post-review-decision-reason"
                          className="mt-1"
                          rows={3}
                          maxLength={1000}
                          value={decisionReason}
                          onChange={(event) => setDecisionReason(event.target.value)}
                          placeholder={t("Explain the review decision to the post owner.")}
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button onClick={() => void decideReview("approve")} disabled={moderating}>
                          {moderating && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Approve and unblock
                        </Button>
                        <Button variant="destructive" onClick={() => void decideReview("reject")} disabled={moderating}>
                          Reject request
                        </Button>
                      </div>
                    </div>
                  )}
                </section>
              )}
              {selectedPost.deletedAt && (
                <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
                  This post was deleted by its owner and cannot be blocked or restored through moderation.
                </p>
              )}
            </div>
          )}
          {selectedPost && !selectedPost.deletedAt && (
            <DialogFooter>
              <Button
                variant={selectedPost.isBlocked ? "outline" : "destructive"}
                onClick={() => {
                  if (selectedPost.isBlocked) {
                    void setPostBlocked(selectedPost, false);
                  } else {
                    setBlockingPost(selectedPost);
                    setBlockReason("");
                  }
                }}
                disabled={moderating}
              >
                {selectedPost.isBlocked
                  ? <><Play className="mr-2 h-4 w-4" />{t("Unblock post")}</>
                  : <><Ban className="mr-2 h-4 w-4" />{t("Block post")}</>}
              </Button>
            </DialogFooter>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(blockingPost)}
        onOpenChange={(open) => {
          if (!open && !moderating) {
            setBlockingPost(null);
            setBlockReason("");
          }
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Block media post")}</DialogTitle>
            <DialogDescription>
              Explain why this post is blocked. The owner will see the reason and can request a review.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="admin-media-block-reason">{t("Reason for blocking")}</Label>
            <Textarea
              id="admin-media-block-reason"
              value={blockReason}
              onChange={(event) => setBlockReason(event.target.value)}
              rows={4}
              maxLength={1000}
              required
              placeholder={t("Explain the policy issue or change needed (at least 10 characters).")}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBlockingPost(null)} disabled={moderating}>{t("Cancel")}</Button>
            <Button
              variant="destructive"
              onClick={() => blockingPost && void setPostBlocked(blockingPost, true, blockReason)}
              disabled={moderating || blockReason.trim().length < 10}
            >
              {moderating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Ban className="mr-2 h-4 w-4" />}
              Block post
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
