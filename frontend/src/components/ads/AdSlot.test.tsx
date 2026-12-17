import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { AdSlot } from "./AdSlot";

const { appState, mockGetActiveAds } = vi.hoisted(() => ({
  appState: {
    isVip: false as boolean,
    settings: { "ads.showAds": false } as Record<string, boolean>,
  },
  mockGetActiveAds: vi.fn(),
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => appState,
}));

vi.mock("@/lib/advertisementApi", () => ({
  advertisementApi: {
    getActiveAds: mockGetActiveAds,
    recordImpression: vi.fn().mockResolvedValue(undefined),
    recordClick: vi.fn().mockResolvedValue(undefined),
  },
  backendAdToFrontend: (ad: unknown) => ad,
}));

const ad = {
  _id: "ad-1",
  title: "Featured campaign",
  description: "A promoted opportunity.",
  targetUrl: "https://example.org",
  imageUrl: "",
  source: "advertiser",
};

describe("AdSlot subscription visibility", () => {
  beforeEach(() => {
    appState.isVip = false;
    appState.settings = { "ads.showAds": false };
    vi.clearAllMocks();
    mockGetActiveAds.mockResolvedValue({ data: [ad] });
  });

  it("continues showing ads to Free users regardless of the local preference", async () => {
    render(<AdSlot placement="feed" />);

    expect(await screen.findByText("Featured campaign")).toBeInTheDocument();
    expect(mockGetActiveAds).toHaveBeenCalledWith({ placement: "feed" });
  });

  it("does not request or display ads when a Pro user opts out", () => {
    appState.isVip = true;
    appState.settings = { "ads.showAds": false };

    render(<AdSlot placement="feed" />);

    expect(mockGetActiveAds).not.toHaveBeenCalled();
    expect(screen.queryByText("Featured campaign")).not.toBeInTheDocument();
  });

  it("displays ads when a Pro user opts in", async () => {
    appState.isVip = true;
    appState.settings = { "ads.showAds": true };

    render(<AdSlot placement="feed" />);

    expect(await screen.findByText("Featured campaign")).toBeInTheDocument();
    await waitFor(() => {
      expect(mockGetActiveAds).toHaveBeenCalledWith({ placement: "feed" });
    });
  });
});
