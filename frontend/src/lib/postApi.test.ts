import { beforeEach, describe, expect, it, vi } from "vitest";

const uploadMediaMock = vi.hoisted(() => vi.fn());

vi.mock("./mediaApi", () => ({
  mediaApi: { uploadMedia: uploadMediaMock },
}));

import { uploadPostAttachments } from "./postApi";

describe("uploadPostAttachments", () => {
  beforeEach(() => {
    uploadMediaMock.mockReset();
  });

  it("uploads selected files and returns durable media references for the post", async () => {
    const file = new File(["image"], "photo.png", { type: "image/png" });
    uploadMediaMock.mockResolvedValue({
      data: {
        url: "https://cdn.example/photo.png",
        publicId: "posts/photo",
        resourceType: "image",
        mimeType: "image/png",
      },
    });

    await expect(uploadPostAttachments([{
      kind: "image",
      url: "data:image/png;base64,cGhvdG8=",
      name: "photo.png",
      mime: "image/png",
      file,
    }])).resolves.toEqual([{
      url: "https://cdn.example/photo.png",
      publicId: "posts/photo",
      type: "image",
      resourceType: "image",
      mimeType: "image/png",
      originalName: "photo.png",
    }]);
    expect(uploadMediaMock).toHaveBeenCalledWith(file, "photo.png");
  });

  it("does not allow a local data URL to be saved as a post attachment", async () => {
    await expect(uploadPostAttachments([{
      kind: "image",
      url: "data:image/png;base64,cGhvdG8=",
      name: "photo.png",
    }])).rejects.toThrow('Please reselect "photo.png" before publishing so it can be uploaded.');
    expect(uploadMediaMock).not.toHaveBeenCalled();
  });

  it("rejects more attachments than the API can persist before uploading any files", async () => {
    const attachments = Array.from({ length: 11 }, (_, index) => ({
      kind: "image" as const,
      url: "data:image/png;base64,cGhvdG8=",
      name: `photo-${index}.png`,
      file: new File(["image"], `photo-${index}.png`, { type: "image/png" }),
    }));

    await expect(uploadPostAttachments(attachments)).rejects.toThrow("A post can include at most 10 attachments.");
    expect(uploadMediaMock).not.toHaveBeenCalled();
  });

  it("propagates media upload failures instead of returning a local-only post", async () => {
    uploadMediaMock.mockRejectedValue(new Error("Upload failed."));
    const file = new File(["image"], "photo.png", { type: "image/png" });

    await expect(uploadPostAttachments([{
      kind: "image",
      url: "data:image/png;base64,cGhvdG8=",
      name: "photo.png",
      file,
    }])).rejects.toThrow("Upload failed.");
  });
});
