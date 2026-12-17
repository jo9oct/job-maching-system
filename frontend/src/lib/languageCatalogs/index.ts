import type { LanguageEntry } from "../languageTypes";
import { adminCatalog } from "./admin";
import { appStoreCatalog } from "./appStore";
import { employerCatalog } from "./employer";
import { featureCatalog } from "./features";
import { sharedCatalog } from "./shared";
import { userPagesCatalog } from "./userPages";

export const SOURCE_TRANSLATIONS: Record<string, LanguageEntry> = {
  ...sharedCatalog,
  ...userPagesCatalog,
  ...employerCatalog,
  ...featureCatalog,
  ...adminCatalog,
  ...appStoreCatalog,
};
