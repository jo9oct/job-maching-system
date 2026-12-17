import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Heart,
  MessageSquare,
  MoreHorizontal,
  Send,
  Share2,
  Trash2,
  Flag,
  BookmarkPlus,
  Crown,
  Edit3,
  ShieldAlert,
  Globe,
  Users,
  Lock,
  Loader2,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/store/AppStore";
import { ShareDialog } from "./ShareDialog";
import { ReportContentDialog } from "@/components/reports/ReportContentDialog";
import { AttachmentPreview } from "./AttachmentPreview";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Post } from "@/lib/mockData";
import { backendPostToFrontend, postApi } from "@/lib/postApi";
import { useT } from "@/lib/language";

interface PostCardProps {
  post: Post;
  onPostUpdated?: (post: Post) => void;
  onPostDeleted?: (postId: string) => void;
}

export const PostCard = ({ post, onPostUpdated, onPostDeleted }: PostCardProps) => {
  const t = useT();
  const {
    likedPostIds,
    toggleLike,
    addComment,
    deleteComment,
    addReply,
    comments,
    candidate,
    authUserId,
    removePost,
    updatePost,
    isVip,
    savedPostIds,
    toggleSavePost,
  } = useApp();

  const isSaved = savedPostIds.includes(post.id);
  const [showComments, setShowComments] = useState(false);
  const [text, setText] = useState("");
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [commentReport, setCommentReport] = useState<{ id: string; title: string } | null>(null);
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewRequest, setReviewRequest] = useState(post.reviewRequest);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Edit dialog state
  const [editOpen, setEditOpen] = useState(false);
  const [editContent, setEditContent] = useState(post.content || "");
  const [editVisibility, setEditVisibility] = useState<"public" | "connections" | "private">(
    post.visibility || "public"
  );
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  useEffect(() => {
    setReviewRequest(post.reviewRequest);
  }, [post.reviewRequest]);

  const submitReviewRequest = async () => {
    if (reviewMessage.trim().length < 10 || isSubmittingReview) return;
    setIsSubmittingReview(true);
    try {
      const response = await postApi.createReviewRequest(post.id, reviewMessage.trim());
      const updatedPost = backendPostToFrontend(response.data.post);
      setReviewRequest(updatedPost.reviewRequest);
      setReviewMessage("");
      onPostUpdated?.(updatedPost);
      toast.success(t("Post review request submitted."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to submit the post review request."));
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const liked = likedPostIds.includes(post.id);
  const postComments = comments[post.id] || [];
  const isMine = Boolean(authUserId && post.authorId === authUserId);
  const interactionsDisabled = Boolean(post.isBlocked);
  const authorProfileUrl =
    post.authorId && /^[a-f\d]{24}$/i.test(post.authorId)
      ? `/profile/${post.authorId}`
      : null;
  const authorAvatar = (
    <Avatar className="h-11 w-11 rounded-xl">
      <AvatarImage src={post.avatar} />
      <AvatarFallback className="rounded-xl">{post.author[0]}</AvatarFallback>
    </Avatar>
  );

  const submitComment = async () => {
    if (!text.trim() || isSubmittingComment) return;
    setIsSubmittingComment(true);
    try {
      await addComment(post.id, text.trim());
      setText("");
      toast.success(t("Comment added"));
    } catch {
      toast.error(t("Failed to add comment"));
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const submitReply = (cid: string) => {
    if (!replyText.trim()) return;
    addReply(post.id, cid, replyText.trim());
    setReplyText("");
    setReplyTo(null);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) {
      toast.error(t("Post content cannot be empty"));
      return;
    }
    setIsSavingEdit(true);
    try {
      await updatePost(post.id, editContent.trim(), editVisibility);
      onPostUpdated?.({
        ...post,
        content: editContent.trim(),
        visibility: editVisibility,
      });
      toast.success(t("Post updated successfully"));
      setEditOpen(false);
    } catch {
      toast.error(t("Failed to update post"));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const getVisibilityIcon = (vis?: string) => {
    switch (vis) {
      case "connections":
        return <Users className="h-3 w-3 text-muted-foreground" aria-label={t("Connections only")} />;
      case "private":
        return <Lock className="h-3 w-3 text-muted-foreground" aria-label={t("Private")} />;
      default:
        return <Globe className="h-3 w-3 text-muted-foreground" aria-label={t("Public")} />;
    }
  };

  return (
    <article className="card-elevated overflow-hidden border border-border/80">
      <header className="flex items-start gap-3 px-5 pt-5">
        {authorProfileUrl ? (
          <Link
            to={authorProfileUrl}
            aria-label={`${t("View")} ${post.author}${t("'s profile")}`}
            className="shrink-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {authorAvatar}
          </Link>
        ) : (
          authorAvatar
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <p className="font-semibold leading-tight text-sm flex items-center gap-1">
              {authorProfileUrl ? (
                <Link
                  to={authorProfileUrl}
                  className="hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {post.author}
                </Link>
              ) : (
                post.author
              )}
              {isMine && isVip && <Crown className="h-3.5 w-3.5 text-primary" />}
            </p>
          </div>
          <p className="text-xs text-muted-foreground truncate">{post.role}</p>
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
            <span>{post.time}</span>
            <span>·</span>
            <span className="flex items-center gap-1 capitalize">
              {getVisibilityIcon(post.visibility)}
              <span className="text-[10px]">{post.visibility || "public"}</span>
            </span>
          </div>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => {
                toggleSavePost(post.id);
                toast.success(t(isSaved ? "Removed from saved posts" : "Saved to your posts"));
              }}
            >
              <BookmarkPlus className="mr-2 h-4 w-4" />
              {t(isSaved ? "Unsave post" : "Save post")}
            </DropdownMenuItem>

            <DropdownMenuItem
              onClick={() => {
                navigator.clipboard?.writeText(`${window.location.origin}/feed?post=${post.id}`);
                toast.success(t("Link copied to clipboard"));
              }}
            >
              <Share2 className="mr-2 h-4 w-4" />
              {t("Copy link")}
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            {isMine ? (
              <>
                {!post.isBlocked && (
                  <DropdownMenuItem onClick={() => { setEditContent(post.content); setEditOpen(true); }}>
                    <Edit3 className="mr-2 h-4 w-4 text-primary" />
                    {t("Edit post")}
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  className="text-destructive"
                  onClick={async () => {
                    try {
                      await removePost(post.id);
                      onPostDeleted?.(post.id);
                      toast.success(t("Post deleted"));
                    } catch {
                      toast.error(t("Failed to delete post"));
                    }
                  }}
                >
                  <Trash2 className="mr-2 h-4 w-4" />
                  {t("Delete post")}
                </DropdownMenuItem>
              </>
            ) : (
              <DropdownMenuItem
                className="text-destructive"
                onClick={() => setReportOpen(true)}
              >
                <Flag className="mr-2 h-4 w-4" />
                {t("Report post")}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </header>

      {isMine && post.isBlocked && (
        <section role="alert" className="mx-5 mt-4 space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
          <div className="flex items-center gap-2 font-semibold text-destructive">
            <ShieldAlert className="h-4 w-4" />
            {t("This post is blocked by moderation")}
          </div>
          <p className="text-sm">
            <span className="font-medium">{t("Reason:")}</span> {post.blockReason || t("The moderation team did not provide a reason.")}
          </p>
          {reviewRequest?.status === "pending" ? (
            <div className="rounded-md bg-muted/60 p-3 text-sm">
              <p className="font-medium">{t("Review request pending")}</p>
              <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{reviewRequest.reason}</p>
            </div>
          ) : (
            <>
              {reviewRequest?.status === "rejected" && (
                <div className="rounded-md bg-muted/60 p-3 text-sm">
                  <p className="font-medium">{t("Review request declined")}</p>
                  {reviewRequest.decisionReason && (
                    <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{reviewRequest.decisionReason}</p>
                  )}
                </div>
              )}
              <div className="space-y-2">
                <label htmlFor={`post-review-${post.id}`} className="text-sm font-medium">{t("Request a review")}</label>
                <Textarea
                  id={`post-review-${post.id}`}
                  value={reviewMessage}
                  onChange={(event) => setReviewMessage(event.target.value)}
                  rows={3}
                  maxLength={1000}
                  placeholder={t("Explain why this post should be reviewed again (at least 10 characters).")}
                  disabled={isSubmittingReview}
                />
                <Button
                  size="sm"
                  onClick={() => void submitReviewRequest()}
                  disabled={reviewMessage.trim().length < 10 || isSubmittingReview}
                >
                  {isSubmittingReview && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t("Submit review request")}
                </Button>
              </div>
            </>
          )}
        </section>
      )}

      {/* Post Text Content */}
      <div className="px-5 pt-3">
        {post.content && <p className="whitespace-pre-line text-sm leading-relaxed">{post.content}</p>}
      </div>

      {/* Attachments / Media Preview */}
      {post.attachments && post.attachments.length > 0 && (
        <div className="mt-3 px-2">
          <AttachmentPreview attachments={post.attachments} compact />
        </div>
      )}

      {/* Likes, Comments and Shares Counter Bar */}
      <div className="mt-3 flex items-center justify-between border-t border-border/70 px-5 pt-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="text-rose-500 font-semibold">❤️ {post.likes}</span>
          <span>{t(post.likes === 1 ? "like" : "likes")}</span>
        </span>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowComments((s) => !s)}
            className="hover:underline hover:text-foreground transition text-xs"
          >
            {post.comments} {t(post.comments === 1 ? "comment" : "comments")}
          </button>
          <span>·</span>
          <span>{(post.shares || 0)} {t(post.shares === 1 ? "share" : "shares")}</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="mt-1 flex items-center gap-1 px-3 pb-2">
        <Button
          variant="ghost"
          size="sm"
          disabled={interactionsDisabled}
          onClick={() => toggleLike(post.id)}
          className={cn("flex-1 text-xs gap-1.5", liked ? "text-rose-500 hover:text-rose-600" : "text-muted-foreground")}
        >
          <Heart
            className={cn("h-4 w-4 transition", liked && "fill-rose-500 text-rose-500 animate-scale-in")}
          />
          {t(liked ? "Liked" : "Like")}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          disabled={interactionsDisabled}
          className="flex-1 text-xs gap-1.5 text-muted-foreground"
          onClick={() => setShowComments(!showComments)}
        >
          <MessageSquare className="h-4 w-4" />
          {t("Comment")}
        </Button>

        <Button
          variant="ghost"
          size="sm"
          disabled={interactionsDisabled}
          className="flex-1 text-xs gap-1.5 text-muted-foreground"
          onClick={() => setShareOpen(true)}
        >
          <Share2 className="h-4 w-4" />
          {t("Share")}
        </Button>
      </div>

      {/* Comments Drawer / Thread */}
      {showComments && (
        <div className="space-y-3 border-t border-border/80 bg-muted/20 px-5 py-4">
          {/* New Comment Input Field */}
          <div className="flex items-center gap-2">
            <Avatar className="h-8 w-8">
              <AvatarImage src={candidate.avatar} />
              <AvatarFallback>{candidate.name[0]}</AvatarFallback>
            </Avatar>
            <div className="relative flex-1">
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && submitComment()}
                placeholder={t("Write a comment...")}
                className="h-9 rounded-full bg-muted/60 pr-10 text-xs"
                disabled={isSubmittingComment || interactionsDisabled}
              />
              <Button
                size="icon"
                variant="ghost"
                onClick={submitComment}
                disabled={!text.trim() || isSubmittingComment || interactionsDisabled}
                className="absolute right-1 top-1/2 -translate-y-1/2 h-7 w-7 text-primary hover:text-primary"
              >
                {isSubmittingComment ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              </Button>
            </div>
          </div>

          {/* Comments List */}
          {postComments.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-2">{t("No comments yet. Start the conversation!")}</p>
          ) : (
            <div className="space-y-3 pt-2">
              {postComments.map((c) => {
                const isCommentMine =
                  c.author === candidate.name ||
                  c.author === "Alex Morgan" ||
                  (c.userId && candidate.name.toLowerCase().includes("alex"));

                return (
                  <CommentItem
                    key={c.id}
                    c={c}
                    isMine={isCommentMine}
                    isOpen={replyTo === c.id}
                    onToggleReply={() => setReplyTo(replyTo === c.id ? null : c.id)}
                    replyText={replyText}
                    setReplyText={setReplyText}
                    onSubmitReply={() => submitReply(c.id)}
                    onReportComment={() => setCommentReport({
                      id: c.id,
                      title: `Comment by ${c.author}`,
                    })}
                    onDeleteComment={async () => {
                      try {
                        await deleteComment(post.id, c.id);
                        toast.success(t("Comment deleted"));
                      } catch {
                        toast.error(t("Failed to delete comment"));
                      }
                    }}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Edit Post Dialog */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{t("Edit Post")}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">{t("Post Content")}</label>
              <Textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={5}
                className="resize-none text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-muted-foreground">{t("Visibility")}</label>
              <Select value={editVisibility} onValueChange={(val) => setEditVisibility(val as "public" | "connections" | "private")}>
                <SelectTrigger className="h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">
                    <span className="flex items-center gap-1.5 text-xs">
                      <Globe className="h-3.5 w-3.5" /> {t("Public (Anyone on GoldHire)")}
                    </span>
                  </SelectItem>
                  <SelectItem value="connections">
                    <span className="flex items-center gap-1.5 text-xs">
                      <Users className="h-3.5 w-3.5" /> {t("Connections Only")}
                    </span>
                  </SelectItem>
                  <SelectItem value="private">
                    <span className="flex items-center gap-1.5 text-xs">
                      <Lock className="h-3.5 w-3.5" /> {t("Private (Only Me)")}
                    </span>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={isSavingEdit}>
              {t("Cancel")}
            </Button>
            <Button onClick={handleSaveEdit} disabled={!editContent.trim() || isSavingEdit} className="glow-gold">
              {isSavingEdit ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
              {t("Save Changes")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ShareDialog open={shareOpen} onOpenChange={setShareOpen} postId={post.id} />
      <ReportContentDialog
        open={reportOpen}
        onOpenChange={setReportOpen}
        targetType="post"
        targetId={post.id}
        targetTitle={`Post by ${post.author}`}
      />
      {commentReport && (
        <ReportContentDialog
          open={Boolean(commentReport)}
          onOpenChange={(open) => { if (!open) setCommentReport(null); }}
          targetType="comment"
          targetId={commentReport.id}
          targetTitle={commentReport.title}
        />
      )}
    </article>
  );
};

const CommentItem = ({
  c,
  isMine,
  isOpen,
  onToggleReply,
  replyText,
  setReplyText,
  onSubmitReply,
  onReportComment,
  onDeleteComment,
}: {
  c: {
    id: string;
    author: string;
    avatar?: string;
    text: string;
    time: string;
    replies: { author: string; text: string; time: string }[];
  };
  isMine: boolean;
  isOpen: boolean;
  onToggleReply: () => void;
  replyText: string;
  setReplyText: (v: string) => void;
  onSubmitReply: () => void;
  onReportComment: () => void;
  onDeleteComment: () => void;
}) => {
  const t = useT();
  return (
  <div className="flex gap-2.5 group">
    <Avatar className="h-8 w-8">
      <AvatarImage src={c.avatar} />
      <AvatarFallback>{c.author[0]}</AvatarFallback>
    </Avatar>

    <div className="flex-1">
      <div className="relative rounded-2xl bg-muted/60 px-3.5 py-2 text-sm border border-border/50">
        <div className="flex items-center justify-between gap-2">
          <p className="font-semibold text-xs leading-none">
            {c.author} <span className="text-[10px] font-normal text-muted-foreground">· {c.time}</span>
          </p>

          {isMine && (
            <button
              onClick={onDeleteComment}
              className="opacity-0 group-hover:opacity-100 transition text-muted-foreground hover:text-destructive p-0.5"
              title={t("Delete comment")}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-foreground/90 leading-relaxed">{c.text}</p>
      </div>

      <div className="mt-1 flex items-center gap-3 px-2 text-[11px]">
        <button onClick={onToggleReply} className="font-medium text-muted-foreground hover:text-primary">
          {t("Reply")}{c.replies?.length > 0 ? ` · ${c.replies.length}` : ""}
        </button>
        {!isMine && (
          <button onClick={onReportComment} className="inline-flex items-center gap-1 font-medium text-muted-foreground hover:text-destructive">
            <Flag className="h-3 w-3" />{t("Report")}
          </button>
        )}
      </div>

      {isOpen && (
        <div className="mt-2 space-y-2">
          {c.replies?.map((r, i) => (
            <div key={i} className="ml-4 flex gap-2">
              <Avatar className="h-7 w-7">
                <AvatarFallback>{r.author[0]}</AvatarFallback>
              </Avatar>
              <div className="flex-1 rounded-2xl bg-muted/50 px-3 py-1.5 text-xs border border-border/40">
                <p className="font-semibold">{r.author} <span className="font-normal text-muted-foreground">· {r.time}</span></p>
                <p className="mt-0.5">{r.text}</p>
              </div>
            </div>
          ))}

          <div className="ml-4 flex items-center gap-2">
            <Input
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && onSubmitReply()}
              placeholder={`${t("Reply to")} ${c.author}...`}
              className="h-8 rounded-full bg-muted text-xs"
            />
            <Button size="icon" variant="ghost" onClick={onSubmitReply} disabled={!replyText.trim()} className="h-8 w-8">
              <Send className="h-3 w-3" />
            </Button>
          </div>
        </div>
      )}
    </div>
  </div>
  );
};
