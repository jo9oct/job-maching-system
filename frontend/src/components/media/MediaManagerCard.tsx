import { useState, useRef, useMemo, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FileText,
  Upload,
  Trash2,
  ExternalLink,
  RefreshCw,
  Search,
  Image as ImageIcon,
  Video,
  File as FileIcon,
  Copy,
  Check,
  CloudUpload,
  HardDrive,
  Filter,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
  Pencil,
} from "lucide-react";
import { useApp } from "@/store/AppStore";
import { toast } from "sonner";
import { formatBytes, type MediaQuery } from "@/lib/mediaApi";
import type { MediaFileItem } from "@/lib/mockApi";
import { MediaEditorDialog } from "./MediaEditorDialog";
import { useT } from "@/lib/language";
import { getErrorMessage } from "@/lib/errorMessage";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "application/pdf",
];

export const MediaManagerCard = () => {
  const t = useT();
  const { mediaFiles, mediaLoading, mediaMeta, refreshMedia, uploadMediaFile, deleteMediaFile, systemSettings } = useApp();
  const maxUploadMb = Number(systemSettings.maxUploadSizeMb) || 10;
  const maxFileSizeBytes = maxUploadMb * 1024 * 1024;

  // Dialog & Form state
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingMedia, setEditingMedia] = useState<MediaFileItem | null>(null);
  const [mediaPage, setMediaPage] = useState(1);

  // Filter & Search state
  const [searchQuery, setSearchQuery] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "document" | "image" | "video">("all");

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void refreshMedia({ page: mediaPage, limit: 20 });
  }, [mediaPage, refreshMedia]);

  // Calculate storage metrics
  const stats = useMemo(() => {
    let totalBytes = 0;
    let docCount = 0;
    let imgCount = 0;
    let vidCount = 0;

    mediaFiles.forEach((m) => {
      totalBytes += m.bytes || 0;
      if (m.type === "document") docCount++;
      else if (m.type === "image") imgCount++;
      else if (m.type === "video") vidCount++;
    });

    return {
      totalCount: mediaFiles.length,
      totalBytes,
      totalFormatted: formatBytes(totalBytes),
      docCount,
      imgCount,
      vidCount,
    };
  }, [mediaFiles]);

  // Filtered files
  const filteredFiles = useMemo(() => {
    return mediaFiles.filter((m) => {
      const matchesTab = activeTab === "all" || m.type === activeTab;
      const matchesSearch =
        !searchQuery.trim() ||
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (m.mimeType && m.mimeType.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (m.publicId && m.publicId.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchesTab && matchesSearch;
    });
  }, [mediaFiles, activeTab, searchQuery]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      toast.error(
        `${t("Unsupported format")} (${file.type || t("unknown")}). ${t("Allowed")}: PDF, PNG, JPG, WEBP, GIF, MP4, WEBM.`
      );
      return;
    }

    if (file.size > maxFileSizeBytes) {
      toast.error(`${t("File too large")} (${formatBytes(file.size)}). ${t("Maximum allowed size is")} ${maxUploadMb} MB.`);
      return;
    }

    setSelectedFile(file);
    setCustomTitle(file.name);

    if (file.type.startsWith("image/") || file.type.startsWith("video/")) {
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    } else {
      setPreviewUrl(null);
    }
  };

  const handleConfirmUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error(t("Please select a file to upload."));
      return;
    }

    setIsUploading(true);
    try {
      const uploaded = await uploadMediaFile(selectedFile, customTitle.trim() || selectedFile.name);
      toast.success(`${t("Successfully uploaded")} "${uploaded.name}" ${t("to Cloudinary cloud storage!")}`);
      setSelectedFile(null);
      setPreviewUrl(null);
      setCustomTitle("");
      setUploadDialogOpen(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to upload file.")));
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!window.confirm(`${t("Are you sure you want to permanently delete")} "${name}" ${t("from cloud storage?")}`)) {
      return;
    }
    setDeletingId(id);
    try {
      await deleteMediaFile(id);
      toast.success(`"${name}" ${t("was deleted from storage.")}`);
      if (mediaFiles.length === 1 && mediaPage > 1) {
        setMediaPage((current) => Math.max(1, current - 1));
      } else {
        await refreshMedia({ page: mediaPage, limit: 20 });
      }
    } catch (err: unknown) {
      toast.error(getErrorMessage(err, t("Failed to delete file.")));
    } finally {
      setDeletingId(null);
    }
  };

  const copyUrlToClipboard = (url: string, id: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success(t("Direct Cloudinary link copied to clipboard!"));
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="card-elevated overflow-hidden">
      {/* Header */}
      <div className="border-b border-border px-6 py-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-primary" />
              <h2 className="font-semibold text-lg">{t("Cloud Media & Documents Storage")}</h2>
              <Badge variant="outline" className="text-[11px] bg-primary/10 text-primary border-primary/20">
                /api/v1/media
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("Direct Cloudinary cloud asset repository for resumes, cover letters, certifications, portfolio media, and attachments.")}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={mediaLoading}
              onClick={() => {
                refreshMedia({ page: mediaPage, limit: 20 });
                toast.info(t("Refreshed media files from server."));
              }}
              className="h-8 text-xs"
            >
              <RefreshCw className={`mr-1.5 h-3.5 w-3.5 ${mediaLoading ? "animate-spin" : ""}`} />
              {t("Refresh")}
            </Button>
            <Button
              size="sm"
              onClick={() => setUploadDialogOpen(true)}
              className="glow-gold h-8 text-xs"
            >
              <CloudUpload className="mr-1.5 h-3.5 w-3.5" />
              {t("Upload Media")}
            </Button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-border/50 text-xs">
          <div className="bg-card/60 rounded-md p-2.5 border border-border/40">
            <span className="text-muted-foreground block text-[11px]">{t("Total Assets")}</span>
            <span className="font-semibold text-sm">{stats.totalCount} {t("files")}</span>
          </div>
          <div className="bg-card/60 rounded-md p-2.5 border border-border/40">
            <span className="text-muted-foreground block text-[11px]">{t("Total Size")}</span>
            <span className="font-semibold text-sm">{stats.totalFormatted}</span>
          </div>
          <div className="bg-card/60 rounded-md p-2.5 border border-border/40">
            <span className="text-muted-foreground block text-[11px]">{t("Documents (PDF)")}</span>
            <span className="font-semibold text-sm">{stats.docCount}</span>
          </div>
          <div className="bg-card/60 rounded-md p-2.5 border border-border/40">
            <span className="text-muted-foreground block text-[11px]">{t("Images & Videos")}</span>
            <span className="font-semibold text-sm">{stats.imgCount + stats.vidCount}</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="px-6 py-3 bg-muted/20 border-b border-border/60 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          <Button
            size="sm"
            variant={activeTab === "all" ? "default" : "ghost"}
            className="h-7 text-xs px-2.5"
            onClick={() => setActiveTab("all")}
          >
            {t("All")} ({stats.totalCount})
          </Button>
          <Button
            size="sm"
            variant={activeTab === "document" ? "default" : "ghost"}
            className="h-7 text-xs px-2.5 flex items-center gap-1"
            onClick={() => setActiveTab("document")}
          >
            <FileText className="h-3.5 w-3.5" />
            {t("Documents")} ({stats.docCount})
          </Button>
          <Button
            size="sm"
            variant={activeTab === "image" ? "default" : "ghost"}
            className="h-7 text-xs px-2.5 flex items-center gap-1"
            onClick={() => setActiveTab("image")}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            {t("Images")} ({stats.imgCount})
          </Button>
          <Button
            size="sm"
            variant={activeTab === "video" ? "default" : "ghost"}
            className="h-7 text-xs px-2.5 flex items-center gap-1"
            onClick={() => setActiveTab("video")}
          >
            <Video className="h-3.5 w-3.5" />
            {t("Videos")} ({stats.vidCount})
          </Button>
        </div>

        <div className="relative min-w-[200px] max-w-xs">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder={t("Search files by name or type...")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 pl-8 text-xs bg-background"
          />
        </div>
      </div>

      {/* File Gallery List */}
      <div className="divide-y divide-border/60">
        {filteredFiles.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center text-muted-foreground mb-3">
              <FileIcon className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium">{t("No media files found")}</p>
            <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
              {searchQuery
                ? `${t("No files matching")} "${searchQuery}". ${t("Try adjusting your search query.")}`
                : t("Your cloud media library is currently empty. Upload your first resume or file to get started.")}
            </p>
            <Button
              size="sm"
              onClick={() => setUploadDialogOpen(true)}
              className="mt-4 glow-gold h-8 text-xs"
            >
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              {t("Upload Now")}
            </Button>
          </div>
        ) : (
          filteredFiles.map((m) => (
            <div
              key={m.id}
              className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs hover:bg-muted/10 transition-colors"
            >
              {/* File Info */}
              <div className="flex items-start gap-3 min-w-0">
                {/* Visual Thumbnail or Icon */}
                <div className="w-12 h-12 rounded-lg bg-muted/60 border border-border shrink-0 flex items-center justify-center overflow-hidden relative group">
                  {m.type === "image" ? (
                    <img
                      src={m.url}
                      alt={m.name}
                      className="w-full h-full object-cover"
                      loading="lazy"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = "none";
                      }}
                    />
                  ) : m.type === "video" ? (
                    <Video className="h-6 w-6 text-indigo-400" />
                  ) : (
                    <FileText className="h-6 w-6 text-primary" />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold text-sm truncate max-w-md">{m.name}</p>
                    <Badge variant="secondary" className="text-[10px] uppercase font-mono px-1.5 py-0">
                      {m.type}
                    </Badge>
                    {m.mimeType && (
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {m.mimeType}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground flex-wrap">
                    <span>{m.size}</span>
                    <span>•</span>
                    <span>{t("Uploaded")} {m.uploadedAt}</span>
                    {m.width && m.height && (
                      <>
                        <span>•</span>
                        <span>
                          {m.width}×{m.height}px
                        </span>
                      </>
                    )}
                    {m.publicId && (
                      <>
                        <span>•</span>
                        <span className="font-mono text-[10px] truncate max-w-[140px]" title={m.publicId}>
                          {t("ID")}: {m.publicId}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => copyUrlToClipboard(m.url, m.id)}
                  title={t("Copy direct Cloudinary URL")}
                >
                  {copiedId === m.id ? (
                    <>
                      <Check className="mr-1 h-3.5 w-3.5 text-success" />
                      {t("Copied")}
                    </>
                  ) : (
                    <>
                      <Copy className="mr-1 h-3.5 w-3.5" />
                      {t("Copy URL")}
                    </>
                  )}
                </Button>

                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs"
                  onClick={() => {
                    setEditingMedia(m);
                  }}
                  title={t("Edit or replace media file")}
                >
                  <Pencil className="mr-1 h-3.5 w-3.5" />
                  {t("Edit")}
                </Button>

                <Button size="sm" variant="outline" className="h-8 text-xs" asChild>
                  <a href={m.url} target="_blank" rel="noopener noreferrer">
                    <Eye className="mr-1 h-3.5 w-3.5" />
                    {t("Open")}
                  </a>
                </Button>

                <Button
                  size="icon"
                  variant="ghost"
                  className="h-8 w-8 text-destructive hover:bg-destructive/10"
                  disabled={deletingId === m.id}
                  onClick={() => handleDelete(m.id, m.name)}
                  title={t("Delete file")}
                >
                  {deletingId === m.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      {mediaMeta && mediaMeta.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 border-t border-border/60 px-4 py-3">
          <Button
            size="sm"
            variant="outline"
            disabled={mediaPage <= 1 || mediaLoading}
            onClick={() => setMediaPage((current) => Math.max(1, current - 1))}
          >
            {t("Previous")}
          </Button>
          <span className="text-xs text-muted-foreground">
            {t("Page")} {mediaPage} {t("of")} {mediaMeta.totalPages} · {mediaMeta.total} {t("files")}
          </span>
          <Button
            size="sm"
            variant="outline"
            disabled={mediaPage >= mediaMeta.totalPages || mediaLoading}
            onClick={() => setMediaPage((current) => Math.min(mediaMeta.totalPages, current + 1))}
          >
            {t("Next")}
          </Button>
        </div>
      )}

      {/* Upload Modal Dialog */}
      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <form onSubmit={handleConfirmUpload}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CloudUpload className="h-5 w-5 text-primary" />
                {t("Upload Asset to Cloudinary")}
              </DialogTitle>
              <DialogDescription>
                {t("Upload your resumes, certifications, work samples, or videos to secure cloud storage.")}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-3">
              {/* File Dropzone / Picker */}
              <div>
                <Label className="text-xs font-semibold">{t("Select File")}</Label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`mt-1.5 border-2 border-dashed rounded-lg p-5 text-center cursor-pointer transition-colors ${
                    selectedFile
                      ? "border-primary/50 bg-primary/5"
                      : "border-border hover:border-primary/40 hover:bg-muted/20"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                    className="hidden"
                    onChange={handleFileChange}
                  />

                  {selectedFile ? (
                    <div className="space-y-2">
                      {previewUrl && selectedFile.type.startsWith("image/") && (
                        <div className="mx-auto w-24 h-24 rounded border border-border overflow-hidden">
                          <img
                            src={previewUrl}
                            alt={t("Preview")}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex items-center justify-center gap-2 text-primary font-medium text-xs">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="truncate max-w-[250px]">{selectedFile.name}</span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {formatBytes(selectedFile.size)} • {selectedFile.type || t("Document")}
                      </p>
                      <span className="text-[11px] text-primary underline block cursor-pointer">
                        {t("Click to change file")}
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <CloudUpload className="mx-auto h-8 w-8 text-muted-foreground" />
                      <p className="text-xs font-medium">{t("Click or browse to select a file")}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {t("Supported")}: PDF, PNG, JPG, WEBP, GIF, MP4, WEBM ({t("Max")} {maxUploadMb} MB)
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Custom Display Title */}
              <div>
                <Label className="text-xs font-semibold">{t("Display Title / Label")}</Label>
                <Input
                  placeholder={t("e.g. Senior_Engineer_Resume_2026.pdf")}
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="mt-1 text-xs"
                />
                <p className="text-[10px] text-muted-foreground mt-1">
                  {t("Optional. Leave empty to use the original file name.")}
                </p>
              </div>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                disabled={isUploading}
                onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl(null);
                  setCustomTitle("");
                  setUploadDialogOpen(false);
                }}
              >
                {t("Cancel")}
              </Button>
              <Button
                type="submit"
                disabled={!selectedFile || isUploading}
                className="glow-gold"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("Uploading to Cloud...")}
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    {t("Upload File")}
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {editingMedia && (
        <MediaEditorDialog
          key={editingMedia.id}
          media={editingMedia}
          onClose={() => setEditingMedia(null)}
        />
      )}
    </div>
  );
};
