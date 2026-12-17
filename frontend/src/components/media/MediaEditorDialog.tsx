import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
import { FileText, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import { formatBytes } from "@/lib/mediaApi";
import type { MediaFileItem } from "@/lib/mockApi";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/webm",
  "video/quicktime",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "text/csv",
]);

interface MediaEditorDialogProps {
  media: MediaFileItem;
  onClose: () => void;
}

const makeSquareCrop = async (file: File, previewUrl: string, t: (phrase: string) => string): Promise<File> => {
  const image = new Image();
  image.src = previewUrl;
  await image.decode();

  const side = Math.min(image.naturalWidth, image.naturalHeight);
  const sourceX = (image.naturalWidth - side) / 2;
  const sourceY = (image.naturalHeight - side) / 2;
  const outputSide = Math.min(2048, Math.round(side));
  const canvas = document.createElement("canvas");
  canvas.width = outputSide;
  canvas.height = outputSide;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error(t("Your browser could not prepare the image crop."));
  }
  context.drawImage(image, sourceX, sourceY, side, side, 0, 0, outputSide, outputSide);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error(t("Your browser could not export the cropped image.")));
    }, "image/webp", 0.9);
  });
  const name = file.name.replace(/\.[^.]+$/, "") + ".webp";
  return new File([blob], name, { type: "image/webp", lastModified: Date.now() });
};

const trimVideo = async (
  video: HTMLVideoElement,
  file: File,
  start: number,
  end: number,
  t: (phrase: string) => string,
): Promise<File> => {
  const videoElement = video as HTMLVideoElement & {
    captureStream?: () => MediaStream;
    mozCaptureStream?: () => MediaStream;
  };
  const captureStream = videoElement.captureStream || videoElement.mozCaptureStream;
  if (!captureStream || typeof MediaRecorder === "undefined") {
    throw new Error(t("Video trimming is not supported by this browser. You can still replace the file."));
  }

  const mimeType = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"]
    .find((type) => MediaRecorder.isTypeSupported(type));
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;

  try {
    if (Math.abs(video.currentTime - start) > 0.02) {
      await new Promise<void>((resolve, reject) => {
        const onSeeked = () => resolve();
        const onError = () => reject(new Error(t("Could not seek to the selected video start time.")));
        video.addEventListener("seeked", onSeeked, { once: true });
        video.addEventListener("error", onError, { once: true });
        video.currentTime = start;
      });
    }

    stream = captureStream.call(videoElement);
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    const finished = new Promise<Blob>((resolve, reject) => {
      recorder!.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      recorder!.onerror = () => reject(new Error(t("The browser could not encode the trimmed video.")));
      recorder!.onstop = () => resolve(new Blob(chunks, { type: recorder!.mimeType || "video/webm" }));
    });

    recorder.start();
    await video.play();
    const deadline = Date.now() + Math.max((end - start) * 3, 30) * 1000;
    while (video.currentTime < end && !video.ended) {
      if (Date.now() > deadline) {
        throw new Error(t("Video playback stopped before the selected trim range was recorded."));
      }
      await new Promise((resolve) => window.setTimeout(resolve, 50));
    }
    video.pause();
    if (recorder.state !== "inactive") recorder.stop();
    const blob = await finished;
    if (!blob.size) throw new Error(t("The browser produced an empty trimmed video."));

    const name = file.name.replace(/\.[^.]+$/, "") + ".webm";
    return new File([blob], name, { type: "video/webm", lastModified: Date.now() });
  } catch (error) {
    if (recorder && recorder.state !== "inactive") recorder.stop();
    if (recorder) await new Promise<void>((resolve) => {
      if (recorder!.state === "inactive") resolve();
      else recorder!.addEventListener("stop", () => resolve(), { once: true });
    });
    throw error;
  } finally {
    video.pause();
    stream?.getTracks().forEach((track) => track.stop());
  }
};

