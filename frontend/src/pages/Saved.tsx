import { Bookmark } from "lucide-react";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { JobCard } from "@/components/jobs/JobCard";
import { PostCard } from "@/components/feed/PostCard";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";

const Saved = () => {
  const { jobs, savedIds, posts, savedPostIds } = useApp();
  const t = useT();
  const savedJobs = jobs.filter((j) => savedIds.includes(j.id));
  const savedPosts = posts.filter((p) => savedPostIds.includes(p.id));

  return (
    <AppLayout rightVariant="saved">
      <div className="space-y-4">
        <div className="card-elevated p-6">
          <h1 className="flex items-center gap-2 text-2xl font-bold"><Bookmark className="h-6 w-6 text-primary" />{t("side.savedPosts")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {savedPosts.length} {t("saved.posts").toLowerCase()} · {savedJobs.length} {t("saved.jobs").toLowerCase()}
          </p>
        </div>

        <Tabs defaultValue="posts">
          <TabsList>
            <TabsTrigger value="posts">{t("saved.posts")} ({savedPosts.length})</TabsTrigger>
            <TabsTrigger value="jobs">{t("saved.jobs")} ({savedJobs.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="posts" className="mt-4 space-y-3">
            {savedPosts.map((p) => <PostCard key={p.id} post={p} />)}
            {savedPosts.length === 0 && (
              <div className="card-elevated p-12 text-center">
                <p className="text-muted-foreground">{t("No saved posts yet — use the ⋯ menu on any post to save it.")}</p>
                <Button asChild className="mt-3"><Link to="/feed">{t("Go to feed")}</Link></Button>
              </div>
            )}
          </TabsContent>

          <TabsContent value="jobs" className="mt-4 space-y-3">
            {savedJobs.map((j) => <JobCard key={j.id} job={j} />)}
            {savedJobs.length === 0 && (
              <div className="card-elevated p-12 text-center">
                <p className="text-muted-foreground">{t("No saved jobs yet.")}</p>
                <Button asChild className="mt-3"><Link to="/jobs">{t("Browse jobs")}</Link></Button>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

export default Saved;
