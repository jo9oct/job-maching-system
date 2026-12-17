import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Check, CheckCheck, ChevronDown, Loader2, MapPin, Maximize2, MessageCircle, Paperclip, Reply, Search, Send, X } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmojiPicker } from "@/components/messages/EmojiPicker";
import { MessageAttachmentPreview } from "@/components/messages/MessageAttachmentPreview";
import { useApp, type ConvMessage, type MessageReply } from "@/store/AppStore";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useT } from "@/lib/language";

/**
 * Floating LinkedIn-style messaging widget.
 *  - Collapsed: a round chat button in the bottom-right corner.
 *  - Open (list): "Messaging" header, search, Focused/Other tabs, conversation list.
 *  - Open (thread): a single conversation with composer.
 */
export const MessagingWidget = () => {
  const t = useT();
  const { messages, conversations, sendMessage, markConvRead, loadConversationThread } = useApp();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [tab, setTab] = useState<"focused" | "other">("focused");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [uploadingFile, setUploadingFile] = useState<string | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [replyingTo, setReplyingTo] = useState<ConvMessage | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);

  const totalUnread = useMemo(() => messages.reduce((n, m) => n + (m.unread || 0), 0), [messages]);
  const active = messages.find((m) => m.id === activeId) || null;
  const convo = activeId ? conversations[activeId] || [] : [];

  useEffect(() => {
    if (!open || !activeId) return;

    let disposed = false;
    const syncConversation = () => {
      if (document.visibilityState !== "visible") return;
      void loadConversationThread(activeId).then((hasUnread) => {
        if (!disposed && hasUnread) void markConvRead(activeId);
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
  }, [activeId, loadConversationThread, markConvRead, open]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [convo.length, activeId]);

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

  const filtered = messages.filter((m) => !search || m.name.toLowerCase().includes(search.toLowerCase()));
  const replyPayload: MessageReply | undefined = replyingTo?.id
    ? {
        id: replyingTo.id,
        from: replyingTo.from,
        text: replyingTo.text || replyingTo.attachment?.name || "Attachment",
      }
    : undefined;

  const send = async () => {
    if (!draft.trim() || !activeId || uploadingFile || sending) return;
    const text = draft;
    setSending(true);
    try {
      await sendMessage(activeId, text, undefined, replyPayload);
      setDraft("");
      setReplyingTo(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Failed to send message."));
    } finally {
      setSending(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f || !activeId) return;
    setUploadingFile(f.name);
    setUploadProgress(0);
    try {
      await sendMessage(activeId, "", f, replyPayload, setUploadProgress);
      setReplyingTo(null);
      toast.success(`${t("Attachment sent:")} ${f.name}`);
      e.target.value = "";
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Failed to send attachment."));
    } finally {
      setUploadingFile(null);
      setUploadProgress(0);
      e.target.value = "";
    }
  };

  // Collapsed floating button
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        aria-label={t("Open messaging")}
        className="fixed bottom-5 right-5 z-50 grid h-14 w-14 place-items-center rounded-full gold-gradient shadow-[var(--shadow-gold)] transition hover:scale-105 active:scale-95"
      >
        <MessageCircle className="h-6 w-6 text-primary-foreground" />
        {totalUnread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
            {totalUnread}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-50 flex h-[520px] w-[356px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-t-xl border border-border bg-card shadow-2xl">
      {active ? (
        /* ---------- Conversation view ---------- */
        <>
          <header className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2.5">
            <button onClick={() => { setActiveId(null); setReplyingTo(null); }} className="rounded-full p-1 hover:bg-muted" aria-label={t("Back")}>
              <ChevronDown className="h-4 w-4 rotate-90" />
            </button>
            <div className="relative">
              <Avatar className="h-8 w-8"><AvatarImage src={active.avatar} /><AvatarFallback>{active.name[0]}</AvatarFallback></Avatar>
              {active.online && <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-card bg-success" />}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{active.name}</p>
              <p className="text-[11px] text-muted-foreground">{t(active.online ? "Active now" : "Offline")}</p>
            </div>
            <button onClick={() => { setOpen(false); navigate(`/messages`); }} className="rounded-full p-1.5 hover:bg-muted" aria-label={t("Expand")}><Maximize2 className="h-4 w-4" /></button>
            <button onClick={() => { setActiveId(null); setReplyingTo(null); }} className="rounded-full p-1.5 hover:bg-muted" aria-label={t("Close conversation")}><X className="h-4 w-4" /></button>
          </header>

          <div ref={scrollRef} className="scrollbar-thin min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
            {convo.map((m, i) => (
              <div
                key={i}
                data-message-id={m.id}
                className={cn(
                  "group flex items-end gap-1",
                  m.from === "me" ? "justify-end" : "justify-start",
                )}
              >
                <div className={cn("relative max-w-[80%] rounded-2xl px-3 py-2 text-sm", m.from === "me" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted")}>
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
                      <span className="block font-semibold">{m.replyTo.from === "me" ? t("You") : active.name}</span>
                      <span className="block truncate opacity-80">{m.replyTo.text}</span>
                    </button>
                  )}
                  {m.attachment && <MessageAttachmentPreview attachment={m.attachment} fromMe={m.from === "me"} messageId={m.id} />}
                  {m.text && <p className="whitespace-pre-wrap">{m.text}</p>}
                  <p className={cn("mt-1 flex items-center justify-end gap-1 text-[10px]", m.from === "me" ? "text-primary-foreground/70" : "text-muted-foreground")}>
                    {m.time}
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
                  </p>
                </div>
                {m.id && m.deliveryStatus !== "sending" && (
                  <button
                    type="button"
                    onClick={() => setReplyingTo(m)}
                    className="mb-1 rounded-full p-1 text-muted-foreground opacity-0 transition-opacity hover:bg-muted group-hover:opacity-100 focus:opacity-100"
                    aria-label={t("Reply to this message")}
                    title={t("Reply to this message")}
                  >
                    <Reply className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
            {convo.length === 0 && <p className="pt-6 text-center text-xs text-muted-foreground">{t("Start the conversation.")}</p>}
          </div>

          <footer className="shrink-0 border-t border-border p-2">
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
                  <p className="font-semibold">{t("Replying to")} {replyingTo.from === "me" ? t("yourself") : active.name}</p>
                  <p className="truncate text-muted-foreground">{replyingTo.text || replyingTo.attachment?.name || "Attachment"}</p>
                </div>
                <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => setReplyingTo(null)} aria-label={t("Cancel reply")}>
                  <X className="h-3.5 w-3.5" />
                </Button>
              </div>
            )}
            {uploadingFile && (
              <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground" role="status">
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-r-transparent" />
                {t("Uploading")} {uploadingFile} {t("and sending...")} {uploadProgress}%
              </p>
            )}
            <div className="flex items-end gap-1">
              <Button variant="ghost" size="icon" className="h-9 w-9 shrink-0" onClick={() => fileRef.current?.click()} disabled={Boolean(uploadingFile)}><Paperclip className="h-4 w-4" /></Button>
              <Input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                placeholder={t("Write a message...")}
                className="h-9 rounded-full bg-muted"
              />
              <EmojiPicker onSelect={(emo) => setDraft((d) => d + emo)} />
              <Button size="icon" className="h-9 w-9 shrink-0 rounded-full" onClick={send} disabled={!draft.trim() || Boolean(uploadingFile) || sending}>
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </div>
          </footer>
        </>
      ) : (
        /* ---------- Conversation list view ---------- */
        <>
          <header className="flex items-center gap-2 border-b border-border px-3 py-2.5">
            <MessageCircle className="h-5 w-5 text-primary" />
            <p className="flex-1 text-sm font-semibold">{t("Messaging")}</p>
            <button onClick={() => { setOpen(false); navigate("/messages"); }} className="rounded-full p-1.5 hover:bg-muted" aria-label={t("Open full messages")}><Maximize2 className="h-4 w-4" /></button>
            <button onClick={() => setOpen(false)} className="rounded-full p-1.5 hover:bg-muted" aria-label={t("Close messaging")}><ChevronDown className="h-4 w-4" /></button>
          </header>

          <div className="px-3 pt-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("Search messages")} className="h-9 rounded-md bg-muted pl-9" />
            </div>
          </div>

          <div className="mt-2 flex border-b border-border px-3">
            {(["focused", "other"] as const).map((viewTab) => (
              <button
                key={viewTab}
                onClick={() => setTab(viewTab)}
                className={cn(
                  "relative px-3 py-2 text-sm font-medium capitalize transition-colors",
                  tab === viewTab ? "text-primary" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {viewTab === "focused" ? t("Focused") : t("Other")}
                {tab === viewTab && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />}
              </button>
            ))}
          </div>

          <div className="scrollbar-thin flex-1 overflow-y-auto">
            {filtered.map((m) => (
              <button
                key={m.id}
                onClick={() => { setActiveId(m.id); setReplyingTo(null); }}
                className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-muted"
              >
                <div className="relative">
                  <Avatar className="h-11 w-11"><AvatarImage src={m.avatar} /><AvatarFallback>{m.name[0]}</AvatarFallback></Avatar>
                  {m.online && <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-card bg-success" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={cn("truncate text-sm", m.unread > 0 ? "font-bold" : "font-medium")}>{m.name}</p>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{m.time}</span>
                  </div>
                  <p className={cn("truncate text-xs", m.unread > 0 ? "font-semibold text-foreground" : "text-muted-foreground")}>{m.lastMessage}</p>
                </div>
                {m.unread > 0 && <Badge className="h-5 min-w-5 shrink-0 rounded-full px-1.5 text-[10px]">{m.unread}</Badge>}
              </button>
            ))}
            {filtered.length === 0 && <p className="p-6 text-center text-xs text-muted-foreground">{t("No conversations found.")}</p>}
          </div>
        </>
      )}
    </div>
  );
};
