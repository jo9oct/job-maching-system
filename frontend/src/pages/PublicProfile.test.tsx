import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PublicProfile from "./PublicProfile";

const { getPublicProfile } = vi.hoisted(() => ({
  getPublicProfile: vi.fn(),
}));

vi.mock("@/lib/userApi", () => ({
  userApi: { getPublicProfile },
}));

vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({ authUserId: "viewer-1" }),
}));

const dualRoleProfile = {
  id: "profile-1",
  firstName: "Alex",
  lastName: "Morgan",
  role: "employer",
  roles: ["job_seeker", "employer"] as Array<"job_seeker" | "employer">,
  bio: "Personal bio",
  profileImage: null,
  avatarUrl: null,
  location: null,
  headline: "Designer",
  profileViews: 4,
  profile: null,
  jobSeekerProfile: { skills: ["Candidate skill"] },
  employerProfile: { companyName: "Example Company", industry: "Software" },
};

describe("public profile role chooser", () => {
  beforeEach(() => {
    getPublicProfile.mockReset();
  });

  it("shows a selector and switches between both profiles for a dual-role user", async () => {
    getPublicProfile.mockResolvedValue(dualRoleProfile);

    render(
      <MemoryRouter initialEntries={["/profile/profile-1"]}>
        <Routes>
          <Route path="/profile/:userId" element={<PublicProfile />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("group", { name: "Profile type" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Example Company" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Candidate" }));
    expect(await screen.findByText("Candidate skill")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Alex Morgan" })).toBeTruthy();
  });

  it("does not show the selector for a single-role user", async () => {
    getPublicProfile.mockResolvedValue({
      ...dualRoleProfile,
      role: "job_seeker",
      roles: ["job_seeker"],
      employerProfile: null,
    });

    render(
      <MemoryRouter initialEntries={["/profile/profile-1"]}>
        <Routes>
          <Route path="/profile/:userId" element={<PublicProfile />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(getPublicProfile).toHaveBeenCalledWith("profile-1"));
    expect(screen.queryByRole("group", { name: "Profile type" })).toBeNull();
    expect(screen.getByRole("img", { name: "Alex Morgan" }).getAttribute("src")).toBe("/profile-default-avatar.svg");
    expect(screen.getByRole("img", { name: "Default profile cover" }).getAttribute("src")).toBe("/profile-default-cover.svg");
  });
});
