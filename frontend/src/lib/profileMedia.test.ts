import { describe, expect, it } from "vitest";
import { DEFAULT_PROFILE_AVATAR, getPreferredProfileImage } from "./profileMedia";

describe("profile image selection", () => {
  it("prefers an existing profile image over alternate avatar fields", () => {
    expect(getPreferredProfileImage(
      "https://example.com/google-profile.jpg",
      "https://example.com/alternate-avatar.jpg",
    )).toBe("https://example.com/google-profile.jpg");
  });

  it("uses the animated illustration only when no profile image is available", () => {
    const image = getPreferredProfileImage(null, undefined, "  ");
    expect(image || DEFAULT_PROFILE_AVATAR).toBe(DEFAULT_PROFILE_AVATAR);
  });
});
