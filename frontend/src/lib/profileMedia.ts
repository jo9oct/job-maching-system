export const DEFAULT_PROFILE_AVATAR = "/profile-default-avatar.svg";
export const DEFAULT_PROFILE_COVER = "/profile-default-cover.svg";

export const getPreferredProfileImage = (...images: Array<string | null | undefined>) =>
  images.find((image): image is string => typeof image === "string" && image.trim().length > 0);
