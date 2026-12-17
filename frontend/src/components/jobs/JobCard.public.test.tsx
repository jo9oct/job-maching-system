import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { JobCard } from "./JobCard";
import { jobs } from "@/lib/mockData";

const { getToken } = vi.hoisted(() => ({ getToken: vi.fn(() => null) }));

vi.mock("@/lib/authApi", () => ({
  tokenStorage: { get: getToken },
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({
    savedIds: [],
    appliedIds: [],
    toggleSave: vi.fn(),
    role: "user",
  }),
}));

describe("Public job card", () => {
  beforeEach(() => {
    getToken.mockReturnValue(null);
  });

  it("shows a sign-up route to apply and hides account-only actions for visitors", () => {
    render(
      <MemoryRouter>
        <JobCard job={jobs[0]} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: /sign up to apply/i })).toHaveAttribute("href", "/signup");
    expect(screen.queryByRole("button", { name: /^save$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /message recruiter/i })).not.toBeInTheDocument();
  });
});