export const MediaEditorDialog = ({ media, onClose }: MediaEditorDialogProps) => {
  const t = useT();
  const { updateMediaFile, replaceMediaFile, systemSettings } = useApp();
  const maxUploadMb = Number(systemSettings.maxUploadSizeMb) || 10;
  const maxFileSizeBytes = maxUploadMb * 1024 * 1024;
  const [name, setName] = useState(media.name);
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cropSquare, setCropSquare] = useState(false);
  const [trimEnabled, setTrimEnabled] = useState(false);
  const [videoDuration, setVideoDuration] = useState(0);
  const [trimStart, setTrimStart] = useState("0");
  const [trimEnd, setTrimEnd] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (!replacementFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(replacementFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [replacementFile]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      toast.error(t("That file type is not supported."));
      event.target.value = "";
      return;
    }
    if (file.size > maxFileSizeBytes) {
      toast.error(`${t("The file is larger than the")} ${maxUploadMb} MB ${t("limit")} (${formatBytes(file.size)}).`);
      event.target.value = "";
      return;
    }
    setReplacementFile(file);
    setName(file.name);
    setCropSquare(false);
    setTrimEnabled(false);
    setTrimStart("0");
    setTrimEnd("");
    setVideoDuration(0);
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || isSaving) return;
    setIsSaving(true);
    try {
      if (replacementFile) {
        let fileToUpload = replacementFile;
        if (cropSquare && previewUrl) {
          fileToUpload = await makeSquareCrop(replacementFile, previewUrl, t);
        } else if (trimEnabled) {
          const start = Number(trimStart);
          const end = Number(trimEnd);
          const video = videoRef.current;
          if (!video || !Number.isFinite(start) || !Number.isFinite(end) ||
            start < 0 || end <= start || end > videoDuration) {
            throw new Error(t("Choose a valid video trim range."));
          }
          fileToUpload = await trimVideo(video, replacementFile, start, end, t);
        }
        if (fileToUpload.size > maxFileSizeBytes) {
          throw new Error(`${t("The edited file is larger than the")} ${maxUploadMb} MB ${t("limit.")}`);
        }
        const displayName = name.trim() === replacementFile.name ? fileToUpload.name : name.trim();
        const updated = await replaceMediaFile(media.id, fileToUpload, displayName);
        toast.success(`${t("Updated")} "${updated.name}".`);
      } else {
        const updated = await updateMediaFile(media.id, name.trim());
        toast.success(`${t("Renamed to")} "${updated.name}".`);
      }
      onClose();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to update this media file."));
    } finally {
      setIsSaving(false);
    }
  };

  const isImage = replacementFile?.type.startsWith("image/") ?? false;
  const canCrop = isImage && replacementFile?.type !== "image/gif";
  const isVideo = replacementFile?.type.startsWith("video/") ?? false;

  return (
    <Dialog open onOpenChange={(open) => {
      if (!open && !isSaving) onClose();
    }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <form onSubmit={handleSave}>
          <DialogHeader>
            <DialogTitle>{t("Edit media file")}</DialogTitle>
            <DialogDescription>
              {t("Rename the library entry or replace its file. Image crop and video trim are applied before upload.")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div>
              <Label htmlFor="media-display-name">{t("Display name")}</Label>
              <Input
                id="media-display-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={255}
                required
                className="mt-1"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="media-replacement">{t("Replace file (optional)")}</Label>
              <Input
                id="media-replacement"
                type="file"
                accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv"
                onChange={handleFileChange}
                disabled={isSaving}
              />
              <p className="text-xs text-muted-foreground">
                {t("Supported images, videos, and documents; maximum size is")} {maxUploadMb} MB.
              </p>
            </div>

            {replacementFile && previewUrl && isImage && (
              <div className="space-y-3">
                <div className={cropSquare ? "mx-auto aspect-square w-full max-w-64 overflow-hidden rounded-md bg-muted" : "max-h-64 overflow-hidden rounded-md bg-muted"}>
                  <img
                    src={previewUrl}
                    alt={t("Replacement preview")}
                    className={cropSquare
                      ? "h-full w-full object-cover"
                      : "mx-auto max-h-64 max-w-full object-contain"}
                  />
                </div>
                {canCrop && (
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={cropSquare}
                      onCheckedChange={(checked) => setCropSquare(checked === true)}
                      disabled={isSaving}
                    />
                    {t("Crop to a centered square")}
                  </label>
                )}
                {!canCrop && (
                  <p className="text-xs text-muted-foreground">{t("Animated GIFs can be replaced, but not cropped here.")}</p>
                )}
              </div>
            )}

            {replacementFile && previewUrl && isVideo && (
              <div className="space-y-3">
                <video
                  ref={videoRef}
                  src={previewUrl}
                  controls={!isSaving}
                  className="max-h-64 w-full rounded-md bg-black"
                  onLoadedMetadata={(event) => {
                    const duration = event.currentTarget.duration;
                    if (Number.isFinite(duration)) {
                      setVideoDuration(duration);
                      setTrimEnd(duration.toFixed(1));
                    }
                  }}
                />
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={trimEnabled}
                    onCheckedChange={(checked) => setTrimEnabled(checked === true)}
                    disabled={isSaving}
                  />
                  {t("Trim video before replacing")}
                </label>
                {trimEnabled && (
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="trim-start">{t("Start (seconds)")}</Label>
                      <Input
                        id="trim-start"
                        type="number"
                        min="0"
                        max={videoDuration || undefined}
                        step="0.1"
                        value={trimStart}
                        onChange={(event) => setTrimStart(event.target.value)}
                        disabled={isSaving}
                      />
                    </div>
                    <div>
                      <Label htmlFor="trim-end">{t("End (seconds)")}</Label>
                      <Input
                        id="trim-end"
                        type="number"
                        min="0.1"
                        max={videoDuration || undefined}
                        step="0.1"
                        value={trimEnd}
                        onChange={(event) => setTrimEnd(event.target.value)}
                        disabled={isSaving}
                      />
                    </div>
                  </div>
                )}
                {trimEnabled && (
                  <p className="text-xs text-muted-foreground">
                    {t("Trimmed videos are exported as WebM by your browser.")}
                  </p>
                )}
              </div>
            )}

            {replacementFile && !isImage && !isVideo && (
              <div className="flex items-center gap-2 rounded-md border p-3 text-sm">
                <FileText className="h-4 w-4 text-muted-foreground" />
                {replacementFile.name}
              </div>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
              {t("Cancel")}
            </Button>
            <Button type="submit" disabled={!name.trim() || isSaving}>
              {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {replacementFile ? t("Save file") : t("Save name")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
