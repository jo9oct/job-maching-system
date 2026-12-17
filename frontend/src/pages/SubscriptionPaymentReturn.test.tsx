import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import SubscriptionPaymentReturn from "./SubscriptionPaymentReturn";

const { mockRefreshSubscription, mockVerifySubscription } = vi.hoisted(() => ({
  mockRefreshSubscription: vi.fn(),
  mockVerifySubscription: vi.fn(),
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({ refreshSubscription: mockRefreshSubscription }),
}));

vi.mock("@/lib/subscriptionApi", () => ({
  subscriptionApi: { verifySubscription: mockVerifySubscription },
}));

vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

describe("SubscriptionPaymentReturn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefreshSubscription.mockResolvedValue(undefined);
    mockVerifySubscription.mockResolvedValue({
      data: {
        payment: {
          txRef: "subscription-payment-ref",
          status: "successful",
          verificationStatus: "verified",
        },
        subscription: { status: "active" },
      },
    });
  });

  it("verifies the returned transaction, refreshes access, and redirects to billing", async () => {
    render(
      <MemoryRouter initialEntries={["/subscription/payment/return?tx_ref=subscription-payment-ref"]}>
        <Routes>
          <Route path="/subscription/payment/return" element={<SubscriptionPaymentReturn />} />
          <Route path="/settings" element={<p>Billing settings</p>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Pro subscription activated" })).toBeInTheDocument();
    await waitFor(() => {
      expect(mockVerifySubscription).toHaveBeenCalledWith({ txRef: "subscription-payment-ref" });
      expect(mockRefreshSubscription).toHaveBeenCalledOnce();
    });
    expect(await screen.findByText("Billing settings", {}, { timeout: 3500 })).toBeInTheDocument();
  });

  it("accepts Chapa's trx_ref query parameter", async () => {
    render(
      <MemoryRouter initialEntries={["/subscription/payment/return?trx_ref=subscription-payment-ref"]}>
        <Routes>
          <Route path="/subscription/payment/return" element={<SubscriptionPaymentReturn />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(mockVerifySubscription).toHaveBeenCalledWith({ txRef: "subscription-payment-ref" });
    });
  });
});
