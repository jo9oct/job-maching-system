import { File as FileIcon, X } from "lucide-react";
import type { PostAttachment } from "@/lib/mockData";
import { useT } from "@/lib/language";

type Props = {
  attachments: PostAttachment[];
  onRemove?: (idx: number) => void;
  compact?: boolean;
};

export const AttachmentPreview = ({ attachments, onRemove, compact }: Props) => {
  const t = useT();
  if (!attachments.length) return null;
  const images = attachments.filter((a) => a.kind === "image");
  const videos = attachments.filter((a) => a.kind === "video");
  const files = attachments.filter((a) => a.kind === "file");

  return (
    <div className="space-y-2">
      {images.length > 0 && (
        <div className={`grid gap-1.5 ${images.length === 1 ? "grid-cols-1" : "grid-cols-2"}`}>
          {images.map((a, i) => {
            const idx = attachments.indexOf(a);
            return (
              <div key={i} className="relative overflow-hidden rounded-xl border border-border bg-muted">
                <img src={a.url} alt={a.name} className="h-full w-full object-cover" loading="lazy" />
                {onRemove && <RemoveBtn onClick={() => onRemove(idx)} />}
              </div>
            );
          })}
        </div>
      )}
      {videos.map((a, i) => {
        const idx = attachments.indexOf(a);
        return (
          <div key={i} className="relative overflow-hidden rounded-xl border border-border bg-black">
            <video src={a.url} controls className={compact ? "max-h-72 w-full" : "max-h-[480px] w-full"} />
            {onRemove && <RemoveBtn onClick={() => onRemove(idx)} />}
          </div>
        );
      })}
      {files.map((a, i) => {
        const idx = attachments.indexOf(a);
        return (
          <div key={i} className="relative flex items-center gap-3 rounded-xl border border-border bg-muted/50 p-3">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-primary/15 text-primary"><FileIcon className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{a.name}</p>
              <p className="text-xs text-muted-foreground">{a.mime || t("Document")}</p>
            </div>
            <a href={a.url} download={a.name} className="text-xs font-semibold text-primary hover:underline">{t("Download")}</a>
            {onRemove && <RemoveBtn onClick={() => onRemove(idx)} inline />}
          </div>
        );
      })}
    </div>
  );
};

const RemoveBtn = ({ onClick, inline }: { onClick: () => void; inline?: boolean }) => {
  const t = useT();
  return (
    <button
      type="button"
      onClick={onClick}
      className={`grid h-7 w-7 place-items-center rounded-full bg-black/60 text-white transition hover:bg-black/80 ${inline ? "" : "absolute right-2 top-2"}`}
      aria-label={t("Remove attachment")}
    >
      <X className="h-3.5 w-3.5" />
    </button>
  );
};
