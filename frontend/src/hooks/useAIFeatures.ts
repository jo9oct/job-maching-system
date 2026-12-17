import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  recommendationApi,
  type AIFeatureSettings,
} from "@/lib/recommendationApi";
import { translate } from "@/lib/language";

const DEFAULT_FEATURES: AIFeatureSettings = {
  matchingThreshold: 80,
  autoMatching: true,
  resumeScreening: false,
  postAssistant: false,
  autoModeration: false,
  providerEnabled: false,
};

export const useAIFeatures = () => {
  const [features, setFeatures] = useState(DEFAULT_FEATURES);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    recommendationApi.getAIFeatures()
      .then((settings) => {
        if (active) setFeatures(settings);
      })
      .catch((error: unknown) => {
        if (active) {
          toast.error(
            error instanceof Error
              ? error.message
              : translate("Unable to load AI feature settings."),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return { features, loading };
};
