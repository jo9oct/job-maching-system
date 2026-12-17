import { useState } from "react";
import { Image as ImageIcon, Paperclip, Sparkles, Video } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useApp } from "@/store/AppStore";
import { PostComposer } from "./PostComposer";
import { useAIFeatures } from "@/hooks/useAIFeatures";
import { useT } from "@/lib/language";

export const CreatePost = () => {
  const t = useT();
  const { candidate } = useApp();
  const { features } = useAIFeatures();
  const [open, setOpen] = useState(false);
  const postAssistantEnabled = features.postAssistant && features.providerEnabled;
  return (
    <>
      <div className="card-elevated overflow-hidden bg-gradient-to-br from-card to-card/60 p-4">
        <div className="flex items-center gap-3">
          <Avatar className="h-11 w-11 ring-2 ring-primary/30"><AvatarImage src={candidate.avatar} /><AvatarFallback>{candidate.name[0]}</AvatarFallback></Avatar>
          <button
            onClick={() => setOpen(true)}
            className="flex-1 rounded-full border border-border bg-muted/60 px-5 py-3 text-left text-sm font-medium text-muted-foreground transition hover:border-primary/40 hover:bg-muted"
          >
            {t("Share an update,")} {candidate.name.split(" ")[0]}...
          </button>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1 border-t border-border pt-2">
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setOpen(true)}><ImageIcon className="mr-1.5 h-4 w-4 text-blue-500" />{t("Photo")}</Button>
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setOpen(true)}><Video className="mr-1.5 h-4 w-4 text-emerald-500" />{t("Video")}</Button>
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setOpen(true)}><Paperclip className="mr-1.5 h-4 w-4 text-violet-500" />{t("Document")}</Button>
          {postAssistantEnabled && (
            <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setOpen(true)}>
              <Sparkles className="mr-1.5 h-4 w-4 text-primary" />{t("AI Help")}
            </Button>
          )}
        </div>
      </div>
      <PostComposer
        open={open}
        onOpenChange={setOpen}
        postAssistantEnabled={postAssistantEnabled}
      />
    </>
  );
};
