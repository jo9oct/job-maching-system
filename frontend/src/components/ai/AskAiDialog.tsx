import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, Send, Loader2, KeyRound } from "lucide-react";
import { hasOpenAi } from "@/lib/integrations";
import { IntegrationsDialog } from "@/components/integrations/IntegrationsDialog";
import { cn } from "@/lib/utils";
import { AiResponse } from "@/components/ai/AiResponse";
import { useT } from "@/lib/language";

type Msg = { role: "user" | "assistant"; content: string };

type Props = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  title: string;
  subtitle?: string;
  suggestions?: string[];
  /** Returns the AI answer for a question. */
  ask: (question: string) => Promise<string>;
};

export const AskAiDialog = ({ open, onOpenChange, title, subtitle, suggestions = [], ask }: Props) => {
  const t = useT();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const send = async (q: string) => {
    const question = q.trim();
    if (!question || loading) return;
    setInput("");
    setMsgs((m) => [...m, { role: "user", content: question }]);
    setLoading(true);
    try {
      const answer = await ask(question);
      setMsgs((m) => [...m, { role: "assistant", content: answer }]);
    } catch (e) {
      setMsgs((m) => [...m, { role: "assistant", content: `⚠️ ${(e as Error).message}` }]);
    } finally {
      setLoading(false);
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight }));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[80vh] max-w-lg flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" />{title}</DialogTitle>
          {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
        </DialogHeader>

        {!hasOpenAi() && (
          <div className="flex items-center justify-between rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
            <span className="text-muted-foreground">{t("Connect your OpenAI key to enable AI answers.")}</span>
            <IntegrationsDialog trigger={<Button size="sm" variant="outline"><KeyRound className="mr-1.5 h-3.5 w-3.5" />{t("Connect")}</Button>} />
          </div>
        )}

        <div ref={scrollRef} className="min-h-[180px] flex-1 space-y-3 overflow-y-auto rounded-lg bg-muted/30 p-3">
          {msgs.length === 0 && (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">{t("Try asking:")}</p>
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className="block w-full rounded-lg border border-border bg-card p-2 text-left text-sm hover:border-primary/50">
                  {s}
                </button>
              ))}
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-2xl px-3 py-2 text-sm", m.role === "user" ? "bg-primary text-primary-foreground" : "bg-card border border-border")}>
                {m.role === "assistant" ? <AiResponse content={m.content} className="text-sm" /> : m.content}
              </div>
            </div>
          ))}
          {loading && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{t("Thinking…")}</div>}
        </div>

        <form onSubmit={(e) => { e.preventDefault(); send(input); }} className="flex gap-2">
          <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder={t("Ask anything…")} disabled={loading} />
          <Button type="submit" size="icon" disabled={loading || !input.trim()}><Send className="h-4 w-4" /></Button>
        </form>
      </DialogContent>
    </Dialog>
  );
};
