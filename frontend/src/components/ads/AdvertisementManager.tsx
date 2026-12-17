import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Megaphone,
  Plus,
  Play,
  Pause,
  Trash2,
  ExternalLink,
  Edit,
  Eye,
  MousePointerClick,
  TrendingUp,
  DollarSign,
  Calendar,
  RefreshCw,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Copy,
  Check,
  CreditCard,
  Loader2,
} from "lucide-react";
import { useApp } from "@/store/AppStore";
import { advertisementApi, canDeleteAdvertisement } from "@/lib/advertisementApi";
import { adminApi } from "@/lib/adminApi";
import { getErrorMessage } from "@/lib/errorMessage";
import { type AdvertisementItem } from "@/lib/mockApi";
import { CreateAdDialog } from "@/components/ads/CreateAdDialog";
import { AdvertisementPricingPanel } from "@/components/ads/AdvertisementPricingPanel";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";
import { toast } from "sonner";
import { useT } from "@/lib/language";

interface AdvertisementManagerProps {
  isAdmin?: boolean;
}

export const AdvertisementManager = ({ isAdmin = false }: AdvertisementManagerProps) => {
  const t = useT();
  const {
    ads,
    adsLoading,
    refreshAds,
    updateAd,
    toggleAdStatus,
    activateAd,
    rejectAd,
    deleteAd,
    role,
    isVip,
  } = useApp();

  // Dialog states
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteTargetAd, setDeleteTargetAd] = useState<AdvertisementItem | null>(null);
  const [rescheduleTargetAd, setRescheduleTargetAd] = useState<AdvertisementItem | null>(null);
  const [rescheduleStartDate, setRescheduleStartDate] = useState("");
  const [selectedAd, setSelectedAd] = useState<AdvertisementItem | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [placementFilter, setPlacementFilter] = useState<string>("all");

  // Edit Form State
  const [editForm, setEditForm] = useState({
    title: "",
    description: "",
    targetUrl: "",
    imageUrl: "",
  });

  // Calculate Metrics KPIs
  const stats = useMemo(() => {
    let activeCount = 0;
    let scheduledCount = 0;
    let pendingCount = 0;
    let draftCount = 0;
    let totalImpressions = 0;
    let totalClicks = 0;
    let totalBudget = 0;

    ads.forEach((a) => {
      if (a.status === "active") activeCount++;
      else if (a.status === "scheduled") scheduledCount++;
      else if (a.status === "pending_approval") pendingCount++;
      else if (a.status === "draft") draftCount++;

      totalImpressions += a.impressions || 0;
      totalClicks += a.clicks || 0;
      totalBudget += a.budget?.amount || 0;
    });

    const avgCtr = totalImpressions > 0 ? ((totalClicks / totalImpressions) * 100).toFixed(1) : "0.0";

    return {
      total: ads.length,
      activeCount,
      scheduledCount,
      pendingCount,
      draftCount,
      totalImpressions,
      totalClicks,
      avgCtr,
      totalBudget,
    };
  }, [ads]);

  // Filtered Ads
  const filteredAds = useMemo(() => {
    return ads.filter((a) => {
      const matchesStatus = statusFilter === "all" || a.status === statusFilter;
      const matchesPlacement = placementFilter === "all" ||
        a.placement === placementFilter ||
        (placementFilter === "sidebar" && a.placement === "search");
      const matchesSearch =
        !searchQuery.trim() ||
        a.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        a.targetUrl.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesPlacement && matchesSearch;
    });
  }, [ads, statusFilter, placementFilter, searchQuery]);

  // Open Edit Modal
  const openEditModal = (ad: AdvertisementItem) => {
    setSelectedAd(ad);
    setEditForm({
      title: ad.title,
      description: ad.description,
      targetUrl: ad.targetUrl,
      imageUrl: ad.imageUrl,
    });
    setEditOpen(true);
  };

  // Handle Edit Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAd) return;

    setIsSubmitting(true);
    try {
      await updateAd(selectedAd.id, {
        title: editForm.title,
        description: editForm.description,
        targetUrl: editForm.targetUrl,
        imageUrl: editForm.imageUrl,
      });
      toast.success(t("Advertisement campaign updated successfully."));
      setEditOpen(false);
      setSelectedAd(null);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to update advertisement.")));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Status Action Handlers
  const handleToggle = async (ad: AdvertisementItem) => {
    setActionLoadingId(ad.id);
    try {
      await toggleAdStatus(ad.id);
      toast.success(
        ad.status === "active"
          ? `${t("Campaign")} "${ad.title}" ${t("paused.")}`
          : `${t("Campaign")} "${ad.title}" ${t("activated.")}`
      );
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to update ad status.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleApprove = async (id: string) => {
    setActionLoadingId(id);
    try {
      await activateAd(id);
      toast.success(t("Ad approved and live on platform."));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to activate ad.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setActionLoadingId(id);
    try {
      await rejectAd(id);
      toast.warning(t("Ad campaign rejected."));
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to reject ad.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTargetAd) return;
    const ad = deleteTargetAd;
    setActionLoadingId(ad.id);
    try {
      await deleteAd(ad.id);
      toast.success(`${t("Your campaign")} "${ad.title}" ${t("was deleted.")}`);
      setDeleteTargetAd(null);
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to delete ad.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReschedule = async () => {
    if (!rescheduleTargetAd || !rescheduleStartDate) return;
    const ad = rescheduleTargetAd;
    setActionLoadingId(ad.id);
    try {
      await adminApi.rescheduleAdvertisement(ad.id, rescheduleStartDate);
      toast.success(t("Advertisement schedule updated."));
      setRescheduleTargetAd(null);
      await refreshAds();
    } catch (error: unknown) {
      toast.error(getErrorMessage(error, t("Could not reschedule this advertisement.")));
    } finally {
      setActionLoadingId(null);
    }
  };

  const copyUrl = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success(t("Target URL copied to clipboard!"));
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getStatusBadge = (status: AdvertisementItem["status"]) => {
    switch (status) {
      case "active":
        return (
          <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30 text-[10px] font-mono">
            <CheckCircle2 className="h-3 w-3 mr-1" />
            {t("Active")}
          </Badge>
        );
      case "scheduled":
        return <Badge className="bg-blue-500/15 text-blue-500 text-[10px]">{t("Scheduled")}</Badge>;
      case "pending_payment":
        return <Badge className="bg-amber-500/15 text-amber-500 text-[10px]">{t("Pending payment")}</Badge>;
      case "payment_failed":
        return <Badge className="bg-rose-500/15 text-rose-500 text-[10px]">{t("Payment failed")}</Badge>;
      case "pending_approval":
        return (
          <Badge className="bg-amber-500/15 text-amber-500 border-amber-500/30 text-[10px] font-mono">
            <Clock className="h-3 w-3 mr-1" />
            {t("Pending approval")}
          </Badge>
        );
      case "paused":
        return (
          <Badge className="bg-blue-500/15 text-blue-500 border-blue-500/30 text-[10px] font-mono">
            <Pause className="h-3 w-3 mr-1" />
            {t("Paused")}
          </Badge>
        );
      case "rejected":
        return (
          <Badge className="bg-rose-500/15 text-rose-500 border-rose-500/30 text-[10px] font-mono">
            <XCircle className="h-3 w-3 mr-1" />
            {t("Rejected")}
          </Badge>
        );
      case "completed":
        return (
          <Badge variant="secondary" className="text-[10px] font-mono">
            {t("Completed")}
          </Badge>
        );
      default:
        return (
          <Badge variant="outline" className="text-[10px] font-mono">
            {t("Draft")}
          </Badge>
        );
    }
  };

  return (
    <div className="space-y-4 animate-fade-in">
      {/* Top Header & Launch Action */}
      <div className="card-elevated p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Megaphone className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-bold tracking-tight">{t("Sponsored Advertisements & Campaigns")}</h1>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Direct live connection to backend advertising engine. Reach verified talent across community feeds, sidebars, and job boards.")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={adsLoading}
              onClick={() => {
                refreshAds();
                toast.info(t("Refreshed advertisements from server."));
              }}
              className="h-9 text-xs"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${adsLoading ? "animate-spin" : ""}`} />
              {t("Refresh")}
            </Button>
            {!isAdmin && (isVip ? (
              <Button size="sm" onClick={() => setCreateOpen(true)} className="glow-gold h-9 text-xs">
                <Plus className="mr-1.5 h-4 w-4" />
                {t("Create New Ad")}
              </Button>
            ) : (
              <VipUpgradeDialog
                trigger={
                  <Button size="sm" className="glow-gold h-9 text-xs">
                    <Plus className="mr-1.5 h-4 w-4" />
                    {t("Upgrade to Pro to create ads")}
                  </Button>
                }
              />
            ))}
          </div>
        </div>

        {/* Analytics KPI Metric Cards */}
        <div className="mt-6 grid grid-cols-2 md:grid-cols-6 gap-3">
          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Total Campaigns")}</span>
              <Megaphone className="h-3.5 w-3.5 text-primary" />
            </div>
            <p className="text-xl font-bold mt-1">{stats.total}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Active Running")}</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
            </div>
            <p className="text-xl font-bold mt-1 text-emerald-500">{stats.activeCount}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Total Impressions")}</span>
              <Eye className="h-3.5 w-3.5 text-blue-400" />
            </div>
            <p className="text-xl font-bold mt-1">{stats.totalImpressions.toLocaleString()}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Total Clicks")}</span>
              <MousePointerClick className="h-3.5 w-3.5 text-indigo-400" />
            </div>
            <p className="text-xl font-bold mt-1">{stats.totalClicks.toLocaleString()}</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Average CTR")}</span>
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <p className="text-xl font-bold mt-1">{stats.avgCtr}%</p>
          </div>

          <div className="bg-card/70 border border-border/60 rounded-lg p-3">
            <div className="flex items-center justify-between text-muted-foreground text-[11px]">
              <span>{t("Budget Allocated")}</span>
              <DollarSign className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <p className="text-xl font-bold mt-1">{stats.totalBudget.toLocaleString()} ETB</p>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="card-elevated p-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Status Filters */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 text-xs">
            <Button
              size="sm"
              variant={statusFilter === "all" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5"
              onClick={() => setStatusFilter("all")}
            >
              {t("All")} ({stats.total})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "active" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5"
              onClick={() => setStatusFilter("active")}
            >
              {t("Active")} ({stats.activeCount})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "pending_approval" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5"
              onClick={() => setStatusFilter("pending_approval")}
            >
              {t("Pending approval")} ({stats.pendingCount})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "scheduled" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5"
              onClick={() => setStatusFilter("scheduled")}
            >
              {t("Scheduled")} ({stats.scheduledCount})
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "paused" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5"
              onClick={() => setStatusFilter("paused")}
            >
              {t("Paused")}
            </Button>
            <Button
              size="sm"
              variant={statusFilter === "draft" ? "default" : "ghost"}
              className="h-8 text-xs px-2.5"
              onClick={() => setStatusFilter("draft")}
            >
              {t("Drafts")} ({stats.draftCount})
            </Button>
          </div>

          {/* Placement Selector & Search */}
          <div className="flex items-center gap-2">
            <Select value={placementFilter} onValueChange={setPlacementFilter}>
              <SelectTrigger className="h-8 text-xs w-[140px]">
                <SelectValue placeholder={t("Placement")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("All Placements")}</SelectItem>
                <SelectItem value="feed">{t("Community feed")}</SelectItem>
                <SelectItem value="jobs">{t("Jobs")}</SelectItem>
                <SelectItem value="sidebar">{t("Right sidebar")}</SelectItem>
              </SelectContent>
            </Select>

            <div className="relative w-48 sm:w-60">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input
                placeholder={t("Search campaigns...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Campaigns Grid & List */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filteredAds.length === 0 ? (
          <div className="col-span-full card-elevated p-12 text-center">
            <Megaphone className="mx-auto h-12 w-12 text-muted-foreground/40 mb-3" />
            <h3 className="font-semibold text-base">{t("No advertisement campaigns found")}</h3>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {searchQuery || statusFilter !== "all"
                ? t("No campaigns matched your current search or status filter.")
                : t("Create your first sponsored campaign to reach top verified candidates and employers.")}
            </p>
            {!isAdmin && <Button size="sm" onClick={() => setCreateOpen(true)} className="glow-gold mt-4 h-8 text-xs">
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              {t("Launch Campaign Now")}
            </Button>}
          </div>
        ) : (
          filteredAds.map((ad) => (
            <div
              key={ad.id}
              className="card-elevated flex flex-col justify-between overflow-hidden border border-border/70 hover:border-primary/40 transition-all group"
            >
              {/* Creative Banner */}
              <div className="h-32 w-full bg-muted/40 relative overflow-hidden">
                {ad.imageUrl ? (
                  <img
                    src={ad.imageUrl}
                    alt={ad.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                    onError={(e) => {
                      (e.target as HTMLElement).style.display = "none";
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-primary/5">
                    <Megaphone className="h-10 w-10 text-primary/30" />
                  </div>
                )}
                <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                  {getStatusBadge(ad.status)}
                </div>
                <div className="absolute top-2.5 right-2.5">
                  <Badge variant="secondary" className="text-[10px] uppercase font-mono bg-background/80 backdrop-blur-sm">
                    {ad.placement === "sidebar" || ad.placement === "search"
                      ? t("Right sidebar")
                      : ad.placement}
                  </Badge>
                </div>
              </div>

              {/* Body */}
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-sm leading-tight text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                    {ad.title}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2 leading-relaxed">
                    {ad.description}
                  </p>
                </div>

                {/* Performance Output Display Fields */}
                <div className="bg-muted/30 rounded-lg p-2.5 border border-border/50 grid grid-cols-3 gap-2 text-center text-xs">
                  <div>
                    <span className="text-[10px] text-muted-foreground block">{t("Impressions")}</span>
                    <span className="font-semibold text-foreground">{ad.impressions?.toLocaleString() || 0}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">{t("Clicks")}</span>
                    <span className="font-semibold text-foreground">{ad.clicks?.toLocaleString() || 0}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-muted-foreground block">{t("CTR")}</span>
                    <span className="font-semibold text-primary">{ad.ctr || "0.0%"}</span>
                  </div>
                </div>

                {/* Budget & Schedule Info */}
                <div className="text-[11px] text-muted-foreground space-y-1 pt-1 border-t border-border/50">
                  <div className="flex items-center justify-between">
                    <span>{t("Budget")}:</span>
                    <span className="font-semibold text-foreground">
                      {ad.budget?.amount?.toLocaleString()} {ad.budget?.currency || "ETB"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>{t("Schedule")}:</span>
                    <span>
                      {ad.startDate} → {ad.endDate}
                    </span>
                  </div>
                  {ad.packageDays && (
                    <div className="flex items-center justify-between">
                      <span>{t("Package / remaining")}:</span>
                      <span>{ad.packageDays} {t("days")} / {Math.max(0, Math.ceil((new Date(ad.endDate).getTime() - Date.now()) / 86400000))} {t("days")}</span>
                    </div>
                  )}
                  {ad.paymentReference && (
                    <div className="truncate">{t("Payment reference")}: <span className="font-mono">{ad.paymentReference}</span></div>
                  )}
                  <div className="flex items-center justify-between pt-0.5">
                    <span className="truncate max-w-[140px] text-[10px] font-mono text-muted-foreground">
                      {ad.targetUrl}
                    </span>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-muted-foreground hover:text-foreground"
                        onClick={() => copyUrl(ad.targetUrl, ad.id)}
                        title={t("Copy destination link")}
                      >
                        {copiedId === ad.id ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-muted-foreground hover:text-primary"
                        asChild
                        title={t("Open destination")}
                      >
                        <a href={ad.targetUrl} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Controls */}
              <div className="bg-muted/15 border-t border-border/60 px-4 py-2.5 flex items-center justify-between gap-1.5 text-xs">
                {/* State Transition Actions */}
                <div className="flex items-center gap-1">
                  {(ad.status === "pending_payment" || ad.status === "payment_failed") && !isAdmin && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={actionLoadingId === ad.id}
                      onClick={async () => {
                        setActionLoadingId(ad.id);
                        try {
                          const payment = await advertisementApi.startCheckout(ad.id);
                          if (!payment.checkoutUrl) throw new Error(t("Payment gateway did not return a checkout link."));
                          window.location.assign(payment.checkoutUrl);
                        } catch (error: unknown) {
                          toast.error(getErrorMessage(error, t("Could not continue payment.")));
                        } finally {
                          setActionLoadingId(null);
                        }
                      }}
                    >
                      <CreditCard className="mr-1 h-3 w-3" /> {t("Pay / Continue")}
                    </Button>
                  )}

                  {ad.status === "pending_approval" && (isAdmin || role === "admin") && (
                    <>
                      <Button
                        size="sm"
                        variant="default"
                        className="h-7 text-xs bg-emerald-600 hover:bg-emerald-700"
                        disabled={actionLoadingId === ad.id}
                        onClick={() => handleApprove(ad.id)}
                      >
                        {t("Approve")}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-7 text-xs text-rose-500"
                        disabled={actionLoadingId === ad.id}
                        onClick={() => handleReject(ad.id)}
                      >
                        {t("Reject")}
                      </Button>
                    </>
                  )}

                  {!isAdmin && (ad.status === "active" || ad.status === "paused") && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs"
                      disabled={actionLoadingId === ad.id}
                      onClick={() => handleToggle(ad)}
                    >
                      {actionLoadingId === ad.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />
                      ) : ad.status === "active" ? (
                        <Pause className="h-3.5 w-3.5 mr-1" />
                      ) : (
                        <Play className="h-3.5 w-3.5 mr-1" />
                      )}
                      {ad.status === "active" ? t("Pause") : t("Resume")}
                    </Button>
                  )}
                </div>

                <div className="flex items-center gap-1">
                  {isAdmin &&
                    ["pending_approval", "scheduled", "active", "paused"].includes(ad.status) &&
                    ad.paymentStatus === "verified" && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-primary"
                        title={t("Reschedule campaign")}
                        aria-label={`${t("Reschedule campaign")} ${ad.title}`}
                        onClick={() => {
                          setRescheduleTargetAd(ad);
                          setRescheduleStartDate(ad.startDate.slice(0, 10));
                        }}
                      >
                        <Calendar className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  {/* Edit Button */}
                  {!isAdmin && ad.paymentStatus !== "verified" && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={() => openEditModal(ad)}
                    title={t("Edit Campaign")}
                  >
                    <Edit className="h-3.5 w-3.5" />
                  </Button>
                  )}

                  {/* Delete Button */}
                  {!isAdmin && role !== "admin" && canDeleteAdvertisement(ad) && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 text-destructive hover:bg-destructive/10"
                    disabled={actionLoadingId === ad.id}
                    onClick={() => setDeleteTargetAd(ad)}
                    aria-label={`${t("Delete campaign")} ${ad.title}`}
                    title={t("Delete your campaign")}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* CREATE AD DIALOG */}
      {!isAdmin && <CreateAdDialog open={createOpen} onOpenChange={setCreateOpen} />}
      {isAdmin && <AdvertisementPricingPanel />}

      {/* EDIT AD DIALOG */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleEditSubmit}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Edit className="h-5 w-5 text-primary" />
                {t("Edit Advertisement Campaign")}
              </DialogTitle>
              <DialogDescription>
                {t("Update your live campaign copy, destination URL, or creative banner.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3 py-3 text-xs">
              <div>
                <Label className="text-xs font-semibold">{t("Title")}</Label>
                <Input
                  className="mt-1 text-xs"
                  value={editForm.title}
                  onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">{t("Description / Body")}</Label>
                <Textarea
                  rows={3}
                  className="mt-1 text-xs"
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">{t("Target URL")}</Label>
                <Input
                  className="mt-1 text-xs"
                  value={editForm.targetUrl}
                  onChange={(e) => setEditForm({ ...editForm, targetUrl: e.target.value })}
                  required
                />
              </div>

              <div>
                <Label className="text-xs font-semibold">{t("Banner Image URL")}</Label>
                <Input
                  className="mt-1 text-xs"
                  value={editForm.imageUrl}
                  onChange={(e) => setEditForm({ ...editForm, imageUrl: e.target.value })}
                />
              </div>

            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={isSubmitting} className="glow-gold">
                {isSubmitting ? t("Saving...") : t("Save Changes")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteTargetAd !== null}
        onOpenChange={(open) => {
          if (!open && actionLoadingId !== deleteTargetAd?.id) setDeleteTargetAd(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Delete your ad campaign")}?</DialogTitle>
            <DialogDescription>
              {deleteTargetAd && (
                <>
                  <span className="font-medium">"{deleteTargetAd.title}"</span> - {t("This cannot be undone.")}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col-reverse items-center justify-center sm:flex-row sm:justify-center">
            <Button
              type="button"
              variant="outline"
              disabled={actionLoadingId === deleteTargetAd?.id}
              onClick={() => setDeleteTargetAd(null)}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={actionLoadingId === deleteTargetAd?.id}
              onClick={() => void handleDelete()}
            >
              {actionLoadingId === deleteTargetAd?.id && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t("Delete campaign")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={rescheduleTargetAd !== null}
        onOpenChange={(open) => {
          if (!open && actionLoadingId !== rescheduleTargetAd?.id) setRescheduleTargetAd(null);
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t("Reschedule advertisement")}</DialogTitle>
            <DialogDescription>
              {rescheduleTargetAd?.title}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="admin-ad-start-date">{t("Start date")}</Label>
            <Input
              id="admin-ad-start-date"
              type="date"
              value={rescheduleStartDate}
              onChange={(event) => setRescheduleStartDate(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={actionLoadingId === rescheduleTargetAd?.id}
              onClick={() => setRescheduleTargetAd(null)}
            >
              {t("Cancel")}
            </Button>
            <Button
              type="button"
              disabled={!rescheduleStartDate || actionLoadingId === rescheduleTargetAd?.id}
              onClick={() => void handleReschedule()}
            >
              {actionLoadingId === rescheduleTargetAd?.id && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {t("Save schedule")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
