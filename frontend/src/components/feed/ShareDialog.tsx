import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Copy, Linkedin, Send, Twitter, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";

export const ShareDialog = ({
  open,
  onOpenChange,
  postId,
  url: urlProp,
  title = "Share",
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  postId?: string;
  url?: string;
  title?: string;
}) => {
  const { sharePost } = useApp();
  const t = useT();
  const dialogTitle = title === "Share" ? t("Share") : title;
  const url = urlProp ?? `${window.location.origin}/feed?post=${postId ?? ""}`;

  const trackShare = () => {
    if (postId) {
      sharePost?.(postId);
    }
  };

  const copy = () => {
    navigator.clipboard?.writeText(url).catch(() => undefined);
    trackShare();
    toast.success(t("Link copied"));
  };

  const share = (where: string, href: string) => {
    window.open(href, "_blank", "noopener");
    trackShare();
    toast.success(`${t("Opening")} ${where}…`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{dialogTitle}</DialogTitle>
        </DialogHeader>
        <div className="grid grid-cols-4 gap-2">
          <SBtn
            icon={<Send className="h-5 w-5" />}
            label="Telegram"
            onClick={() => share("Telegram", `https://t.me/share/url?url=${encodeURIComponent(url)}`)}
          />
          <SBtn
            icon={<Linkedin className="h-5 w-5" />}
            label="LinkedIn"
            onClick={() =>
              share("LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`)
            }
          />
          <SBtn
            icon={<Twitter className="h-5 w-5" />}
            label="X / Twitter"
            onClick={() => share("X", `https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}`)}
          />
          <SBtn
            icon={<MessageCircle className="h-5 w-5" />}
            label="WhatsApp"
            onClick={() => share("WhatsApp", `https://wa.me/?text=${encodeURIComponent(url)}`)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Input value={url} readOnly />
          <Button onClick={copy}>
            <Copy className="mr-1.5 h-4 w-4" />
            {t("Copy")}
          </Button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t("Close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const SBtn = ({
  icon,
  label,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className="flex flex-col items-center gap-1.5 rounded-xl border border-border bg-card p-3 text-xs font-medium transition hover:border-primary hover:text-primary"
  >
    {icon}
    {label}
  </button>
);
