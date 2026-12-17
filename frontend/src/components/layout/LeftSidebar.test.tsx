import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { LeftSidebar } from "./LeftSidebar";

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({
    candidate: {
      name: "Employer User",
      title: "Recruiter",
      avatar: "https://example.com/account-profile.jpg",
      cover: "",
      profileViews: 0,
      searchAppearances: 0,
    },
    employerProfile: {
      companyName: "Example Company",
      logoUrl: "https://example.com/company-logo.jpg",
      coverImageUrl: "",
    },
    isVip: true,
    role: "employer",
    liveConnections: [],
    incomingRequests: [],
  }),
}));

describe("employer left sidebar profile image", () => {
  it("uses the company profile image and links it to company profile editing", () => {
    render(
      <MemoryRouter>
        <LeftSidebar />
      </MemoryRouter>,
    );

    expect(screen.getByRole("img", { name: "Example Company" }).getAttribute("src"))
      .toBe("https://example.com/company-logo.jpg");
    expect(screen.getByRole("link", { name: "Edit company profile image" }).getAttribute("href"))
      .toBe("/company-profile");
  });
});
