import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { feedbackApi, type FeedbackListResponse } from "@/lib/feedbackApi";
import FeedbackManagement from "./FeedbackManagement";

vi.mock("@/lib/feedbackApi", () => ({
  feedbackApi: {
    submit: vi.fn(),
    listMine: vi.fn(),
    listAdmin: vi.fn(),
    updateAdmin: vi.fn(),
  },
}));

const feedbackResponse: FeedbackListResponse = {
  success: true,
  message: "Feedback retrieved.",
  data: [{
    _id: "feedback-1",
    submitterName: "Visitor One",
    contactEmail: "visitor@example.com",
    category: "bug_report",
    subject: "Payment error",
    message: "The checkout page showed an error.",
    status: "pending",
    createdAt: "2026-12-17T00:00:00.000Z",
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
};

describe("Feedback management", () => {
  beforeEach(() => {
    vi.mocked(feedbackApi.listAdmin).mockReset();
    vi.mocked(feedbackApi.updateAdmin).mockReset();
    vi.mocked(feedbackApi.listAdmin).mockResolvedValue(feedbackResponse);
    vi.mocked(feedbackApi.updateAdmin).mockResolvedValue({
      success: true,
      message: "Feedback updated.",
      data: feedbackResponse.data[0],
    });
  });

  it("filters feedback and lets an admin update status and response", async () => {
    render(<FeedbackManagement />);

    expect(await screen.findByText("Payment error")).toBeInTheDocument();
    expect(screen.getByText(/Visitor One/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Filter by category"), {
      target: { value: "bug_report" },
    });
    await waitFor(() => {
      expect(feedbackApi.listAdmin).toHaveBeenLastCalledWith({
        page: 1,
        limit: 20,
        category: "bug_report",
        status: undefined,
      });
    });

    fireEvent.click(screen.getByRole("button", { name: /review and respond/i }));
    fireEvent.change(screen.getByLabelText("Status"), {
      target: { value: "under_review" },
    });
    fireEvent.change(screen.getByLabelText("Response to user"), {
      target: { value: "We are reviewing this issue." },
    });
    fireEvent.click(screen.getByRole("button", { name: /save status and response/i }));

    await waitFor(() => {
      expect(feedbackApi.updateAdmin).toHaveBeenCalledWith("feedback-1", {
        status: "under_review",
        adminResponse: "We are reviewing this issue.",
      });
    });
  });
});
