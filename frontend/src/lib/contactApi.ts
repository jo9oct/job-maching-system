import { authClient } from "./authApi";

export interface ContactMessageRequest {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactMessageResponse {
  success: boolean;
  message: string;
}

export const contactApi = {
  async sendMessage(payload: ContactMessageRequest): Promise<ContactMessageResponse> {
    const response = await authClient.post<ContactMessageResponse>("/contact", payload);
    return response.data;
  },
};

export default contactApi;
