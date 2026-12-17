import { Sparkles, Search, RefreshCw, X, MessageSquare, TrendingUp, User } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { CreatePost } from "@/components/feed/CreatePost";
import { PostCard } from "@/components/feed/PostCard";
import { JobCard } from "@/components/jobs/JobCard";
import { AdSlot } from "@/components/ads/AdSlot";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApp } from "@/store/AppStore";
import { Link } from "react-router-dom";
import { Fragment, useEffect, useState, useMemo } from "react";
import { recommendationApi } from "@/lib/recommendationApi";
import { toast } from "sonner";
import type { Job } from "@/lib/mockData";
import { backendJobToFrontend } from "@/lib/jobApi";
import { useT } from "@/lib/language";

const Index = () => {
  const t = useT();
  const { jobs, posts, role, candidate, refreshPosts } = useApp();
  const [recommendedJobs, setRecommendedJobs] = useState<Job[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState<"all" | "mine" | "trending">("all");
  const [sortBy, setSortBy] = useState<"recent" | "relevant">("relevant");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const useStackedFeedControls = role === "user" || role === "employer";

  useEffect(() => {
    if (role === "employer") return;

    recommendationApi
      .getJobMatches({ limit: 4, skills: candidate?.skills })
      .then((matches) => {
        if (matches && matches.length > 0) {
          const recs: Job[] = [];
          matches.forEach((m) => {
            const found = jobs.find((j) => j.id === m.jobId) ||
              (m.job ? backendJobToFrontend(m.job) : undefined);
            if (found) {
              recs.push({ ...found, match: m.score });
            }
          });
          if (recs.length > 0) {
            setRecommendedJobs(recs);
            return;
          }
        }
        setRecommendedJobs(jobs.slice(0, 3));
      })
      .catch(() => {
        setRecommendedJobs(jobs.slice(0, 3));
      });
  }, [jobs, role, candidate?.skills]);

  const handleRefreshFeed = async () => {
    setIsRefreshing(true);
    try {
      await refreshPosts({ search: searchQuery.trim() || undefined, sortBy });
      toast.success(t("Feed refreshed"));
    } catch {
      toast.error(t("Failed to refresh feed"));
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    refreshPosts({ search: searchQuery.trim() || undefined, sortBy });
  };

  const handleSortChange = (nextSort: "recent" | "relevant") => {
    setSortBy(nextSort);
    refreshPosts({ search: searchQuery.trim() || undefined, sortBy: nextSort });
  };

  const filteredPosts = useMemo(() => {
    let list = [...posts];

    if (filterTab === "mine") {
      list = list.filter(
        (p) =>
          p.author === candidate.name ||
          p.author === "Alex Morgan" ||
          (p.authorId && candidate.name.toLowerCase().includes("alex"))
      );
    } else if (filterTab === "trending" && sortBy === "relevant") {
      list.sort((a, b) => b.likes + b.comments - (a.likes + a.comments));
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (p) =>
          p.content?.toLowerCase().includes(q) ||
          p.author?.toLowerCase().includes(q) ||
          p.role?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [posts, filterTab, searchQuery, candidate.name, sortBy]);

  const displayJobs = recommendedJobs.length > 0 ? recommendedJobs : jobs.slice(0, 3);

  return (
    <AppLayout rightVariant="feed">
      <div className="space-y-4">
        {/* Post Creation Area */}
        <CreatePost />

        {/* AI Recommended Jobs (Candidates & Users) */}
        {role !== "employer" && (
          <section className="card-elevated overflow-hidden">
            <header className="flex items-center justify-between border-b border-border px-5 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">{t("AI Recommended Jobs")}</h2>
              </div>
              <Link to="/jobs" className="text-xs font-semibold text-primary hover:underline">
                {t("See all →")}
              </Link>
            </header>
            <div className="divide-y divide-border">
              {displayJobs.map((j) => (
                <div key={j.id} className="p-2">
                  <JobCard job={j} compact />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Feed Search & Filter Bar */}
        <div className="card-elevated p-3.5 space-y-3">
          <div className={useStackedFeedControls ? "space-y-3" : "flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center"}>
            <Tabs
              value={filterTab}
              onValueChange={(value) => {
                if (value === "all" || value === "mine" || value === "trending") {
                  setFilterTab(value);
                }
              }}
              className={useStackedFeedControls ? "w-full" : "w-full sm:w-auto"}
            >
              <TabsList
                className={`grid w-full grid-cols-3 gap-1 p-1 ${
                  useStackedFeedControls
                    ? "h-auto min-h-11 rounded-xl border border-primary/20 bg-primary/5 shadow-sm sm:w-full"
                    : "h-9 sm:w-auto"
                }`}
              >
                <TabsTrigger
                  value="all"
                  className={`text-xs ${
                    useStackedFeedControls
                      ? "h-10 gap-1.5 rounded-lg px-2 font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-background/70 sm:px-3"
                      : ""
                  }`}
                >
                  {t("All Posts")}
                </TabsTrigger>
                <TabsTrigger
                  value="mine"
                  className={`flex items-center gap-1 text-xs ${
                    useStackedFeedControls
                      ? "h-10 gap-1.5 rounded-lg px-2 font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-background/70 sm:px-3"
                      : ""
                  }`}
                >
                  <User className={useStackedFeedControls ? "h-3.5 w-3.5 shrink-0" : "h-3 w-3"} />
                  {t("My Posts")}
                </TabsTrigger>
                <TabsTrigger
                  value="trending"
                  className={`flex items-center gap-1 text-xs ${
                    useStackedFeedControls
                      ? "h-10 gap-1.5 rounded-lg px-2 font-semibold data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-sm data-[state=inactive]:text-muted-foreground data-[state=inactive]:hover:bg-background/70 sm:px-3"
                      : ""
                  }`}
                >
                  <TrendingUp className={useStackedFeedControls ? "h-3.5 w-3.5 shrink-0" : "h-3 w-3"} />
                  {t("Trending")}
                </TabsTrigger>
              </TabsList>
            </Tabs>

            <div className={`flex items-center gap-2 ${useStackedFeedControls ? "w-full flex-wrap" : ""}`}>
              <form
                onSubmit={handleSearchSubmit}
                className={`relative flex-1 ${useStackedFeedControls ? "basis-full sm:basis-auto sm:min-w-[220px]" : "sm:w-64"}`}
              >
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("Search posts or authors...")}
                  className="h-9 pl-9 pr-8 text-xs bg-muted/50"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label={t("Clear search")}
                    onClick={() => {
                      setSearchQuery("");
                      refreshPosts({ sortBy });
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </form>

              <select
                aria-label={t("Sort posts")}
                value={sortBy}
                onChange={(event) => handleSortChange(event.target.value as "recent" | "relevant")}
                className={`h-9 rounded-md border border-border bg-background px-2 text-xs ${useStackedFeedControls ? "shrink-0" : ""}`}
              >
                <option value="relevant">{t("Most Relevant")}</option>
                <option value="recent">{t("Most Recent")}</option>
              </select>

              <Button
                variant="outline"
                size="icon"
                onClick={handleRefreshFeed}
                disabled={isRefreshing}
                className="h-9 w-9 shrink-0"
                title={t("Refresh feed")}
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] text-muted-foreground border-t border-border/60 pt-2 px-1">
            <span>
              {t("Showing")} {filteredPosts.length} {t(filteredPosts.length === 1 ? "post" : "posts")}
            </span>
            {searchQuery && (
              <span className="truncate max-w-[200px]">
                {t("Query:")} <strong className="text-foreground">{searchQuery}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Empty State */}
        {filteredPosts.length === 0 && (
          <div className="card-elevated p-12 text-center">
            <MessageSquare className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
            <h3 className="font-semibold text-base">{t("No posts found")}</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {searchQuery
                ? <>{t("No posts matched")} "{searchQuery}". {t("Try different search terms or clear the filter.")}</>
                : filterTab === "mine"
                ? t("You haven't published any posts yet. Use the composer above to share an update!")
                : t("No posts currently available in this feed. Share something new with the community!")}
            </p>
            {searchQuery && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  refreshPosts({ sortBy });
                }}
                className="mt-4"
              >
                {t("Clear Search")}
              </Button>
            )}
          </div>
        )}
        {filteredPosts.length === 0 && <AdSlot placement="feed" />}

        {/* Posts List */}
        {filteredPosts.map((p, idx) => (
          <Fragment key={p.id}>
            <PostCard post={p} />
            {idx === 0 && <AdSlot index={idx} placement="feed" />}
          </Fragment>
        ))}
      </div>
    </AppLayout>
  );
};

export default Index;
