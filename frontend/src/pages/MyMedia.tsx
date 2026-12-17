import { useEffect, useState } from "react";
import { ExternalLink, FileImage, FileText, Loader2, RefreshCw, Video } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { MediaManagerCard } from "@/components/media/MediaManagerCard";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { postApi, backendPostToFrontend, type PostPagination, type PostedPostMedia } from "@/lib/postApi";
import { useApp } from "@/store/AppStore";
import type { Post } from "@/lib/mockData";
import { toast } from "sonner";
import { useT } from "@/lib/language";

const MyMedia = () => {
  const t = useT();
  const { authUserId } = useApp();
  const [activeTab, setActiveTab] = useState("posts");
  const [posts, setPosts] = useState<Post[]>([]);
  const [pagination, setPagination] = useState<PostPagination | null>(null);
  const [page, setPage] = useState(1);
  const [postedMedia, setPostedMedia] = useState<PostedPostMedia[]>([]);
  const [postedMediaPagination, setPostedMediaPagination] = useState<PostPagination | null>(null);
  const [postedMediaPage, setPostedMediaPage] = useState(1);
  const [postedMediaLoading, setPostedMediaLoading] = useState(false);
  const [postedMediaError, setPostedMediaError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!authUserId) {
      setPosts([]);
      setPagination(null);
      setLoadError(t("Unable to identify the signed-in account."));
      return;
    }
    if (activeTab !== "posts") return;

    let active = true;
    setLoading(true);
    setLoadError(null);
    postApi.getMyPosts({
      page,
      limit: 10,
    })
      .then((response) => {
        if (!active) return;
        setPosts((response.data?.posts || []).map(backendPostToFrontend));
        setPagination(response.meta?.pagination || null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : t("Unable to load your posts.");
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [activeTab, authUserId, page, refreshKey, t]);

  useEffect(() => {
    if (activeTab !== "media") return;
    if (!authUserId) {
      setPostedMedia([]);
      setPostedMediaPagination(null);
      setPostedMediaError(t("Unable to identify the signed-in account."));
      return;
    }

    let active = true;
    setPostedMediaLoading(true);
    setPostedMediaError(null);
    postApi.getMyPostMedia({ page: postedMediaPage, limit: 24 })
      .then((response) => {
        if (!active) return;
        setPostedMedia(response.data?.media || []);
        setPostedMediaPagination(response.meta?.pagination || null);
      })
      .catch((error: unknown) => {
        if (!active) return;
        const message = error instanceof Error ? error.message : t("Unable to load media from your posts.");
        setPostedMediaError(message);
        toast.error(message);
      })
      .finally(() => {
        if (active) setPostedMediaLoading(false);
      });

    return () => { active = false; };
  }, [activeTab, authUserId, postedMediaPage, refreshKey, t]);

  const handlePostUpdate = (updatedPost: Post) => {
    setPosts((current) => current.map((post) => post.id === updatedPost.id ? updatedPost : post));
  };

  const handlePostDelete = (postId: string) => {
    if (posts.filter((post) => post.id !== postId).length === 0 && page > 1) {
      setPage((currentPage) => currentPage - 1);
    }
    setPosts((current) => current.filter((post) => post.id !== postId));
    setPagination((current) => current
      ? { ...current, total: Math.max(0, current.total - 1) }
      : current);
  };

  return (
    <AppLayout right={false}>
      <div className="space-y-4">
        <header className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <FileImage className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{t("My Media")}</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("View and manage your posts and uploaded files.")}
              </p>
            </div>
          </div>
        </header>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <TabsList className="grid w-full max-w-xl grid-cols-3">
            <TabsTrigger value="posts">{t("My Posts")} ({pagination?.total ?? posts.length})</TabsTrigger>
            <TabsTrigger value="media">{t("Posted Media")} ({postedMediaPagination?.total ?? 0})</TabsTrigger>
            <TabsTrigger value="uploads">{t("Uploaded Files")}</TabsTrigger>
          </TabsList>

          <TabsContent value="posts" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {t("Only posts owned by your signed-in account are shown here.")}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRefreshKey((current) => current + 1)}
                disabled={loading}
              >
                {loading
                  ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  : <RefreshCw className="mr-2 h-4 w-4" />}
                {t("Refresh")}
              </Button>
            </div>

            {loading && posts.length === 0 ? (
              <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                {t("Loading your posts…")}
              </div>
            ) : loadError ? (
              <div className="card-elevated p-8 text-center">
                <p className="text-sm text-destructive">{loadError}</p>
                <Button className="mt-3" size="sm" variant="outline" onClick={() => setRefreshKey((current) => current + 1)}>
                  {t("Try again")}
                </Button>
              </div>
            ) : posts.length === 0 ? (
              <div className="card-elevated p-10 text-center">
                <FileImage className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
                <h2 className="font-semibold">{t("No posts yet")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("Posts you publish will appear here so you can view and edit them.")}
                </p>
              </div>
            ) : (
              <>
                {posts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    onPostUpdated={handlePostUpdate}
                    onPostDeleted={handlePostDelete}
                  />
                ))}
                {pagination && pagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1 || loading}
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                    >
                      {t("Previous")}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {t("Page")} {page} {t("of")} {pagination.totalPages} · {pagination.total} {t("posts")}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= pagination.totalPages || loading}
                      onClick={() => setPage((current) => Math.min(pagination.totalPages, current + 1))}
                    >
                      {t("Next")}
                    </Button>
                  </div>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="media" className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">
                {t("Media attached to your posts, loaded directly from your post records.")}
              </p>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setRefreshKey((current) => current + 1)}
                disabled={postedMediaLoading}
              >
                {postedMediaLoading
                  ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  : <RefreshCw className="mr-2 h-4 w-4" />}
                {t("Refresh")}
              </Button>
            </div>

            {postedMediaLoading && postedMedia.length === 0 ? (
              <div className="card-elevated p-10 text-center text-sm text-muted-foreground">
                <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin" />
                {t("Loading posted media…")}
              </div>
            ) : postedMediaError ? (
              <div role="alert" className="card-elevated p-8 text-center">
                <p className="text-sm text-destructive">{postedMediaError}</p>
                <Button className="mt-3" size="sm" variant="outline" onClick={() => setRefreshKey((current) => current + 1)}>
                  {t("Try again")}
                </Button>
              </div>
            ) : postedMedia.length === 0 ? (
              <div className="card-elevated p-10 text-center">
                <FileImage className="mx-auto mb-3 h-9 w-9 text-muted-foreground" />
                <h2 className="font-semibold">{t("No posted media yet")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("Images, videos, and files attached to your posts will appear here.")}
                </p>
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {postedMedia.map((entry) => {
                    const mediaType = entry.media.type || entry.media.resourceType || "image";
                    const mediaUrl = (() => {
                      try {
                        const url = new URL(entry.media.url);
                        return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
                      } catch {
                        return null;
                      }
                    })();

                    return (
                      <article key={`${entry.postId}-${entry.mediaIndex}`} className="card-elevated overflow-hidden">
                        <div className="aspect-video bg-muted">
                          {mediaUrl && mediaType === "image" ? (
                            <a href={mediaUrl} target="_blank" rel="noreferrer" aria-label={t("Open posted image")}>
                              <img src={mediaUrl} alt={t("Posted media")} className="h-full w-full object-cover" loading="lazy" />
                            </a>
                          ) : mediaUrl && mediaType === "video" ? (
                            <video src={mediaUrl} controls preload="metadata" className="h-full w-full object-contain" />
                          ) : mediaUrl ? (
                            <a href={mediaUrl} target="_blank" rel="noreferrer" className="flex h-full flex-col items-center justify-center gap-2 text-primary hover:underline">
                              <FileText className="h-8 w-8" />
                              <span className="text-sm">{t("Open posted file")}</span>
                              <ExternalLink className="h-4 w-4" />
                            </a>
                          ) : (
                            <div className="flex h-full items-center justify-center text-muted-foreground">
                              {mediaType === "video" ? <Video className="h-8 w-8" /> : <FileImage className="h-8 w-8" />}
                            </div>
                          )}
                        </div>
                        <div className="space-y-2 p-3">
                          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                            <span className="capitalize">{mediaType}</span>
                            <span>{new Date(entry.publishedAt).toLocaleDateString()}</span>
                          </div>
                          {entry.content && (
                            <p className="line-clamp-2 text-sm">{entry.content}</p>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
                {postedMediaPagination && postedMediaPagination.totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={postedMediaPage <= 1 || postedMediaLoading}
                      onClick={() => setPostedMediaPage((current) => Math.max(1, current - 1))}
                    >
                      {t("Previous")}
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      {t("Page")} {postedMediaPage} {t("of")} {postedMediaPagination.totalPages} · {postedMediaPagination.total} {t("media items")}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={postedMediaPage >= postedMediaPagination.totalPages || postedMediaLoading}
                      onClick={() => setPostedMediaPage((current) => Math.min(postedMediaPagination.totalPages, current + 1))}
                    >
                      {t("Next")}
                    </Button>
                  </div>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="uploads">
            <MediaManagerCard />
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default MyMedia;
