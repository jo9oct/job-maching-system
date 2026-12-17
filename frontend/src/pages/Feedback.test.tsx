import type { ReactNode } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { feedbackApi } from "@/lib/feedbackApi";
import Feedback from "./Feedback";

vi.mock("@/components/layout/PublicOrAppLayout", () => ({
  PublicOrAppLayout: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

vi.mock("@/lib/feedbackApi", () => ({
  feedbackApi: {
    submit: vi.fn(),
    listMine: vi.fn(),
    listAdmin: vi.fn(),
    updateAdmin: vi.fn(),
  },
}));

describe("Feedback page", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.mocked(feedbackApi.submit).mockReset();
    vi.mocked(feedbackApi.listMine).mockReset();
  });

  it("allows visitors to submit categorized feedback without an account", async () => {
    vi.mocked(feedbackApi.submit).mockResolvedValue({
      success: true,
      message: "Feedback submitted successfully.",
    });

    render(<Feedback />);

    fireEvent.change(screen.getByLabelText("Feedback category"), {
      target: { value: "bug_report" },
    });
    fireEvent.change(screen.getByLabelText("Subject"), {
      target: { value: "Search filter issue" },
    });
    fireEvent.change(screen.getByLabelText("Details"), {
      target: { value: "The location filter does not update results." },
    });
    fireEvent.submit(screen.getByRole("button", { name: /submit feedback/i }).closest("form")!);

    await waitFor(() => {
      expect(feedbackApi.submit).toHaveBeenCalledWith({
        category: "bug_report",
        subject: "Search filter issue",
        message: "The location filter does not update results.",
        name: "",
        email: "",
        website: "",
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/feedback has been submitted/i);
  });

  it("shows a signed-in user's status and admin response", async () => {
    localStorage.setItem("token", "test-token");
    vi.mocked(feedbackApi.listMine).mockResolvedValue({
      success: true,
      message: "Your feedback was retrieved successfully.",
      data: [{
        _id: "feedback-1",
        category: "feature_suggestion",
        subject: "Saved job alerts",
        message: "Please add job alerts.",
        status: "under_review",
        adminResponse: "We are evaluating this suggestion.",
        respondedAt: "2026-12-17T00:00:00.000Z",
        createdAt: "2026-12-16T00:00:00.000Z",
        updatedAt: "2026-12-17T00:00:00.000Z",
      }],
      meta: {
        page: 1,
        limit: 20,
        total: 1,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    });

    render(<Feedback />);

    expect(await screen.findByText("Saved job alerts")).toBeInTheDocument();
    expect(screen.getByText("Under Review")).toBeInTheDocument();
    expect(screen.getByText("We are evaluating this suggestion.")).toBeInTheDocument();
    expect(feedbackApi.listMine).toHaveBeenCalledWith({ page: 1, limit: 20 });
  });
});
