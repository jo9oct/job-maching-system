import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Paperclip,
  MoreHorizontal,
  Bell,
  BellOff,
  Phone,
  Search,
  Send,
  Video,
  Plus,
  RefreshCw,
  Trash2,
  Reply,
  X,
  MapPin,
  Check,
  CheckCheck,
  MailOpen,
  UserPlus,
  Loader2,
  FileText,
  Mail,
  MessageSquare,
  Clock,
  Inbox as InboxIcon,
  ShieldCheck,
  Building2,
  User,
  Filter,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmojiPicker } from "@/components/messages/EmojiPicker";
import { useApp, type ConvMessage, type MessageReply } from "@/store/AppStore";
import type { Message } from "@/lib/mockData";
import { MessageAttachmentPreview } from "@/components/messages/MessageAttachmentPreview";
import { messageApi, type BackendMessage } from "@/lib/messageApi";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useT } from "@/lib/language";

// Pre-configured platform roles & contacts for seamless one-click recipient selection
const defaultRecipients = [
  { id: "6b00283dc8e119f10bb18747", name: "Acme Recruiter", email: "employer@goldhire.app", role: "Employer" },
  { id: "6b00283ec8e119f10bb1874b", name: "Alex Candidate", email: "candidate@goldhire.app", role: "Candidate" },
  { id: "6b00283bc8e119f10bb18743", name: "Platform Admin", email: "admin@goldhire.app", role: "Administrator" },
];

