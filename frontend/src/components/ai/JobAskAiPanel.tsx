import { useEffect, useRef, useState } from "react";
import { Sparkles, Send, Loader2, X, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/store/AppStore";
import { localAnswerAboutJob } from "@/lib/ai";
import { recommendationApi } from "@/lib/recommendationApi";
import type { Job } from "@/lib/mockData";
import { cn } from "@/lib/utils";
import { AiResponse } from "@/components/ai/AiResponse";
import { useT } from "@/lib/language";

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

interface JobAskAiPanelProps {
  job: Job;
  onClose: () => void;
  focusSignal?: number;
}

const SUGGESTIONS = [
  "What skills are required?",
  "What are the requirements & responsibilities?",
  "What is the salary, benefits & work mode?",
  "How well does my profile match this job?",
];
const MAX_VISIBLE_MESSAGES = 20;
const MAX_ANSWER_LENGTH = 12000;

export const JobAskAiPanel = ({ job, onClose, focusSignal }: JobAskAiPanelProps) => {
  const { candidate } = useApp();
  const t = useT();
  const [msgs, setMsgs] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sendingRef = useRef(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(timer);
  }, [focusSignal]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [msgs, loading]);

  const send = async (rawQuestion: string) => {
    const question = rawQuestion.trim();
    if (!question || loading || sendingRef.current) return;
    sendingRef.current = true;

    const history = msgs.slice(-8);
    setInput("");
    setMsgs((prev): ChatMessage[] => [...prev, { role: "user", content: question }].slice(-MAX_VISIBLE_MESSAGES));
    setLoading(true);

    try {
      if (/^[a-f\d]{24}$/i.test(job.id)) {
        try {
          const res = await recommendationApi.askAboutJob(job.id, {
            question,
            history,
          });
          const answer = res?.answer?.trim();
          if (answer) {
            setMsgs((prev): ChatMessage[] => [
              ...prev,
              { role: "assistant", content: answer.slice(0, MAX_ANSWER_LENGTH) },
            ].slice(-MAX_VISIBLE_MESSAGES));
            return;
          }
          throw new Error("The AI service returned an empty answer.");
        } catch (error) {
          const reason = error instanceof Error ? error.message : "The AI service is unavailable.";
          const fallback = localAnswerAboutJob(job, candidate, question);
          setMsgs((prev): ChatMessage[] => [
            ...prev,
            {
              role: "assistant",
              content: `${t("The AI service couldn't respond")} (${reason}). ${t("Here's a quick answer based on the job listing:")}\n\n${fallback}`,
            },
          ].slice(-MAX_VISIBLE_MESSAGES));
          return;
        }
      }

      const answer = `${t("This listing isn't connected to the AI service yet. Here's a quick answer based on the job listing:")}\n\n${localAnswerAboutJob(job, candidate, question)}`;
      setMsgs((prev): ChatMessage[] => [
        ...prev,
        { role: "assistant", content: answer.slice(0, MAX_ANSWER_LENGTH) },
      ].slice(-MAX_VISIBLE_MESSAGES));
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Unexpected error";
      const fallback = localAnswerAboutJob(job, candidate, question);
      setMsgs((prev): ChatMessage[] => [
        ...prev,
        { role: "assistant", content: `${t("I couldn't complete that request")} (${detail}). ${t("Here's what the listing says:")}\n\n${fallback}` },
      ].slice(-MAX_VISIBLE_MESSAGES));
    } finally {
      sendingRef.current = false;
      setLoading(false);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  };

  return (
    <div className="card-elevated overflow-hidden border border-primary/30 animate-fade-in">
      <div className="flex items-start justify-between gap-2 border-b border-border/60 bg-[var(--gradient-hero)] p-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-primary" />
            <h2 className="truncate text-sm font-bold">{t("Ask AI about")} {job.title}</h2>
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {t("Chat based on")} {job.company}&apos;s {t("job listing & your profile")}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {msgs.length > 0 && (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
              onClick={() => {
                setMsgs([]);
                inputRef.current?.focus();
              }}
              title={t("Clear chat")}
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="h-7 w-7 text-muted-foreground hover:text-foreground"
            onClick={onClose}
            title={t("Close Ask AI")}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="max-h-[340px] min-h-[210px] space-y-2.5 overflow-y-auto bg-muted/25 p-3.5"
      >
        {msgs.length === 0 ? (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-muted-foreground">{t("Suggested questions")}</p>
              <Badge variant="outline" className="text-[10px]">
                {t("Live Q&A")}
              </Badge>
            </div>
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => send(t(s))}
                className="block w-full rounded-lg border border-border/80 bg-card px-3 py-2 text-left text-xs transition hover:border-primary/50 hover:bg-primary/5"
              >
                {t(s)}
              </button>
            ))}
          </div>
        ) : (
          msgs.map((m, i) => (
            <div
              key={i}
              className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}
            >
              <div
                className={cn(
                  "max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed",
                  m.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-foreground"
                )}
              >
                {m.role === "assistant" ? <AiResponse content={m.content} /> : m.content}
              </div>
            </div>
          ))
        )}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            {t("Thinking…")}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex items-center gap-2 border-t border-border/60 bg-card p-3"
      >
        <Input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={t("Ask about skills, salary, benefits, fit...")}
          disabled={loading}
          maxLength={2000}
          className="h-9 text-xs"
        />
        <Button
          type="submit"
          size="icon"
          disabled={loading || !input.trim()}
          className="h-9 w-9 shrink-0 glow-gold"
          title={t("Send question")}
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
};
