import { getIntegrations, hasCloudinary } from "./integrations";

export type UploadResult = { url: string; resourceType: "image" | "video" | "raw"; name: string };

/**
 * Uploads a file to Cloudinary using an unsigned upload preset (frontend-safe).
 * Falls back to a local data URL when Cloudinary is not configured, so the UI
 * keeps working without credentials.
 */
export async function uploadToCloudinary(file: File): Promise<UploadResult> {
  const resourceType: UploadResult["resourceType"] = file.type.startsWith("image/")
    ? "image"
    : file.type.startsWith("video/")
    ? "video"
    : "raw";

  if (!hasCloudinary()) {
    const url = await fileToDataUrl(file);
    return { url, resourceType, name: file.name };
  }

  const { cloudName, uploadPreset } = getIntegrations();
  const form = new FormData();
  form.append("file", file);
  form.append("upload_preset", uploadPreset);

  const endpoint = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/upload`;
  const res = await fetch(endpoint, { method: "POST", body: form });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Cloudinary upload failed (${res.status}): ${text}`);
  }
  const data = await res.json();
  return { url: data.secure_url as string, resourceType, name: file.name };
}

export function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
