import { Download, FileText, Paperclip } from "lucide-react";
import { messageApi, type MessageAttachment } from "@/lib/messageApi";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { useT } from "@/lib/language";

type Props = {
  attachment: MessageAttachment;
  fromMe: boolean;
  messageId?: string;
};

const MIME_TYPE_EXTENSIONS: Record<string, string> = {
  "application/msword": ".doc",
  "application/vnd.ms-excel": ".xls",
  "application/vnd.ms-powerpoint": ".ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};

const isHttpUrl = (value?: string | null): value is string => {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
};

const getDownloadName = (name: string, mimeType: string): string => {
  const safeName = name.replace(/[\\/]/g, "_");
  if (/\.[a-z0-9]{1,10}$/i.test(safeName)) return safeName;
  const extension = MIME_TYPE_EXTENSIONS[mimeType.toLowerCase()];
  return extension ? `${safeName}${extension}` : safeName;
};

const getPdfOpenUrl = (url: string): string => {
  try {
    const parsedUrl = new URL(url);
    if (
      parsedUrl.hostname === "res.cloudinary.com" &&
      parsedUrl.pathname.includes("/image/upload/") &&
      !parsedUrl.pathname.includes("/image/upload/fl_inline/")
    ) {
      parsedUrl.pathname = parsedUrl.pathname.replace(
        "/image/upload/",
        "/image/upload/fl_inline/"
      );
    }
    return parsedUrl.toString();
  } catch {
    return url;
  }
};

export const MessageAttachmentPreview = ({ attachment, fromMe, messageId }: Props) => {
  const t = useT();
  const name = attachment.name || "Attached file";
  const mimeType = attachment.mimeType || "";
  const url = isHttpUrl(attachment.url) ? attachment.url : null;
  const downloadName = getDownloadName(name, mimeType);
  const isPdf =
    mimeType.toLowerCase() === "application/pdf" ||
    name.toLowerCase().endsWith(".pdf") ||
    Boolean(url && new URL(url).pathname.toLowerCase().endsWith(".pdf"));
  const frameClass = cn(
    "mb-1.5 overflow-hidden rounded-lg",
    fromMe ? "bg-primary-foreground/15" : "bg-card"
  );
  const isCloudinaryAttachment = Boolean(
    url && new URL(url).hostname === "res.cloudinary.com"
  );
  const pdfOpenUrl = url && isPdf ? getPdfOpenUrl(url) : url;
  const saveAttachment = (file: Blob) => {
    const fileUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = downloadName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60_000);
  };
  const downloadAttachment = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!messageId) return;
    event.preventDefault();

    try {
      const file = await messageApi.downloadMessageAttachment(messageId);
      saveAttachment(file);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `${t("Unable to download")} ${name}.`);
    }
  };
  const downloadLink = (
    <a
      href={url || undefined}
      download={downloadName}
      onClick={downloadAttachment}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-black/10"
      aria-label={`${t("Download")} ${downloadName}`}
      title={`${t("Download")} ${downloadName}`}
    >
      <Download className="h-4 w-4" />
    </a>
  );
  const openAttachment = async (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (!messageId || !isCloudinaryAttachment) {
      if (isPdf && !messageId && isCloudinaryAttachment) {
        event.preventDefault();
        toast.error(t("This PDF message is missing its ID and cannot be opened inline."));
      }
      return;
    }
    event.preventDefault();

    const attachmentWindow = window.open("about:blank", "_blank");
    if (!attachmentWindow) {
      toast.error(t("Allow pop-ups to view this PDF in a new tab."));
      return;
    }

    try {
      const preview = await messageApi.getMessageAttachmentPreview(messageId);
      if (preview.kind === "other") {
        attachmentWindow.close();
        const file = await messageApi.downloadMessageAttachment(messageId);
        saveAttachment(file);
        return;
      }

      const fileUrl = URL.createObjectURL(preview.blob);
      attachmentWindow.location.href = fileUrl;
      attachmentWindow.opener = null;
      const cleanupInterval = window.setInterval(() => {
        if (attachmentWindow.closed) {
          URL.revokeObjectURL(fileUrl);
          window.clearInterval(cleanupInterval);
        }
      }, 1000);
    } catch (error) {
      attachmentWindow.close();
      toast.error(error instanceof Error ? error.message : t("Unable to open this PDF."));
    }
  };

  if (!url) {
    return (
      <div className={cn(frameClass, "flex items-center gap-2 p-2 text-xs")}>
        <Paperclip className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{name}</span>
        <span className="text-[10px] opacity-70">{t("Unavailable")}</span>
      </div>
    );
  }

  if (isPdf) {
    return (
      <div className={cn(frameClass, "flex items-center gap-2 p-2 text-xs")}>
        <a
          href={pdfOpenUrl || undefined}
          target="_blank"
          rel="noopener noreferrer"
          onClick={openAttachment}
          className="flex min-w-0 flex-1 items-center gap-2 underline-offset-2 hover:underline"
          aria-label={`${t("Open")} ${name}`}
        >
          <FileText className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <span className="shrink-0 text-[10px] opacity-70">{t("View PDF")}</span>
        </a>
        {downloadLink}
      </div>
    );
  }

  if (mimeType.startsWith("image/")) {
    return (
      <div className={frameClass}>
        <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`${t("Open")} ${name}`}>
          <img src={url} alt={name} className="max-h-64 max-w-full rounded-lg object-contain" />
        </a>
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <span className="block truncate text-[10px]">{name}</span>
          {downloadLink}
        </div>
      </div>
    );
  }

  if (mimeType.startsWith("video/")) {
    return (
      <div className={frameClass}>
        <video src={url} controls preload="metadata" className="max-h-64 max-w-full rounded-lg" aria-label={name} />
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <span className="block truncate text-[10px]">{name}</span>
          {downloadLink}
        </div>
      </div>
    );
  }

  return (
    <div className={cn(frameClass, "flex items-center gap-2 p-2 text-xs")}>
      <a
        href={url}
        download={downloadName}
        onClick={openAttachment}
        className="flex min-w-0 flex-1 items-center gap-2 underline-offset-2 hover:underline"
        aria-label={`${t("Download")} ${downloadName} ${t("to open with an app")}`}
      >
        <FileText className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{name}</span>
        <span className="shrink-0 text-[10px] opacity-70">{t("Download to open")}</span>
      </a>
      {downloadLink}
    </div>
  );
};
