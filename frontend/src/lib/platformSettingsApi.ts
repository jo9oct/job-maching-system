import { authClient } from "./authApi";

export interface PublicPlatformSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  registrationOpen: boolean;
  emailVerificationRequired: boolean;
  platformFeePercent: number;
  currency: string;
  maxUploadSizeMb: number;
  maxMessageAttachmentSizeMb: number;
}

export const platformSettingsApi = {
  async getPublicSettings(): Promise<{
    success: boolean;
    data: PublicPlatformSettings;
  }> {
    const response = await authClient.get("/platform-settings");
    return response.data;
  },
};
