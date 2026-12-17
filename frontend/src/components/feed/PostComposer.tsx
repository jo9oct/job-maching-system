import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Image as ImageIcon, Sparkles, Video, Paperclip, Globe, Lock, Users, Link as LinkIcon, Loader2 } from "lucide-react";
import { useApp } from "@/store/AppStore";
import { AttachmentPreview } from "./AttachmentPreview";
import { toast } from "sonner";
import type { PostAttachment } from "@/lib/mockData";
import { recommendationApi } from "@/lib/recommendationApi";
import { useT } from "@/lib/language";

const MAX = 3000;
type PostVisibility = "public" | "connections" | "private";
type MediaType = "image" | "video";

const isPostVisibility = (value: string): value is PostVisibility =>
  value === "public" || value === "connections" || value === "private";

const isMediaType = (value: string): value is MediaType =>
  value === "image" || value === "video";

export const PostComposer = ({
  open,
  onOpenChange,
  postAssistantEnabled,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  postAssistantEnabled: boolean;
}) => {
  const t = useT();
  const { addPost, candidate } = useApp();
  const [text, setText] = useState("");
  const [visibility, setVisibility] = useState<PostVisibility>("public");
  const [atts, setAtts] = useState<PostAttachment[]>([]);
  const [urlInputOpen, setUrlInputOpen] = useState(false);
  const [mediaUrl, setMediaUrl] = useState("");
  const [mediaType, setMediaType] = useState<MediaType>("image");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGeneratingAI, setIsGeneratingAI] = useState(false);

  const imgRef = useRef<HTMLInputElement>(null);
  const vidRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reset = () => {
    setText("");
    setAtts([]);
    setVisibility("public");
    setUrlInputOpen(false);
    setMediaUrl("");
  };

  const close = () => {
    onOpenChange(false);
    reset();
  };

  const submit = async () => {
    if (!text.trim() && atts.length === 0) {
      toast.error(t("Write something or add an attachment"));
      return;
    }
    setIsSubmitting(true);
    try {
      const createdPost = await addPost(text, atts, visibility);
      toast.success(
        createdPost?.isBlocked
          ? t("Post submitted and held for moderation. It remains visible in My Posts.")
          : t("Post published successfully"),
      );
      reset();
      onOpenChange(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Failed to publish post"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const addFiles = (files: FileList | null, kind: PostAttachment["kind"]) => {
    if (!files) return;
    Array.from(files).forEach((f) => {
      const reader = new FileReader();
      reader.onload = () => {
        setAtts((p) => [...p, { kind, url: reader.result as string, name: f.name, mime: f.type, file: f }]);
      };
      reader.readAsDataURL(f);
    });
  };

  const addUrlMedia = () => {
    if (!mediaUrl.trim()) return;
    try {
      new URL(mediaUrl.trim());
      setAtts((p) => [...p, { kind: mediaType, url: mediaUrl.trim(), name: `${mediaType}_url` }]);
      setMediaUrl("");
      setUrlInputOpen(false);
      toast.success(t("Media link attached"));
    } catch {
      toast.error(t("Please enter a valid URL (starting with http:// or https://)"));
    }
  };

  const aiHelp = async () => {
    if (text.trim().length < 3) {
      toast.error(t("Add a few notes first so the AI can draft without inventing details."));
      return;
    }

    setIsGeneratingAI(true);
    try {
      const suggestion = await recommendationApi.generatePostAssistant(text);
      setText(suggestion.slice(0, MAX));
      toast.success(t("AI draft ready — review and edit before publishing."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to generate an AI draft."));
    } finally {
      setIsGeneratingAI(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? onOpenChange(v) : close())}>
      <DialogContent className="h-[90dvh] max-h-[calc(100dvh-2rem)] max-w-xl grid-rows-[auto_minmax(0,1fr)_auto] overflow-hidden">
        <DialogHeader>
          <DialogTitle>{t("Create a post")}</DialogTitle>
        </DialogHeader>

        <div className="min-h-0 space-y-4 overflow-y-auto overscroll-contain pr-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar className="h-11 w-11">
                <AvatarImage src={candidate.avatar} />
                <AvatarFallback>{candidate.name[0]}</AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-semibold">{candidate.name}</p>
                <div className="flex items-center gap-2">
                  <Select value={visibility} onValueChange={(value) => {
                    if (isPostVisibility(value)) setVisibility(value);
                  }}>
                    <SelectTrigger className="h-6 px-2 text-xs border-muted-foreground/30 bg-muted/40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="public">
                        <span className="flex items-center gap-1.5 text-xs">
                          <Globe className="h-3 w-3" /> {t("Public (Anyone)")}
                        </span>
                      </SelectItem>
                      <SelectItem value="connections">
                        <span className="flex items-center gap-1.5 text-xs">
                          <Users className="h-3 w-3" /> {t("Connections only")}
                        </span>
                      </SelectItem>
                      <SelectItem value="private">
                        <span className="flex items-center gap-1.5 text-xs">
                          <Lock className="h-3 w-3" /> {t("Private (Only you)")}
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>
          </div>

          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX))}
            placeholder={t("What do you want to talk about? Share insights, updates, or accomplishments...")}
            rows={5}
            className="resize-none border-0 bg-transparent text-base focus-visible:ring-0 px-0"
          />

          {urlInputOpen && (
            <div className="rounded-lg border border-border bg-muted/50 p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-medium">
                <span>{t("Attach Media by URL")}</span>
                <button onClick={() => setUrlInputOpen(false)} className="text-muted-foreground hover:text-foreground">✕</button>
              </div>
              <div className="flex gap-2">
                <Select value={mediaType} onValueChange={(value) => {
                  if (isMediaType(value)) setMediaType(value);
                }}>
                  <SelectTrigger className="w-24 h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="image">{t("Image")}</SelectItem>
                    <SelectItem value="video">{t("Video")}</SelectItem>
                  </SelectContent>
                </Select>
                <Input
                  placeholder="https://example.com/media.jpg"
                  value={mediaUrl}
                  onChange={(e) => setMediaUrl(e.target.value)}
                  className="h-8 text-xs flex-1"
                />
                <Button size="sm" className="h-8 text-xs" onClick={addUrlMedia}>{t("Attach")}</Button>
              </div>
            </div>
          )}

          {atts.length > 0 && (
            <div className="rounded-xl border border-border p-2">
              <AttachmentPreview attachments={atts} onRemove={(i) => setAtts((p) => p.filter((_, idx) => idx !== i))} />
            </div>
          )}

          <div className="flex flex-wrap items-center gap-1 border-t border-border pt-3">
            <input
              ref={imgRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => {
                addFiles(e.target.files, "image");
                e.target.value = "";
              }}
            />
            <input
              ref={vidRef}
              type="file"
              accept="video/*"
              hidden
              onChange={(e) => {
                addFiles(e.target.files, "video");
                e.target.value = "";
              }}
            />
            <input
              ref={fileRef}
              type="file"
              accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.txt,.zip"
              hidden
              onChange={(e) => {
                addFiles(e.target.files, "file");
                e.target.value = "";
              }}
            />

            <Button variant="ghost" size="sm" onClick={() => imgRef.current?.click()} className="text-xs">
              <ImageIcon className="mr-1.5 h-4 w-4 text-blue-500" />
              {t("Photo")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => vidRef.current?.click()} className="text-xs">
              <Video className="mr-1.5 h-4 w-4 text-emerald-500" />
              {t("Video")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()} className="text-xs">
              <Paperclip className="mr-1.5 h-4 w-4 text-violet-500" />
              {t("Document")}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setUrlInputOpen(!urlInputOpen)} className="text-xs">
              <LinkIcon className="mr-1.5 h-4 w-4 text-amber-500" />
              {t("Media URL")}
            </Button>
            {postAssistantEnabled && (
              <Button
                variant="ghost"
                size="sm"
                onClick={aiHelp}
                disabled={isGeneratingAI}
                className="text-xs"
              >
                {isGeneratingAI
                  ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin text-primary" />
                  : <Sparkles className="mr-1.5 h-4 w-4 text-primary" />}
                {isGeneratingAI ? t("Generating...") : t("AI Help")}
              </Button>
            )}

            <span className="ml-auto text-[11px] text-muted-foreground">{text.length}/{MAX}</span>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={isSubmitting}>
            {t("Cancel")}
          </Button>
          <Button
            onClick={submit}
            disabled={(!text.trim() && atts.length === 0) || isSubmitting}
            className="font-semibold gap-1.5 glow-gold"
          >
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t("Post")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
