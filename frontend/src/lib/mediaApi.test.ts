import { beforeEach, describe, expect, it, vi } from "vitest";

const authClientMock = vi.hoisted(() => ({
  post: vi.fn(),
}));

vi.mock("./authApi", () => ({
  authClient: authClientMock,
}));

import { mediaApi } from "./mediaApi";

describe("mediaApi.uploadMedia", () => {
  beforeEach(() => {
    authClientMock.post.mockReset();
    authClientMock.post.mockResolvedValue({ data: { success: true, data: {} } });
  });

  it("uses a longer upload timeout and reports upload progress", async () => {
    const onUploadProgress = vi.fn();

    await mediaApi.uploadMedia(new Blob(["pdf"]), "resume.pdf", onUploadProgress);

    const [, , config] = authClientMock.post.mock.calls[0];
    expect(config.timeout).toBe(120_000);
    expect(config.onUploadProgress).toEqual(expect.any(Function));

    config.onUploadProgress({ loaded: 25, total: 100 });
    expect(onUploadProgress).toHaveBeenCalledWith(25);
  });
});
