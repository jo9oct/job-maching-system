import { useEffect, useState } from "react";
import { Megaphone, Sparkles, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { advertisementApi, backendAdToFrontend, type BackendAdvertisement } from "@/lib/advertisementApi";
import type { AdvertisementItem } from "@/lib/mockApi";
import { getErrorMessage } from "@/lib/errorMessage";
import { toast } from "sonner";
import { useT } from "@/lib/language";
import { useApp } from "@/store/AppStore";

type AdPlacement = "feed" | "jobs" | "sidebar";
const placementLabels: Record<AdPlacement, string> = {
  feed: "Community feed",
  jobs: "Jobs",
  sidebar: "Right sidebar",
};

const visitorId = () => {
  const key = "advertisement-visitor-id";
  let id = sessionStorage.getItem(key);
  if (!id) {
    id = typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    sessionStorage.setItem(key, id);
  }
  return id;
};

export const AdSlot = ({
  index = 0,
  compact,
  placement,
}: {
  index?: number;
  compact?: boolean;
  placement: AdPlacement;
}) => {
  const t = useT();
  const { isVip, settings } = useApp();
  const showAd = !isVip || settings["ads.showAds"] !== false;
  const [currentAd, setCurrentAd] = useState<AdvertisementItem | null>(null);

  useEffect(() => {
    let active = true;
    if (!showAd) {
      setCurrentAd(null);
      return () => { active = false; };
    }

    advertisementApi.getActiveAds({ placement })
      .then((response) => {
        if (!active) return;
        const mapped = response.data.map((ad: BackendAdvertisement) => backendAdToFrontend(ad));
        setCurrentAd(mapped.length ? mapped[index % mapped.length] : null);
      })
      .catch((error: unknown) => {
        if (active) {
          setCurrentAd(null);
          console.warn(getErrorMessage(error, "Could not load advertisements for placement."));
        }
      });
    return () => { active = false; };
  }, [index, placement, showAd]);

  useEffect(() => {
    if (!currentAd) return;
    advertisementApi.recordImpression(currentAd.id, visitorId())
      .catch((error) => console.warn("Could not record advertisement impression:", error));
  }, [currentAd]);

  const handleClick = async () => {
    if (!currentAd) return;
    try {
      await advertisementApi.recordClick(currentAd.id, visitorId());
    } catch (error) {
      console.warn("Could not record advertisement click:", error);
    }
    if (currentAd.targetUrl) {
      window.open(currentAd.targetUrl, "_blank", "noopener,noreferrer");
    } else {
      toast.error(t("This advertisement has no destination URL."));
    }
  };

  if (!currentAd) return null;

  return (
    <div
      className={`card-elevated relative overflow-hidden bg-gradient-to-br from-primary/15 via-card to-card border border-primary/20 ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <Badge className="bg-primary/10 text-[10px] text-primary" variant="secondary">
          <Megaphone className="mr-1 h-3 w-3" />
          {currentAd.source === "platform" ? t("Platform ad") : t("Paid advertisement")}
        </Badge>
        <span className="font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
          {t(placementLabels[placement])}
        </span>
      </div>

      {currentAd.imageUrl && !compact && (
        <div className="mb-2.5 h-28 w-full overflow-hidden rounded-md border border-border/50 bg-muted/40">
          <img src={currentAd.imageUrl} alt={currentAd.title} className="h-full w-full object-cover" loading="lazy" />
        </div>
      )}

      <Sparkles className="pointer-events-none absolute right-4 top-4 h-14 w-14 text-primary/10" />
      <h3 className="text-sm font-bold leading-tight">{currentAd.title}</h3>
      <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">{currentAd.description}</p>
      <Button
        size="sm"
        variant="outline"
        onClick={() => void handleClick()}
        className="mt-3 border-primary/40 font-semibold text-primary hover:bg-primary/10"
      >
        {t("Learn more")} <ExternalLink className="ml-1.5 h-3 w-3" />
      </Button>
    </div>
  );
};