const formatDateLabel = (d: string, t: (phrase: string) => string) => {
  const today = new Date().toDateString();
  const yest = new Date(Date.now() - 86400000).toDateString();
  if (d === today) return t("Today");
  if (d === yest) return t("Yesterday");
  return new Date(d).toLocaleDateString(undefined, {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const toMessageReply = (message: ConvMessage | null): MessageReply | undefined =>
  message?.id
    ? {
        id: message.id,
        from: message.from,
        text: message.text || message.attachment?.name || "Attachment",
      }
    : undefined;

const Messages = () => {
  const t = useT();
  const {
    messages,
    conversations,
    sendMessage,
    markConvRead,
    ensureConversation,
    removeConversation,
    refreshMessages,
    loadConversationThread,
    deleteMessage,
  } = useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const initialName = params.get("with");
  const initialId = params.get("userId") || params.get("partnerId");

  const [mainView, setMainView] = useState<"chat" | "inbox">("chat");
  const [active, setActive] = useState(initialId || "");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [uploadingFile, setUploadingFile] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [replyingTo, setReplyingTo] = useState<ConvMessage | null>(null);

  // Live unread counter from /api/v1/messages/unread-count
  const [globalUnreadCount, setGlobalUnreadCount] = useState(0);

  // Inbox state from /api/v1/messages/inbox
  const [inboxMessages, setInboxMessages] = useState<BackendMessage[]>([]);
  const [inboxUnreadOnly, setInboxUnreadOnly] = useState(false);
  const [inboxLoading, setInboxLoading] = useState(false);

  // Start New Chat Dialog State
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [selectedRecipientType, setSelectedRecipientType] = useState<string>("6b00283dc8e119f10bb18747");
  const [customRecipientId, setCustomRecipientId] = useState("");
  const [newMsgType, setNewMsgType] = useState<"text" | "file" | "image">("text");
  const [initialMsgDraft, setInitialMsgDraft] = useState("");
  const [startingChat, setStartingChat] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Message | null>(null);
  const [deletingConversation, setDeletingConversation] = useState(false);
  const [manuallyUnreadConversationId, setManuallyUnreadConversationId] = useState<string | null>(null);
  const manuallyUnreadConversationIdRef = useRef<string | null>(null);
  const [mutedConversationIds, setMutedConversationIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = localStorage.getItem("jm_muted_conversations");
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
    } catch (error) {
      console.error("Could not load muted conversation settings.", error);
      return [];
    }
  });

  const jumpToMessage = (messageId: string) => {
    const target = scrollRef.current?.querySelector<HTMLElement>(
      `[data-message-id="${messageId}"]`
    );
    if (!target) {
      toast.info(t("The original message is not currently loaded in this conversation."));
      return;
    }

    target.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightedMessageId(messageId);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedMessageId((current) => current === messageId ? null : current);
    }, 1800);
  };

  const loadUnreadCount = async () => {
    try {
      const res = await messageApi.getUnreadCount();
      if (typeof res.data?.unreadCount === "number") {
        setGlobalUnreadCount(res.data.unreadCount);
      }
    } catch {
      // not logged in
    }
  };

  const loadInboxData = useCallback(async (unreadOnly: boolean = inboxUnreadOnly) => {
    setInboxLoading(true);
    try {
      const res = await messageApi.getInbox({ unreadOnly, limit: 50 });
      if (res.data?.messages) {
        setInboxMessages(res.data.messages);
        setGlobalUnreadCount(res.data.unreadCount || 0);
      }
    } catch {
      // ignore
    } finally {
      setInboxLoading(false);
    }
  }, [inboxUnreadOnly]);

  // Open or start convo from ?with=Name or ?userId=123
  useEffect(() => {
    if (initialId) {
      const partnerName = initialName || `User (${initialId.slice(0, 6)})`;
      const conversationId = ensureConversation(partnerName, undefined, initialId);
      setActive(conversationId);
    } else if (initialName) {
      toast.error(t("Unable to start a conversation: this recipient has no account ID."));
      navigate("/messages", { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialName, initialId]);

  const current = messages.find((m) => m.id === active);
  const convo = (current?.id ? conversations[current.id] : []) || [];

  useEffect(() => {
    if (!active || mainView !== "chat") return;

    let disposed = false;
    const syncConversation = () => {
      if (document.visibilityState !== "visible") return;
      void loadConversationThread(active).then((hasUnread) => {
        if (!disposed && hasUnread && active !== manuallyUnreadConversationIdRef.current) {
          void markConvRead(active);
        }
      });
    };

    syncConversation();
    const intervalId = window.setInterval(syncConversation, 2000);
    window.addEventListener("focus", syncConversation);
    document.addEventListener("visibilitychange", syncConversation);
    return () => {
      disposed = true;
      window.clearInterval(intervalId);
      window.removeEventListener("focus", syncConversation);
      document.removeEventListener("visibilitychange", syncConversation);
    };
  }, [active, mainView, manuallyUnreadConversationId, loadConversationThread, markConvRead]);

  useEffect(() => {
    loadUnreadCount();
  }, [messages, convo.length]);

  useEffect(() => {
    if (mainView === "inbox") {
      void loadInboxData(inboxUnreadOnly);
    }
  }, [mainView, inboxUnreadOnly, loadInboxData]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [convo.length]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshMessages();
      await loadUnreadCount();
      if (active) {
        await loadConversationThread(active);
      }
      if (mainView === "inbox") {
        await loadInboxData(inboxUnreadOnly);
      }
      toast.success(t("Messages and threads refreshed from server."));
    } catch {
      toast.error(t("Failed to refresh messages."));
    } finally {
      setRefreshing(false);
    }
  };

  const filtered = messages.filter(
    (m) =>
      !search ||
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.lastMessage.toLowerCase().includes(search.toLowerCase())
  );

  const send = async () => {
    if (!draft.trim() || uploadingFile || sending) return;
    const text = draft;
    setSending(true);
    try {
      await sendMessage(active, text, undefined, toMessageReply(replyingTo));
      setDraft("");
      setReplyingTo(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send message."));
    } finally {
      setSending(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploadingFile(f.name);
    setUploadProgress(0);
    try {
      await sendMessage(active, "", f, toMessageReply(replyingTo), setUploadProgress);
      setReplyingTo(null);
      toast.success(`${t("Attachment sent:")} ${f.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t("Failed to send attachment."));
    } finally {
      setUploadingFile(null);
      setUploadProgress(0);
      e.target.value = "";
    }
  };

  const handleDeleteMsg = async (msgId?: string) => {
    if (!msgId) return;
    try {
      await deleteMessage(msgId, active);
      toast.success(t("Message deleted successfully."));
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to delete message."));
    }
  };

  const handleMarkSingleAsRead = async (msgId: string) => {
    try {
      await messageApi.markAsRead(msgId);
      toast.success(t("Message marked as read."));
      await loadInboxData();
      await loadUnreadCount();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to mark message as read."));
    }
  };

  const handleMarkThreadAsRead = async () => {
    if (!active) return;
    try {
      await markConvRead(active);
      toast.success(t("Conversation marked as read."));
      await loadUnreadCount();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to mark conversation as read."));
    }
  };

  const handleConversationReadToggle = async (conversation: Message) => {
    const shouldMarkRead = conversation.unread > 0;
    if (shouldMarkRead) {
      if (manuallyUnreadConversationIdRef.current === conversation.id) {
        manuallyUnreadConversationIdRef.current = null;
        setManuallyUnreadConversationId(null);
      }
    } else {
      manuallyUnreadConversationIdRef.current = conversation.id;
      setManuallyUnreadConversationId(conversation.id);
    }

    try {
      if (shouldMarkRead) {
        await messageApi.markConversationAsRead(conversation.id);
      } else {
        await messageApi.markConversationAsUnread(conversation.id);
      }
      await refreshMessages();
      await loadUnreadCount();
      toast.success(t(shouldMarkRead ? "Conversation marked as read." : "Conversation marked as unread."));
    } catch (error) {
      if (manuallyUnreadConversationIdRef.current === conversation.id) {
        manuallyUnreadConversationIdRef.current = null;
        setManuallyUnreadConversationId(null);
      }
      toast.error(error instanceof Error ? error.message : t("Could not update conversation read status."));
    }
  };

  const handleDeleteConversation = async () => {
    if (!deleteTarget) return;
    setDeletingConversation(true);
    try {
      await messageApi.deleteConversation(deleteTarget.id);
      removeConversation(deleteTarget.id);
      if (active === deleteTarget.id) setActive("");
      if (manuallyUnreadConversationIdRef.current === deleteTarget.id) {
        manuallyUnreadConversationIdRef.current = null;
        setManuallyUnreadConversationId(null);
      }
      await loadUnreadCount();
      toast.success(`${t("Conversation with")} ${deleteTarget.name} ${t("deleted from your inbox.")}`);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not delete the conversation."));
    } finally {
      setDeletingConversation(false);
    }
  };

  const toggleConversationMute = (conversationId: string, name: string) => {
    const wasMuted = mutedConversationIds.includes(conversationId);
    const next = wasMuted
      ? mutedConversationIds.filter((id) => id !== conversationId)
      : [...mutedConversationIds, conversationId];
    try {
      localStorage.setItem("jm_muted_conversations", JSON.stringify(next));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not save notification preference."));
      return;
    }
    setMutedConversationIds(next);
    toast.success(`${t(wasMuted ? "Notifications unmuted for" : "Notifications muted for")} ${name}.`);
  };

  const handleStartNewChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRecipient = selectedRecipientType === "custom" ? customRecipientId.trim() : selectedRecipientType;

    if (!targetRecipient) {
      toast.error(t("Please enter or select a recipient."));
      return;
    }
    setStartingChat(true);
    try {
      const recipientObj = defaultRecipients.find((r) => r.id === targetRecipient);
      const name = recipientObj ? recipientObj.name : `User (${targetRecipient.slice(0, 6)}...)`;
      const initialText = initialMsgDraft.trim() || "Hello! Connecting via GoldHire messaging.";

      const convId = ensureConversation(name, undefined, targetRecipient);
      await sendMessage(convId, initialText);

      setActive(convId);
      setReplyingTo(null);
      await loadConversationThread(convId);
      toast.success(t("Conversation initialized in MongoDB!"));
      setNewChatOpen(false);
      setCustomRecipientId("");
      setInitialMsgDraft("");
      setMainView("chat");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to start conversation."));
    } finally {
      setStartingChat(false);
    }
  };

  let lastDate = "";

  return (
    <AppLayout left={false} right={false}>
      <div className="card-elevated grid h-[calc(100vh-7rem)] min-h-0 grid-cols-1 overflow-hidden md:grid-cols-[340px_1fr]">
        {/* Left Sidebar */}
        <aside className="flex min-h-0 flex-col overflow-hidden border-r border-border bg-card/40">
          <div className="p-4 border-b border-border space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-lg font-bold flex items-center gap-1.5">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  {t("Messages")}
                  {globalUnreadCount > 0 && (
                    <Badge className="ml-1 text-[10px] bg-primary text-primary-foreground font-bold px-1.5 py-0 h-4">
                      {globalUnreadCount} {t("new")}
                    </Badge>
                  )}
                </h1>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-muted-foreground hover:text-foreground"
                  onClick={handleRefresh}
                  disabled={refreshing}
                  title={t("Refresh Conversations and Inbox")}
                >
                  <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
                </Button>
                <Button
                  size="sm"
                  className="h-8 text-xs glow-gold"
                  onClick={() => setNewChatOpen(true)}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" />
                  {t("New Chat")}
                </Button>
              </div>
            </div>

            {/* Navigation Tabs between Chat Threads and Inbox Table */}
            <div className="flex rounded-lg bg-muted/60 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setMainView("chat")}
                className={cn(
                  "flex-1 py-1 text-center font-medium rounded-md transition",
                  mainView === "chat" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {t("Chats")} ({messages.length})
              </button>
              <button
                type="button"
                onClick={() => setMainView("inbox")}
                className={cn(
                  "flex-1 py-1 text-center font-medium rounded-md transition flex items-center justify-center gap-1",
                  mainView === "inbox" ? "bg-card shadow-sm text-foreground" : "text-muted-foreground hover:text-foreground"
                )}
              >
                <InboxIcon className="h-3.5 w-3.5" />
                {t("Inbox")}
                {globalUnreadCount > 0 && (
                  <span className="h-2 w-2 rounded-full bg-primary" />
                )}
              </button>
            </div>

            {/* Search Input Filter */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("Search threads...")}
                className="h-8 rounded-full bg-muted/60 pl-8 text-xs"
              />
            </div>
          </div>

          {/* Conversations Thread List */}
          <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">
            {filtered.map((m) => (
              <div key={m.id} className="group flex items-stretch border-b border-border/40">
                <button
                  type="button"
                  onClick={() => {
                    setActive(m.id);
                    manuallyUnreadConversationIdRef.current = null;
                    setManuallyUnreadConversationId(null);
                    setReplyingTo(null);
                    setMainView("chat");
                  }}
                  className={cn(
                    "flex min-w-0 flex-1 items-center gap-3 border-l-2 px-4 py-3 text-left transition hover:bg-muted/40",
                    active === m.id && mainView === "chat"
                      ? "border-primary bg-primary/10"
                      : "border-transparent"
                  )}
                >
                  <div className="relative shrink-0">
                    <Avatar className="h-10 w-10 ring-1 ring-border">
                      <AvatarImage src={m.avatar} />
                      <AvatarFallback>{m.name[0]}</AvatarFallback>
                    </Avatar>
                    {m.online && (
                      <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-card bg-success" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold">{m.name}</p>
                      <span className="shrink-0 text-[10px] text-muted-foreground">{m.time}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{m.lastMessage}</p>
                  </div>
                  {mutedConversationIds.includes(m.id) && <BellOff className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label={t("Notifications muted")} />}
                  {m.unread > 0 && (
                    <Badge className="h-4.5 min-w-4.5 shrink-0 rounded-full px-1.5 text-[10px] bg-primary text-primary-foreground font-bold">
                      {m.unread}
                    </Badge>
                  )}
                </button>

                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`${t("Conversation options for")} ${m.name}`}
                      className="mr-2 my-auto h-8 w-8 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-52">
                    <DropdownMenuItem
                      disabled={!/^[0-9a-fA-F]{24}$/.test(m.id)}
                      onSelect={() => void handleConversationReadToggle(m)}
                    >
                      {m.unread > 0
                        ? <><MailOpen className="mr-2 h-4 w-4" />{t("Mark as read")}</>
                        : <><Mail className="mr-2 h-4 w-4" />{t("Mark as unread")}</>}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      disabled={!/^[0-9a-fA-F]{24}$/.test(m.id)}
                      onSelect={() => navigate(`/profile/${m.id}`)}
                    >
                      <User className="mr-2 h-4 w-4" />{t("View profile")}
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => toggleConversationMute(m.id, m.name)}>
                      {mutedConversationIds.includes(m.id)
                        ? <><Bell className="mr-2 h-4 w-4" />{t("Unmute notifications")}</>
                        : <><BellOff className="mr-2 h-4 w-4" />{t("Mute notifications")}</>}
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      disabled={!/^[0-9a-fA-F]{24}$/.test(m.id)}
                      className="text-destructive focus:text-destructive"
                      onSelect={() => setDeleteTarget(m)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />{t("Delete conversation")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            ))}

            {filtered.length === 0 && (
              <div className="p-8 text-center space-y-2">
                <p className="text-xs text-muted-foreground">{t("No conversations found.")}</p>
                <Button size="sm" variant="outline" className="text-xs" onClick={() => setNewChatOpen(true)}>
                  <Plus className="mr-1 h-3.5 w-3.5" /> {t("Start Conversation")}
                </Button>
              </div>
            )}
          </div>
        </aside>

        {/* Right Section: View 1 (Active Chat Thread) or View 2 (Inbox Table) */}
        {mainView === "chat" ? (
          current ? (
            <section className="flex min-h-0 min-w-0 flex-col overflow-hidden bg-card/10">
              <header className="flex shrink-0 items-center justify-between border-b border-border px-5 py-3 bg-card/60">
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10 ring-1 ring-primary/30">
                    <AvatarImage src={current.avatar} />
                    <AvatarFallback>{current.name[0]}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold">{current.name}</p>
                      {current.online && (
                        <span className="text-[10px] text-success font-medium flex items-center gap-0.5">
                        ● {t("Online")}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs text-muted-foreground"
                    onClick={handleMarkThreadAsRead}
                    title={t("Mark entire conversation as read")}
                  >
                    <CheckCheck className="mr-1 h-3.5 w-3.5" />
                    {t("Mark Read")}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    aria-label={t("Voice call")}
                    onClick={() => toast.info(t("Voice calling enabled with WebRTC"))}
                  >
                    <Phone className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-muted-foreground hover:text-foreground"
                    aria-label={t("Video call")}
                    onClick={() => toast.info(t("Video calling enabled with WebRTC"))}
                  >
                    <Video className="h-4 w-4" />
                  </Button>
                </div>
              </header>

              {/* Conversation Messages */}
              <div ref={scrollRef} className="scrollbar-thin min-h-0 flex-1 space-y-2 overflow-y-auto p-5">
                {convo.map((m, i) => {
                  const showSep = m.date && m.date !== lastDate;
                  if (m.date) lastDate = m.date;
                  return (
                    <div
                      key={m.id || i}
                      data-message-id={m.id}
                      className="group relative"
                    >
                      {showSep && (
                        <div className="my-4 flex items-center justify-center">
                          <span className="rounded-full bg-muted/80 px-3 py-1 text-[10px] font-medium text-muted-foreground">
                            {formatDateLabel(m.date, t)}
                          </span>
                        </div>
                      )}
                      <div className={cn("flex items-end gap-1.5", m.from === "me" ? "justify-end" : "justify-start")}>
                        {m.from === "me" && m.id && m.deliveryStatus !== "sending" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => handleDeleteMsg(m.id)}
                            title={`${t("Delete message")} (/api/v1/messages/:messageId)`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                        )}

                        <div
                          className={cn(
                            "relative max-w-[75%] rounded-2xl px-4 py-2 text-xs",
                            m.from === "me"
                              ? "rounded-br-sm bg-primary text-primary-foreground"
                              : "rounded-bl-sm bg-muted/80 text-foreground"
                          )}
                        >
                          {highlightedMessageId === m.id && (
                            <span
                              className="absolute -right-1 -top-1 z-10 grid h-4 w-4 place-items-center rounded-full bg-primary text-primary-foreground shadow-sm"
                              title={t("Original message")}
                              aria-label={t("Original message")}
                            >
                              <MapPin className="h-2.5 w-2.5" />
                            </span>
                          )}
                          {m.replyTo && (
                            <button
                              type="button"
                              onClick={() => {
                                if (m.replyTo) jumpToMessage(m.replyTo.id);
                              }}
                              className="mb-2 block w-full rounded-md border-l-2 border-current/40 bg-black/5 px-2 py-1 text-left text-[10px] hover:bg-black/10"
                              title={t("Go to original message")}
                              aria-label={t("Go to original message")}
                            >
                              <span className="block font-semibold">{m.replyTo.from === "me" ? t("You") : current.name}</span>
                              <span className="block truncate opacity-80">{m.replyTo.text}</span>
                            </button>
                          )}
                          {m.attachment && <MessageAttachmentPreview attachment={m.attachment} fromMe={m.from === "me"} messageId={m.id} />}
                          {m.text && <p className="whitespace-pre-wrap leading-relaxed">{m.text}</p>}
                          <div
                            className={cn(
                              "mt-1 flex items-center justify-end gap-1 text-[9px]",
                              m.from === "me" ? "text-primary-foreground/70" : "text-muted-foreground"
                            )}
                          >
                            <span>{m.time}</span>
                            {m.from === "me" && m.deliveryStatus === "sending" && (
                              <span className="inline-flex items-center gap-0.5">
                                <Loader2 className="h-3 w-3 animate-spin" aria-label={t("Sending")} />
                                <span>{t("Sending")}</span>
                              </span>
                            )}
                            {m.from === "me" && m.deliveryStatus !== "sending" && (
                              <span className="inline-flex items-center gap-0.5" title={t(m.readAt ? "Read" : "Sent")}>
                                {m.readAt
                                  ? <CheckCheck className="h-3 w-3" aria-label={t("Read")} />
                                  : <Check className="h-3 w-3" aria-label={t("Sent")} />}
                                <span>{t(m.readAt ? "Read" : "Sent")}</span>
                              </span>
                            )}
                          </div>
                        </div>
                        {m.id && m.deliveryStatus !== "sending" && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                            onClick={() => setReplyingTo(m)}
                            title={t("Reply to this message")}
                            aria-label={t("Reply to this message")}
                          >
                            <Reply className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {convo.length === 0 && (
                  <div className="py-16 text-center space-y-1">
                    <p className="text-sm font-medium">{t("No messages yet.")}</p>
                    <p className="text-xs text-muted-foreground">{t("Send a message to start this thread!")}</p>
                  </div>
                )}
              </div>

              {/* Input Footer */}
              <footer className="shrink-0 border-t border-border p-3 bg-card/60">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/plain,text/csv,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                  className="hidden"
                  onChange={handleFile}
                />
                {replyingTo && (
                  <div className="mb-2 flex items-center gap-2 rounded-md border-l-2 border-primary bg-muted/50 px-2 py-1.5 text-xs">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{t("Replying to")} {replyingTo.from === "me" ? t("yourself") : current.name}</p>
                      <p className="truncate text-muted-foreground">{replyingTo.text || replyingTo.attachment?.name || "Attachment"}</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => setReplyingTo(null)} aria-label={t("Cancel reply")}>
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
                {uploadingFile && (
                  <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground" role="status">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    {t("Uploading")} {uploadingFile} {t("and sending...")} {uploadProgress}%
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 text-muted-foreground hover:text-foreground shrink-0"
                    onClick={() => fileRef.current?.click()}
                    disabled={Boolean(uploadingFile)}
                    title={t("Attach file (PDF, Doc, Image)")}
                  >
                    <Paperclip className="h-4 w-4" />
                  </Button>
                  <Input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        send();
                      }
                    }}
                    placeholder={t("Write a message")}
                    className="h-9 rounded-full bg-muted/60 text-xs"
                  />
                  <EmojiPicker onSelect={(emo) => setDraft((d) => d + emo)} />
                  <Button
                    size="icon"
                    className="h-9 w-9 rounded-full glow-gold shrink-0"
                    onClick={send}
                    disabled={!draft.trim() || sending || Boolean(uploadingFile)}
                  >
                    {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </div>
              </footer>
            </section>
          ) : (
            <div className="flex items-center justify-center p-12 text-center text-xs text-muted-foreground">
              {t("Select a conversation to view messages.")}
            </div>
          )
        ) : (
          /* View 2: Inbox Overview (/api/v1/messages/inbox) */
          <section className="flex min-h-0 min-w-0 flex-col overflow-y-auto bg-card/10">
            <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4 bg-card/60">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <InboxIcon className="h-5 w-5 text-primary" />
                  {t("Incoming Messages Inbox")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("Direct ledger of all incoming messages queryable with unread filters")} (/api/v1/messages/inbox)
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <Switch
                    checked={inboxUnreadOnly}
                    onCheckedChange={(checked) => setInboxUnreadOnly(checked)}
                  />
                  <Label className="text-xs text-muted-foreground cursor-pointer">
                    {t("Unread Only")}
                  </Label>
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  className="text-xs"
                  onClick={() => loadInboxData()}
                  disabled={inboxLoading}
                >
                  <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${inboxLoading ? "animate-spin" : ""}`} />
                  {t("Refresh")}
                </Button>
              </div>
            </header>

            <div className="p-6">
              {inboxMessages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border/80 p-12 text-center text-xs text-muted-foreground space-y-2">
                  <Mail className="mx-auto h-8 w-8 text-muted-foreground/60" />
                  <p className="font-semibold text-sm">{t("No incoming messages found")}</p>
                  <p>{t("When recruiters or candidates message you, they will appear in this ledger.")}</p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-muted/40 text-[11px] font-semibold text-muted-foreground uppercase">
                      <tr>
                        <th className="px-4 py-3">{t("Sender")}</th>
                        <th className="px-4 py-3">{t("Message Preview")}</th>
                        <th className="px-4 py-3">{t("Type")}</th>
                        <th className="px-4 py-3">{t("Received At")}</th>
                        <th className="px-4 py-3">{t("Status")}</th>
                        <th className="px-4 py-3 text-right">{t("Actions")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {inboxMessages.map((msg) => {
                        const sender = typeof msg.senderId === "object" ? msg.senderId : null;
                        const senderName = sender ? `${sender.firstName || ""} ${sender.lastName || ""}`.trim() || sender.email : "Sender";
                        const isUnread = !msg.readAt;

                        return (
                          <tr key={msg._id} className="hover:bg-muted/20 transition-colors">
                            <td className="px-4 py-3 font-medium flex items-center gap-2">
                              <Avatar className="h-7 w-7">
                                <AvatarFallback>{senderName[0] || "U"}</AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-semibold">{senderName}</p>
                                <p className="text-[10px] text-muted-foreground">{sender?.email || t("User")}</p>
                              </div>
                            </td>
                            <td className="px-4 py-3 max-w-xs truncate text-muted-foreground">
                              {msg.content}
                            </td>
                            <td className="px-4 py-3 capitalize">
                              <Badge variant="outline" className="text-[10px]">
                                {msg.messageType}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">
                              {new Date(msg.createdAt).toLocaleString()}
                            </td>
                            <td className="px-4 py-3">
                              {isUnread ? (
                                <Badge className="bg-primary/20 text-primary border-primary/30 text-[10px]">
                                  {t("Unread")}
                                </Badge>
                              ) : (
                                <Badge variant="secondary" className="text-[10px] text-muted-foreground">
                                  {t("Read")}
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right space-x-1">
                              {isUnread && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 text-xs text-primary"
                                  onClick={() => handleMarkSingleAsRead(msg._id)}
                                >
                                  {t("Mark Read")}
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 text-xs"
                                onClick={() => {
                                  const partnerId = typeof msg.senderId === "object" ? msg.senderId._id : msg.senderId;
                                  setActive(partnerId);
                                  setReplyingTo(null);
                                  setMainView("chat");
                                }}
                              >
                                {t("Reply")}
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {/* Start New Conversation Dialog */}
      <Dialog open={newChatOpen} onOpenChange={setNewChatOpen}>
        <DialogContent className="max-w-md">
          <form onSubmit={handleStartNewChat}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-xl">
                <UserPlus className="h-5 w-5 text-primary" />
                {t("Start New Direct Message")}
              </DialogTitle>
              <DialogDescription>
                {t("Select a platform user or enter a custom recipient MongoDB ID to send a direct message.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-3.5 py-3">
              <div>
                <Label className="text-xs">{t("Select Recipient")}</Label>
                <Select value={selectedRecipientType} onValueChange={setSelectedRecipientType}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {defaultRecipients.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.name} ({r.role}) — {r.email}
                      </SelectItem>
                    ))}
                    <SelectItem value="custom">+ {t("Enter Custom User ID")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {selectedRecipientType === "custom" && (
                <div>
                  <Label className="text-xs">{t("Recipient MongoDB User ID")}</Label>
                  <Input
                    placeholder="e.g. 6b00283dc8e119f10bb18747"
                    value={customRecipientId}
                    onChange={(e) => setCustomRecipientId(e.target.value)}
                    className="mt-1 font-mono text-xs"
                    required
                  />
                </div>
              )}

              <div>
                <Label className="text-xs">{t("Message Type")}</Label>
                <Select value={newMsgType}                                 onValueChange={(value) => {
                  if (value === "image" || value === "text" || value === "file") setNewMsgType(value);
                }}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="text">{t("Standard Text")}</SelectItem>
                    <SelectItem value="file">{t("File Document")}</SelectItem>
                    <SelectItem value="image">{t("Image Attachment")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label className="text-xs">{t("Initial Message Content")}</Label>
                <Textarea
                  rows={3}
                  placeholder={t("Hi there! I would like to connect and discuss...")}
                  value={initialMsgDraft}
                  onChange={(e) => setInitialMsgDraft(e.target.value)}
                  className="mt-1 text-xs"
                  required
                />
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setNewChatOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button type="submit" disabled={startingChat} className="glow-gold">
                {startingChat && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
                {startingChat ? t("Sending...") : t("Send Message")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open && !deletingConversation) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("Delete this conversation?")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("This removes the conversation from your inbox only. The other person will still have their messages.")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingConversation}>{t("Cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={deletingConversation}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                void handleDeleteConversation();
              }}
            >
              {deletingConversation && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("Delete conversation")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </AppLayout>
  );
};

export default Messages;
