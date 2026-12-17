import { useRef, useState } from "react";
import { Pencil, Loader2 } from "lucide-react";
import { useApp } from "@/store/AppStore";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { tokenStorage } from "@/lib/authApi";
import { mediaApi } from "@/lib/mediaApi";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { DEFAULT_PROFILE_COVER } from "@/lib/profileMedia";

export const CoverUpload = () => {
  const t = useT();
  const { candidate, setCover } = useApp();
  const ref = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const cover = (candidate as { cover?: string }).cover;

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!f.type.startsWith("image/")) { toast.error(t("Please choose an image")); return; }
    setLoading(true);
    try {
      const url = tokenStorage.get()
        ? (await mediaApi.uploadMedia(f)).data.url
        : (await uploadToCloudinary(f)).url;
      if (!url) throw new Error(t("The cover photo upload did not return an image URL."));
      await setCover(url);
      toast.success(
        tokenStorage.get()
          ? t("Cover photo updated")
          : t("Cover photo updated locally. Sign in to save it to your account.")
      );
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative h-40 overflow-hidden bg-[var(--gradient-hero)]">
      {cover ? (
        <img src={cover} alt={t("Profile cover")} className="h-full w-full object-cover" />
      ) : (
        <img src={DEFAULT_PROFILE_COVER} alt={t("Default profile cover")} className="absolute inset-0 h-full w-full object-cover" />
      )}
      <button
        type="button"
        onClick={() => ref.current?.click()}
        disabled={loading}
        className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-full bg-black/55 text-white transition hover:bg-black/70"
        aria-label={t("Edit cover photo")}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Pencil className="h-4 w-4" />}
      </button>
      <input ref={ref} type="file" accept="image/*" onChange={onPick} className="hidden" />
    </div>
  );
};
