import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  Briefcase,
  CalendarCheck,
  Check,
  CheckCheck,
  Clock,
  CreditCard,
  ExternalLink,
  Filter,
  Loader2,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp } from "@/store/AppStore";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import type { Notification } from "@/lib/mockData";
import { useT } from "@/lib/language";

export const Notifications = () => {
  const t = useT();
  const {
    notifications,
    markAllNotifsRead,
    markNotifRead,
    deleteNotification,
    refreshNotifications,
    createNotification,
    unreadNotifCount,
    incomingRequests,
    acceptRequest,
    declineRequest,
  } = useApp();

  const [statusFilter, setStatusFilter] = useState<"all" | "unread" | "read">("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

  // Create notification dialog state
  const [isCreateOpen, setIsCreateOpen] = useState<boolean>(false);
  const [newTitle, setNewTitle] = useState<string>("");
  const [newMessage, setNewMessage] = useState<string>("");
  const [newType, setNewType] = useState<string>("job_recommendation");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshNotifications();
      toast.success(t("Notifications refreshed"));
    } catch {
      toast.error(t("Failed to refresh notifications"));
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCreateSubmit = async () => {
    if (!newTitle.trim() || !newMessage.trim()) {
      toast.error(t("Please fill in both title and message"));
      return;
    }

    setIsSubmitting(true);
    try {
      await createNotification({
        title: newTitle.trim(),
        message: newMessage.trim(),
        type: newType,
      });
      toast.success(t("Notification created successfully"));
      setNewTitle("");
      setNewMessage("");
      setIsCreateOpen(false);
    } catch {
      toast.error(t("Failed to create notification"));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered notifications
  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      // 1. Read status filter
      if (statusFilter === "unread" && n.read) return false;
      if (statusFilter === "read" && !n.read) return false;

      // 2. Type filter
      if (typeFilter !== "all") {
        const raw = (n.rawType || n.type || "").toLowerCase();
        if (typeFilter === "match" && !raw.includes("match") && !raw.includes("job") && !raw.includes("recommendation")) {
          return false;
        }
        if (typeFilter === "application" && !raw.includes("application")) {
          return false;
        }
        if (typeFilter === "message" && !raw.includes("message")) {
          return false;
        }
        if (typeFilter === "connection" && !raw.includes("connection")) {
          return false;
        }
        if (typeFilter === "system" && !raw.includes("system") && !raw.includes("payment") && !raw.includes("subscription") && !raw.includes("general")) {
          return false;
        }
      }

      // 3. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesTitle = n.title.toLowerCase().includes(q);
        const matchesDesc = n.description?.toLowerCase().includes(q);
        return matchesTitle || matchesDesc;
      }

      return true;
    });
  }, [notifications, statusFilter, typeFilter, searchQuery]);

  const getTypeIcon = (n: Notification) => {
    const raw = (n.rawType || n.type || "").toLowerCase();
    if (raw.includes("message")) return <MessageCircle className="h-5 w-5 text-sky-500" />;
    if (raw.includes("application")) return <Briefcase className="h-5 w-5 text-violet-500" />;
    if (raw.includes("interview")) return <CalendarCheck className="h-5 w-5 text-emerald-500" />;
    if (raw.includes("connection")) return <UserPlus className="h-5 w-5 text-rose-500" />;
    if (raw.includes("payment") || raw.includes("subscription")) return <CreditCard className="h-5 w-5 text-amber-500" />;
    if (raw.includes("system")) return <ShieldCheck className="h-5 w-5 text-blue-500" />;
    return <Sparkles className="h-5 w-5 text-primary" />;
  };

  const getActionLink = (n: Notification) => {
    const raw = (n.rawType || n.type || "").toLowerCase();
    if (raw.includes("message")) return { to: "/messages", label: t("Open Messages") };
    if (raw.includes("application")) return { to: "/applications", label: t("View Application") };
    if (raw.includes("connection")) return { to: "/network", label: t("View Network") };
    if (raw.includes("job") || raw.includes("match") || raw.includes("recommendation")) return { to: "/jobs", label: t("Explore Jobs") };
    if (raw.includes("subscription") || raw.includes("payment")) return { to: "/settings", label: t("View Billing") };
    return null;
  };

  return (
    <AppLayout rightVariant="notifications">
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="card-elevated relative overflow-hidden p-6 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Bell className="h-6 w-6 text-primary" />
                <h1 className="text-2xl font-bold tracking-tight">{t("Notifications")}</h1>
                {unreadNotifCount > 0 && (
                  <Badge variant="default" className="bg-primary text-primary-foreground text-xs">
                    {unreadNotifCount} {t("new")}
                  </Badge>
                )}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("Stay on top of every job match, application update, direct message, and connection request.")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="gap-1.5"
              >
                <RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin text-primary" : ""}`} />
                <span>{t("Refresh")}</span>
              </Button>

              <Button
                variant="outline"
                size="sm"
                onClick={async () => {
                  await markAllNotifsRead();
                  toast.success(t("All notifications marked as read"));
                }}
                disabled={unreadNotifCount === 0}
                className="gap-1.5"
              >
                <CheckCheck className="h-4 w-4 text-primary" />
                <span>{t("Mark all as read")}</span>
              </Button>

              {/* Create Notification Dialog */}
              <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5 glow-gold">
                    <Plus className="h-4 w-4" />
                    <span>{t("Create Alert")}</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[480px]">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <Bell className="h-5 w-5 text-primary" />
                      {t("Create Notification Alert")}
                    </DialogTitle>
                    <DialogDescription>
                      {t("Send a live alert to your account via the backend REST API endpoint")} <code className="text-xs bg-muted px-1.5 py-0.5 rounded">POST /api/v1/notifications</code>.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4 py-3">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">{t("Category / Type")}</label>
                      <Select value={newType} onValueChange={setNewType}>
                        <SelectTrigger className="text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="job_recommendation">{t("Job Recommendation")}</SelectItem>
                          <SelectItem value="application_status_changed">{t("Application Status")}</SelectItem>
                          <SelectItem value="new_message">{t("Direct Message Alert")}</SelectItem>
                          <SelectItem value="connection_request">{t("Connection Request")}</SelectItem>
                          <SelectItem value="subscription_activated">{t("Subscription & Billing")}</SelectItem>
                          <SelectItem value="system">{t("System Announcement")}</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">{t("Notification Title")}</label>
                      <Input
                        placeholder={t("e.g. New 95% Job Match Found!")}
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="text-xs"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-muted-foreground">{t("Message / Description")}</label>
                      <Textarea
                        placeholder={t("e.g. A new Senior React Developer job posting matches your profile.")}
                        value={newMessage}
                        onChange={(e) => setNewMessage(e.target.value)}
                        rows={3}
                        className="text-xs resize-none"
                      />
                    </div>
                  </div>

                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsCreateOpen(false)} disabled={isSubmitting}>
                      {t("Cancel")}
                    </Button>
                    <Button
                      onClick={handleCreateSubmit}
                      disabled={!newTitle.trim() || !newMessage.trim() || isSubmitting}
                      className="gap-2 glow-gold"
                    >
                      {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
                      {t("Send Alert")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t("Search alerts by title or content...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 text-xs bg-muted/40"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Select value={typeFilter} onValueChange={setTypeFilter}>
                <SelectTrigger className="w-[140px] h-9 text-xs">
                  <SelectValue placeholder={t("All Categories")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t("All Types")}</SelectItem>
                  <SelectItem value="match">{t("Jobs & Matches")}</SelectItem>
                  <SelectItem value="application">{t("Applications")}</SelectItem>
                  <SelectItem value="message">{t("Messages")}</SelectItem>
                  <SelectItem value="connection">{t("Connections")}</SelectItem>
                  <SelectItem value="system">{t("System & Billing")}</SelectItem>
                </SelectContent>
              </Select>

              <Tabs value={statusFilter} onValueChange={(value) => {
                if (value === "all" || value === "unread" || value === "read") setStatusFilter(value);
              }}>
                <TabsList className="h-9">
                  <TabsTrigger value="all" className="text-xs px-2.5">{t("All")}</TabsTrigger>
                  <TabsTrigger value="unread" className="text-xs px-2.5">
                    {t("Unread")} {unreadNotifCount > 0 && `(${unreadNotifCount})`}
                  </TabsTrigger>
                  <TabsTrigger value="read" className="text-xs px-2.5">{t("Read")}</TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </div>

        {/* Incoming Connection Requests Banner */}
        {incomingRequests.length > 0 && (
          <div className="card-elevated overflow-hidden border border-border/80">
            <header className="flex items-center justify-between border-b border-border px-5 py-3 bg-muted/30">
              <div className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-primary" />
                <h2 className="text-sm font-semibold">{t("Pending Connection Requests")} ({incomingRequests.length})</h2>
              </div>
              <Link to="/network" className="text-xs font-semibold text-primary hover:underline">
                {t("Manage network →")}
              </Link>
            </header>
            <div className="divide-y divide-border/60">
              {incomingRequests.map((r) => (
                <div key={r.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-muted/30 transition">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={r.avatar} alt={r.name} className="h-10 w-10 rounded-full border border-border" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-sm">{r.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{r.role} · {r.time}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Button
                      size="sm"
                      className="h-8 text-xs gap-1 glow-gold"
                      onClick={async () => {
                        await acceptRequest(r.connectionId || r.name);
                        toast.success(`${t("Connected with")} ${r.name}`);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>{t("Accept")}</span>
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-xs text-muted-foreground hover:text-foreground"
                      onClick={async () => {
                        await declineRequest(r.connectionId || r.name);
                        toast.success(t("Invitation declined"));
                      }}
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>{t("Decline")}</span>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Notifications List Card */}
        <div className="card-elevated divide-y divide-border overflow-hidden border border-border/80">
          {filteredNotifications.map((n) => {
            const action = getActionLink(n);

            return (
              <div
                key={n.id}
                className={cn(
                  "group flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 transition hover:bg-muted/40",
                  !n.read && "bg-primary/5 border-l-4 border-l-primary"
                )}
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div
                    className={cn(
                      "grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-border/60 transition",
                      !n.read ? "bg-primary/15 border-primary/30" : "bg-muted/60"
                    )}
                  >
                    {getTypeIcon(n)}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-sm leading-snug">{n.title}</p>
                      {!n.read && (
                        <span className="h-2 w-2 rounded-full bg-primary inline-block" title="Unread" />
                      )}
                      {n.rawType && (
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5 capitalize">
                          {n.rawType.replace(/_/g, " ")}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed">{n.description}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-muted-foreground">
                      <Clock className="h-3 w-3" />
                      <span>{n.time}</span>
                      {n.createdAt && (
                        <>
                          <span>·</span>
                          <span>{new Date(n.createdAt).toLocaleDateString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions Bar */}
                <div className="flex items-center gap-2 self-end sm:self-center shrink-0 pt-2 sm:pt-0">
                  {action && (
                    <Link to={action.to}>
                      <Button size="sm" variant="outline" className="h-8 text-xs gap-1.5">
                        <ExternalLink className="h-3.5 w-3.5" />
                        <span>{action.label}</span>
                      </Button>
                    </Link>
                  )}

                  {!n.read ? (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-8 text-xs text-primary hover:bg-primary/10"
                      onClick={async () => {
                        await markNotifRead(n.id);
                        toast.success(t("Marked as read"));
                      }}
                      title={t("Mark as read")}
                    >
                      <Check className="h-3.5 w-3.5 mr-1" />
                      Mark read
                    </Button>
                  ) : null}

                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    onClick={async () => {
                      try {
                        await deleteNotification(n.id);
                        toast.success(t("Notification deleted"));
                      } catch {
                        toast.error(t("Failed to delete notification"));
                      }
                    }}
                    title={t("Delete notification")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}

          {filteredNotifications.length === 0 && (
            <div className="flex flex-col items-center justify-center p-14 text-center">
              <Bell className="h-10 w-10 text-muted-foreground/60 mb-3" />
              <h3 className="font-semibold text-base">{t("No notifications found")}</h3>
              <p className="mt-1 max-w-sm text-xs text-muted-foreground">
                {searchQuery
                  ? `No alerts matched your search query "${searchQuery}".`
                  : statusFilter === "unread"
                  ? t("You are all caught up! There are no unread notifications.")
                  : t("You have no notifications in this category.")}
              </p>
              {searchQuery && (
                <Button variant="outline" size="sm" onClick={() => setSearchQuery("")} className="mt-4">
                  Clear Search
                </Button>
              )}
            </div>
          )}
        </div>
      </div>
    </AppLayout>
  );
};

export default Notifications;
