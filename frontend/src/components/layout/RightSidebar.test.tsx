import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RightSidebar } from "./RightSidebar";

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({
    isVip: true,
    candidate: { avatar: "https://example.com/account-profile.jpg" },
    employerProfile: {
      companyName: "Example Company",
      industry: "Technology",
      description: "A company profile",
      logoUrl: "https://example.com/company-logo.jpg",
      coverImageUrl: "https://example.com/company-cover.jpg",
      location: { city: "Addis Ababa", country: "Ethiopia" },
    },
  }),
}));

vi.mock("@/components/ads/AdSlot", () => ({
  AdSlot: () => null,
}));

describe("employer company profile sidebar", () => {
  it("keeps the right-side profile details free of profile and cover images", () => {
    render(<RightSidebar variant="companyProfile" />);

    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("Company profile strength")).toBeTruthy();
  });
});
