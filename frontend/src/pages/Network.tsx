import { useCallback, useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Filter,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { useApp } from "@/store/AppStore";
import {
  connectionApi,
  type BackendConnection,
  type ConnectionRecommendation,
  type ConnectionRecommendationsPage,
  type ConnectionStatusResult,
} from "@/lib/connectionApi";
import { userApi } from "@/lib/userApi";
import { toast } from "sonner";
import { useT } from "@/lib/language";

const getRequestErrorMessage = (error: unknown, fallback: string): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = error.response;
    if (typeof response === "object" && response !== null && "data" in response) {
      const data = response.data;
      if (typeof data === "object" && data !== null && "message" in data) {
        if (typeof data.message === "string") return data.message;
      }
    }
  }
  return error instanceof Error ? error.message : fallback;
};

export const Network = () => {
  const t = useT();
  const {
    liveConnections,
    refreshConnections,
    incomingRequests,
    outgoingRequests,
    acceptRequest,
    declineRequest,
    withdrawRequest,
    removeConnection,
    getConnectionStatus,
  } = useApp();

  const [activeTab, setActiveTab] = useState<string>("mine");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [recommendations, setRecommendations] = useState<ConnectionRecommendation[]>([]);
  const [recommendationsPage, setRecommendationsPage] = useState<ConnectionRecommendationsPage>({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  });
  const [recommendationsLoading, setRecommendationsLoading] = useState(false);
  const [recommendationsLoadingMore, setRecommendationsLoadingMore] = useState(false);
  const [recommendationsError, setRecommendationsError] = useState<string | null>(null);

  // Send request dialog state
  const [isSendDialogOpen, setIsSendDialogOpen] = useState<boolean>(false);
  const [targetRecipientId, setTargetRecipientId] = useState<string>("");
  const [isSending, setIsSending] = useState<boolean>(false);

  // Status inspector dialog state
  const [isStatusDialogOpen, setIsStatusDialogOpen] = useState<boolean>(false);
  const [inspectUserId, setInspectUserId] = useState<string>("");
  const [isInspecting, setIsInspecting] = useState<boolean>(false);
  const [inspectionResult, setInspectionResult] = useState<ConnectionStatusResult | null>(null);

  // Fetch current user id on mount
  useEffect(() => {
    userApi
      .getMyProfile()
      .then((res) => {
        if (res?.user?._id) {
          setCurrentUserId(res.user._id);
        }
      })
      .catch(() => {});
  }, []);

  const loadRecommendations = useCallback(async (page = 1, append = false) => {
    if (append) setRecommendationsLoadingMore(true);
    else setRecommendationsLoading(true);
    setRecommendationsError(null);
    try {
      const response = await connectionApi.getRecommendations({ page, limit: 12 });
      setRecommendations((current) => {
        if (!append) return response.data.recommendations;
        const existingIds = new Set(current.map((recommendation) => recommendation.userId));
        return [
          ...current,
          ...response.data.recommendations.filter((recommendation) => !existingIds.has(recommendation.userId)),
        ];
      });
      setRecommendationsPage(response.meta.pagination);
    } catch (requestError: unknown) {
      const message = requestError instanceof Error
        ? requestError.message
        : t("Unable to load connection recommendations.");
      setRecommendationsError(message);
      toast.error(message);
    } finally {
      setRecommendationsLoading(false);
      setRecommendationsLoadingMore(false);
    }
  }, [t]);

  useEffect(() => {
    if (activeTab === "discover") void loadRecommendations();
  }, [activeTab, loadRecommendations]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshConnections();
      toast.success(t("Connections refreshed from server"));
    } catch {
      toast.error(t("Failed to refresh connections"));
    } finally {
      setIsRefreshing(false);
    }
  };

  // Helper to extract partner info from a connection record
  const getPartnerDetails = (conn: BackendConnection) => {
    const reqObj = typeof conn.requesterId === "object" ? conn.requesterId : conn.requester;
    const recObj = typeof conn.recipientId === "object" ? conn.recipientId : conn.recipient;
    const reqId = reqObj?._id || (typeof conn.requesterId === "string" ? conn.requesterId : "");
    const recId = recObj?._id || (typeof conn.recipientId === "string" ? conn.recipientId : "");

    const isRequester = reqId === currentUserId;
    const partner = isRequester ? recObj : reqObj;
    const partnerId = isRequester ? recId : reqId;

    const partnerName = partner
      ? `${partner.firstName || ""} ${partner.lastName || ""}`.trim() || partner.email || t("Platform User")
      : t("Platform User");

    const partnerAvatar =
      partner?.profilePicture ||
      partner?.avatar ||
      `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(partnerName)}`;

    const partnerHeadline =
      partner?.headline || (partner?.role ? `${partner.role.charAt(0).toUpperCase() + partner.role.slice(1)}` : t("Member · GoldHire"));

    const partnerEmail = partner?.email || "";
    const partnerCompany = partner?.company || "";

    return {
      partner,
      partnerId,
      partnerName,
      partnerAvatar,
      partnerHeadline,
      partnerEmail,
      partnerCompany,
      isRequester,
    };
  };

  // Categorize connections
  const connectedList = useMemo(() => {
    return liveConnections.filter((c) => c.status === "accepted");
  }, [liveConnections]);

  const receivedInvitesList = useMemo(() => {
    return liveConnections.filter((c) => {
      if (c.status !== "pending") return false;
      const recId = connRecipientId(c);
      return recId === currentUserId;
    });
  }, [liveConnections, currentUserId]);

  const sentInvitesList = useMemo(() => {
    return liveConnections.filter((c) => {
      if (c.status !== "pending") return false;
      const reqId = connRequesterId(c);
      return reqId === currentUserId;
    });
  }, [liveConnections, currentUserId]);

  function connRequesterId(c: BackendConnection): string {
    return typeof c.requesterId === "string"
      ? c.requesterId
      : c.requesterId?._id || c.requester?._id || "";
  }
  function connRecipientId(c: BackendConnection): string {
    return typeof c.recipientId === "string"
      ? c.recipientId
      : c.recipientId?._id || c.recipient?._id || "";
  }

  // Filter connections by search query
  const filterList = (list: BackendConnection[]) => {
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter((c) => {
      const { partnerName, partnerHeadline, partnerEmail, partnerCompany } = getPartnerDetails(c);
      return (
        partnerName.toLowerCase().includes(q) ||
        partnerHeadline.toLowerCase().includes(q) ||
        partnerEmail.toLowerCase().includes(q) ||
        partnerCompany.toLowerCase().includes(q)
      );
    });
  };

  // Check connection state for a target user ID
  const getUserConnectionState = (userId: string) => {
    const conn = liveConnections.find((c) => {
      const { partnerId } = getPartnerDetails(c);
      return partnerId === userId;
    });
    if (!conn) return "none";
    return conn.status;
  };

  // Send connection request handler
  const handleSendRequest = async (recipientIdToUse?: string, keepDiscoverOpen = false) => {
    const idToSend = (recipientIdToUse || targetRecipientId).trim();
    if (!idToSend) {
      toast.error(t("Please enter a valid recipient user ID"));
      return;
    }
    if (!/^[0-9a-fA-F]{24}$/.test(idToSend)) {
      toast.error(t("User ID must be a valid 24-character MongoDB ObjectId"));
      return;
    }
    if (idToSend === currentUserId) {
      toast.error(t("You cannot send a connection request to yourself"));
      return;
    }

    setIsSending(true);
    try {
      await connectionApi.sendRequest(idToSend);
      toast.success(t("Connection request sent successfully!"));
      setTargetRecipientId("");
      setIsSendDialogOpen(false);
      await refreshConnections();
      if (keepDiscoverOpen) {
        setRecommendations((current) => current.filter((recommendation) => recommendation.userId !== idToSend));
      } else {
        setActiveTab("sent");
      }
    } catch (error: unknown) {
      toast.error(getRequestErrorMessage(error, t("Failed to send connection request")));
    } finally {
      setIsSending(false);
    }
  };

  const handleDismissRecommendation = async (userId: string) => {
    try {
      await connectionApi.dismissRecommendation(userId);
      setRecommendations((current) =>
        current.filter((recommendation) => recommendation.userId !== userId)
      );
      setRecommendationsPage((current) => ({
        ...current,
        total: Math.max(0, current.total - 1),
      }));
      toast.success(t("Recommendation dismissed."));
    } catch (requestError: unknown) {
      toast.error(
        requestError instanceof Error
          ? requestError.message
          : t("Could not dismiss this recommendation.")
      );
    }
  };

  const handleLoadMoreRecommendations = () => {
    void loadRecommendations(recommendationsPage.page + 1, true);
  };

  // Inspect connection status handler
  const handleInspectStatus = async (userIdToInspect?: string) => {
    const id = (userIdToInspect || inspectUserId).trim();
    if (!id) {
      toast.error(t("Please provide a user ID to check"));
      return;
    }
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      toast.error(t("User ID must be a valid 24-character MongoDB ObjectId"));
      return;
    }

    setIsInspecting(true);
    try {
      const res = await connectionApi.getConnectionStatus(id);
      setInspectionResult(res.data);
      toast.success(t("Connection status retrieved"));
    } catch (error: unknown) {
      toast.error(getRequestErrorMessage(error, t("Failed to check status")));
      setInspectionResult(null);
    } finally {
      setIsInspecting(false);
    }
  };

  return (
    <AppLayout rightVariant="network">
      <div className="space-y-6">
        {/* Header Banner */}
        <div className="card-elevated relative overflow-hidden p-6 sm:p-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <Users className="h-6 w-6 text-primary" />
                <h1 className="text-2xl font-bold tracking-tight">{t("Professional Network")}</h1>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {t("Manage your live connections, handle incoming invitations, and expand your professional circle.")}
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

              {/* Status Inspector Dialog */}
              <Dialog open={isStatusDialogOpen} onOpenChange={setIsStatusDialogOpen}>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-primary" />
                    <span>{t("Check Status")}</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[480px]">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <ShieldCheck className="h-5 w-5 text-primary" />
                      {t("Live Connection Status Inspector")}
                    </DialogTitle>
                    <DialogDescription>
                      {t("Query the backend REST endpoint")} <code className="text-xs bg-muted px-1.5 py-0.5 rounded">GET /api/v1/connections/status/:userId</code> {t("in real-time.")}
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4 py-3">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-muted-foreground">{t("Target User ID (MongoDB ObjectId)")}</label>
                      <div className="flex gap-2">
                        <Input
                          placeholder={t("e.g. 6b00283dc8e119f10bb18747")}
                          value={inspectUserId}
                          onChange={(e) => setInspectUserId(e.target.value)}
                        />
                        <Button
                          onClick={() => handleInspectStatus()}
                          disabled={isInspecting || !inspectUserId.trim()}
                        >
                          {isInspecting ? <Loader2 className="h-4 w-4 animate-spin" /> : t("Check")}
                        </Button>
                      </div>
                    </div>

                    {/* Result Display */}
                    {inspectionResult && (
                      <div className="rounded-lg border border-border bg-muted/40 p-4 space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">{t("Connection Status:")}</span>
                          <Badge
                            variant={
                              inspectionResult.status === "accepted"
                                ? "default"
                                : inspectionResult.status === "pending"
                                ? "secondary"
                                : "outline"
                            }
                            className="capitalize"
                          >
                            {inspectionResult.status}
                          </Badge>
                        </div>
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">{t("Connected:")}</span>
                          <span className={inspectionResult.connected ? "text-green-500 font-semibold" : "text-muted-foreground"}>
                            {inspectionResult.connected ? t("Yes") : t("No")}
                          </span>
                        </div>
                        {inspectionResult.connection && (
                          <div className="pt-2 border-t border-border/60 text-xs text-muted-foreground space-y-1">
                            <p><strong>{t("Connection ID:")}</strong> {inspectionResult.connection._id}</p>
                            <p><strong>{t("Created At:")}</strong> {new Date(inspectionResult.connection.createdAt).toLocaleString()}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </DialogContent>
              </Dialog>

              {/* Send Request Dialog */}
              <Dialog open={isSendDialogOpen} onOpenChange={setIsSendDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" className="gap-1.5 glow-gold">
                    <UserPlus className="h-4 w-4" />
                    <span>{t("Connect with User")}</span>
                  </Button>
                </DialogTrigger>
                <DialogContent className="sm:max-w-[500px]">
                  <DialogHeader>
                    <DialogTitle className="flex items-center gap-2">
                      <UserPlus className="h-5 w-5 text-primary" />
                      {t("Send Connection Request")}
                    </DialogTitle>
                    <DialogDescription>
                      {t("Initiate a connection using the recipient's MongoDB User ID via")} <code className="text-xs bg-muted px-1.5 py-0.5 rounded">POST /api/v1/connections</code>.
                    </DialogDescription>
                  </DialogHeader>

                  <div className="space-y-4 py-3">
                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-muted-foreground">{t("Recipient User ID")}</label>
                      <Input
                        placeholder={t("e.g. 6b00283dc8e119f10bb18747")}
                        value={targetRecipientId}
                        onChange={(e) => setTargetRecipientId(e.target.value)}
                      />
                      <p className="text-[11px] text-muted-foreground">{t("Must be a 24-character hexadecimal MongoDB ObjectId.")}</p>
                    </div>

                    <p className="text-xs text-muted-foreground">
                      {t("Discover recommended people to connect, or enter their user ID above.")}
                    </p>
                  </div>

                  <DialogFooter>
                    <Button variant="outline" onClick={() => setIsSendDialogOpen(false)}>
                      {t("Cancel")}
                    </Button>
                    <Button
                      onClick={() => handleSendRequest()}
                      disabled={isSending || !targetRecipientId.trim()}
                      className="gap-2"
                    >
                      {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
                      {t("Send Request")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-6 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={t("Search connections by name, role, email, or company...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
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
          </div>
        </div>

        {/* Tabs System */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="mine" className="gap-1.5">
              <UserCheck className="h-4 w-4" />
              <span>{t("Connections")}</span>
              <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-xs">
                {connectedList.length}
              </Badge>
            </TabsTrigger>

            <TabsTrigger value="invites" className="gap-1.5">
              <Clock className="h-4 w-4" />
              <span>{t("Received")}</span>
              {receivedInvitesList.length > 0 && (
                <Badge variant="default" className="ml-1 h-5 px-1.5 text-xs bg-primary text-primary-foreground">
                  {receivedInvitesList.length}
                </Badge>
              )}
            </TabsTrigger>

            <TabsTrigger value="sent" className="gap-1.5">
              <UserPlus className="h-4 w-4" />
              <span>{t("Sent")}</span>
              {sentInvitesList.length > 0 && (
                <Badge variant="outline" className="ml-1 h-5 px-1.5 text-xs">
                  {sentInvitesList.length}
                </Badge>
              )}
            </TabsTrigger>

            <TabsTrigger value="discover" className="gap-1.5">
              <Users className="h-4 w-4" />
              <span>{t("Discover")}</span>
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Connected Users */}
          <TabsContent value="mine" className="mt-6 space-y-4">
            {filterList(connectedList).length === 0 ? (
              <EmptyState
                icon={<UserCheck className="h-10 w-10 text-muted-foreground" />}
                title={t(searchQuery ? "No matching connections found" : "No active connections yet")}
                description={
                  searchQuery
                    ? t("Try adjusting your search terms.")
                    : t("Connect with colleagues, recruiters, and candidates to build your network.")
                }
                action={
                  <Button onClick={() => setActiveTab("discover")} className="gap-2">
                    <UserPlus className="h-4 w-4" />
                    {t("Discover People")}
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {filterList(connectedList).map((conn) => {
                  const { partnerId, partnerName, partnerAvatar, partnerHeadline, partnerEmail, partnerCompany } =
                    getPartnerDetails(conn);
                  return (
                    <div
                      key={conn._id}
                      className="card-elevated hover-lift relative flex min-w-0 flex-col justify-between overflow-hidden border border-border/80 p-5"
                    >
                      <div className="flex items-start gap-4">
                        <Avatar className="h-14 w-14 border-2 border-primary/20">
                          <AvatarImage src={partnerAvatar} />
                          <AvatarFallback>{partnerName[0]}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-semibold text-base truncate">{partnerName}</h3>
                            <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-xs">
                              {t("Connected")}
                            </Badge>
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{partnerHeadline}</p>
                          {partnerCompany && (
                            <p className="mt-1 text-xs font-medium text-foreground/80">{partnerCompany}</p>
                          )}
                          {partnerEmail && (
                            <p className="mt-0.5 text-[11px] text-muted-foreground flex items-center gap-1">
                              <Mail className="h-3 w-3" />
                              <span className="truncate">{partnerEmail}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 space-y-3 border-t border-border/60 pt-3">
                        <span className="block text-[11px] text-muted-foreground">
                          {t("Since")} {conn.acceptedAt ? new Date(conn.acceptedAt).toLocaleDateString() : new Date(conn.createdAt).toLocaleDateString()}
                        </span>

                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <Link to={`/profile/${partnerId}`} className="min-w-[7rem] flex-1">
                            <Button size="sm" variant="outline" className="h-9 w-full justify-center px-2">
                              {t("View Profile")}
                            </Button>
                          </Link>
                          <Link
                            to={`/messages?with=${encodeURIComponent(partnerName)}&partnerId=${partnerId}`}
                            aria-label={`${t("Message")} ${partnerName}`}
                            title={t("Message")}
                          >
                            <Button
                              size="icon"
                              className="h-9 w-9 glow-gold"
                              aria-label={`${t("Message")} ${partnerName}`}
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Button>
                          </Link>

                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-9 w-9 shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={async () => {
                              try {
                                await removeConnection(conn._id);
                                toast.success(`${t("Removed connection with")} ${partnerName}`);
                              } catch {
                                toast.error(t("Failed to remove connection"));
                              }
                            }}
                            title={t("Remove connection")}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: Received Invitations */}
          <TabsContent value="invites" className="mt-6 space-y-4">
            {filterList(receivedInvitesList).length === 0 ? (
              <EmptyState
                icon={<Clock className="h-10 w-10 text-muted-foreground" />}
                title={t("No pending invitations")}
                description={t("When someone invites you to connect, their request will appear here.")}
              />
            ) : (
              <div className="space-y-3">
                {filterList(receivedInvitesList).map((conn) => {
                  const { partnerName, partnerAvatar, partnerHeadline, partnerEmail, partnerCompany } =
                    getPartnerDetails(conn);
                  return (
                    <div
                      key={conn._id}
                      className="card-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 border border-border/80"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <Avatar className="h-14 w-14">
                          <AvatarImage src={partnerAvatar} />
                          <AvatarFallback>{partnerName[0]}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-base truncate">{partnerName}</h3>
                            <Badge variant="outline" className="bg-amber-500/10 text-amber-500 border-amber-500/20 text-xs">
                              Invitation Pending
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{partnerHeadline}</p>
                          {partnerCompany && (
                            <p className="text-xs font-medium text-foreground/80">{partnerCompany}</p>
                          )}
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            Received on {new Date(conn.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <Button
                          size="sm"
                          className="h-9 gap-1.5 glow-gold"
                          onClick={async () => {
                            try {
                              await acceptRequest(conn._id);
                              toast.success(`${t("Connected with")} ${partnerName}!`);
                            } catch {
                              toast.error(t("Failed to accept invitation"));
                            }
                          }}
                        >
                          <Check className="h-4 w-4" />
                          <span>{t("Accept")}</span>
                        </Button>

                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 gap-1.5 text-muted-foreground hover:text-foreground"
                          onClick={async () => {
                            try {
                              await declineRequest(conn._id);
                              toast.success(t("Invitation declined"));
                            } catch {
                              toast.error(t("Failed to decline invitation"));
                            }
                          }}
                        >
                          <X className="h-4 w-4" />
                          <span>{t("Decline")}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: Sent Invitations */}
          <TabsContent value="sent" className="mt-6 space-y-4">
            {filterList(sentInvitesList).length === 0 ? (
              <EmptyState
                icon={<UserPlus className="h-10 w-10 text-muted-foreground" />}
                title={t("No outgoing requests")}
                description={t("You haven't sent any pending connection requests.")}
                action={
                  <Button onClick={() => setIsSendDialogOpen(true)} className="gap-2">
                    <UserPlus className="h-4 w-4" />
                    {t("Send a Request")}
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {filterList(sentInvitesList).map((conn) => {
                  const { partnerName, partnerAvatar, partnerHeadline, partnerEmail, partnerCompany } =
                    getPartnerDetails(conn);
                  return (
                    <div
                      key={conn._id}
                      className="card-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 border border-border/80"
                    >
                      <div className="flex items-center gap-4 min-w-0">
                        <Avatar className="h-14 w-14">
                          <AvatarImage src={partnerAvatar} />
                          <AvatarFallback>{partnerName[0]}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-base truncate">{partnerName}</h3>
                            <Badge variant="outline" className="bg-sky-500/10 text-sky-500 border-sky-500/20 text-xs">
                              {t("Request Sent")}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{partnerHeadline}</p>
                          {partnerCompany && (
                            <p className="text-xs font-medium text-foreground/80">{partnerCompany}</p>
                          )}
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {t("Sent on")} {new Date(conn.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-end sm:self-center">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 gap-1.5 text-destructive hover:bg-destructive/10 hover:text-destructive"
                          onClick={async () => {
                            try {
                              await withdrawRequest(conn._id);
                              toast.success(t("Request withdrawn"));
                            } catch {
                              toast.error(t("Failed to withdraw request"));
                            }
                          }}
                        >
                          <X className="h-4 w-4" />
                          <span>{t("Withdraw Request")}</span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* TAB 4: Discovery */}
          <TabsContent value="discover" className="mt-6 space-y-4">
            <div className="card-elevated p-4">
              <p className="text-sm font-medium">{t("People matched to your professional network")}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {t("Recommendations consider mutual connections, skills, profession, education, interests, and location.")}
              </p>
            </div>

            {recommendationsLoading && recommendations.length === 0 ? (
              <div className="card-elevated flex items-center justify-center gap-2 p-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t("Finding relevant people…")}
              </div>
            ) : recommendationsError && recommendations.length === 0 ? (
              <EmptyState
                icon={<Users className="h-10 w-10 text-muted-foreground" />}
                title={t("Recommendations unavailable")}
                description={recommendationsError}
                action={<Button onClick={() => void loadRecommendations()}>{t("Try again")}</Button>}
              />
            ) : recommendations.length === 0 ? (
              <EmptyState
                icon={<Users className="h-10 w-10 text-muted-foreground" />}
                title={t("No new recommendations")}
                description={t("You’re up to date. New people will appear as your network grows.")}
              />
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                  {recommendations.map((person) => {
                    const name = `${person.firstName} ${person.lastName}`.trim();
                    const roles = person.roles.map((role) =>
                      role === "job_seeker" ? t("Candidate") : t("Employer")
                    ).join(" + ");
                    const status = getUserConnectionState(person.userId);
                    const location = typeof person.location === "string"
                      ? person.location
                      : [person.location?.city, person.location?.country].filter(Boolean).join(", ");

                    return (
                      <article
                        key={person.userId}
                        className="card-elevated hover-lift flex flex-col items-center border border-border/80 p-5 text-center"
                      >
                        <div className="mb-2 flex w-full justify-end">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-muted-foreground"
                            aria-label={`${t("Dismiss")} ${name}`}
                            title={t("Show fewer recommendations like this")}
                            onClick={() => void handleDismissRecommendation(person.userId)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                        <Link to={`/profile/${person.userId}`} className="flex flex-col items-center">
                          <Avatar className="h-16 w-16 border-2 border-primary/20">
                            <AvatarImage src={person.profileImage || undefined} alt={name} />
                            <AvatarFallback>{name.slice(0, 1) || "U"}</AvatarFallback>
                          </Avatar>
                          <h3 className="mt-3 font-semibold">{name}</h3>
                        </Link>
                        <Badge variant="outline" className="mt-1 text-[11px]">
                          {roles || person.role}
                        </Badge>
                        <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                          {person.headline || t("Professional member")}
                        </p>
                        {person.company && (
                          <p className="mt-1 text-[11px] font-medium text-foreground/70">{person.company}</p>
                        )}
                        {location && (
                          <p className="mt-1 text-[11px] text-muted-foreground">{location}</p>
                        )}
                        <p className="mt-3 text-xs font-medium text-primary">
                          {person.mutualConnections > 0
                            ? `${person.mutualConnections} ${t(person.mutualConnections === 1 ? "mutual connection" : "mutual connections")}`
                            : t("No mutual connections")}
                        </p>
                        {person.sharedSkills.length > 0 && (
                          <div className="mt-2 flex flex-wrap justify-center gap-1">
                            {person.sharedSkills.map((skill) => (
                              <Badge key={skill} variant="secondary" className="text-[10px]">{skill}</Badge>
                            ))}
                          </div>
                        )}
                        <div className="mt-4 w-full border-t border-border/60 pt-3">
                          {status === "accepted" ? (
                            <Button size="sm" variant="secondary" className="w-full gap-1" disabled>
                              <Check className="h-3.5 w-3.5 text-emerald-500" />
                              {t("Connected")}
                            </Button>
                          ) : status === "pending" ? (
                            <Button size="sm" variant="outline" className="w-full gap-1" disabled>
                              <Clock className="h-3.5 w-3.5 text-amber-500" />
                              {t("Request pending")}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              className="w-full gap-1.5 glow-gold"
                              disabled={isSending}
                              onClick={() => void handleSendRequest(person.userId, true)}
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                              {t("Connect")}
                            </Button>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {recommendationsPage.page < recommendationsPage.totalPages && (
                  <div className="flex justify-center">
                    <Button
                      variant="outline"
                      onClick={handleLoadMoreRecommendations}
                      disabled={recommendationsLoadingMore}
                    >
                      {recommendationsLoadingMore
                        ? <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        : null}
                      {t("Load more")}
                    </Button>
                  </div>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>
      </div>
    </AppLayout>
  );
};

const EmptyState = ({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) => (
  <div className="card-elevated flex flex-col items-center justify-center p-12 text-center">
    <div className="mb-3">{icon}</div>
    <h3 className="font-semibold text-base">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-muted-foreground">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default Network;
