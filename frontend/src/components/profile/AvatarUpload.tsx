import { useRef } from "react";
import { Camera } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useApp } from "@/store/AppStore";
import { cn } from "@/lib/utils";
import { uploadToCloudinary, fileToDataUrl } from "@/lib/cloudinary";
import { tokenStorage } from "@/lib/authApi";
import { mediaApi } from "@/lib/mediaApi";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { DEFAULT_PROFILE_AVATAR, getPreferredProfileImage } from "@/lib/profileMedia";

type Props = {
  size?: "sm" | "lg";
  className?: string;
};

export const AvatarUpload = ({ size = "sm", className }: Props) => {
  const t = useT();
  const { candidate, setAvatar } = useApp();
  const ref = useRef<HTMLInputElement>(null);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error(t("Please choose an image")); return; }
    try {
      let url: string;
      let localOnly = false;

      if (tokenStorage.get()) {
        const uploaded = await mediaApi.uploadMedia(f);
        url = uploaded.data.url;
        if (!url) throw new Error(t("The photo upload did not return an image URL."));
      } else {
        localOnly = true;
        try {
          ({ url } = await uploadToCloudinary(f));
        } catch {
          url = await fileToDataUrl(f);
        }
      }

      await setAvatar(url);
      toast.success(
        localOnly
          ? t("Profile photo updated locally. Sign in to save it to your account.")
          : t("Profile photo updated")
      );
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("Failed to save profile photo. Please try again.")
      );
    }
    e.target.value = "";
  };

  const dim = size === "lg" ? "h-28 w-28" : "h-16 w-16";
  const ringDim = size === "lg" ? "ring-4" : "ring-4";

  return (
    <div className={cn("group relative inline-block", className)}>
      <Avatar className={cn(dim, ringDim, "ring-card")}>
        <AvatarImage
          src={getPreferredProfileImage(candidate.avatar) || DEFAULT_PROFILE_AVATAR}
          alt={candidate.name || t("Profile photo")}
        />
        <AvatarFallback className={cn("overflow-hidden", size === "lg" ? "text-2xl" : "")}>
          <img src={DEFAULT_PROFILE_AVATAR} alt={candidate.name || t("Profile photo")} className="h-full w-full object-cover" />
        </AvatarFallback>
      </Avatar>
      <button
        type="button"
        onClick={() => ref.current?.click()}
        className="absolute inset-0 grid place-items-center rounded-full bg-black/55 opacity-0 transition group-hover:opacity-100"
        aria-label={t("Change profile photo")}
      >
        <Camera className="h-5 w-5 text-white" />
      </button>
      <input ref={ref} type="file" accept="image/*" onChange={onPick} className="hidden" />
    </div>
  );
};
