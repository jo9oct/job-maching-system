import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import type { ReactNode } from "react";
import AdPaymentReturn from "./AdPaymentReturn";

const { mockRefreshAds, mockVerifyPayment } = vi.hoisted(() => ({
  mockRefreshAds: vi.fn(),
  mockVerifyPayment: vi.fn(),
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({ refreshAds: mockRefreshAds }),
}));

vi.mock("@/lib/paymentApi", () => ({
  paymentApi: { verifyPayment: mockVerifyPayment },
}));

vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

describe("AdPaymentReturn", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefreshAds.mockResolvedValue(undefined);
    mockVerifyPayment.mockResolvedValue({
      _id: "payment-1",
      txRef: "ad-payment-ref",
      amount: 500,
      currency: "ETB",
      paymentType: "advertisement",
      status: "successful",
      verificationStatus: "verified",
    });
  });

  it("verifies Chapa's transaction reference and refreshes campaigns after success", async () => {
    render(
      <MemoryRouter initialEntries={["/payment/return?tx_ref=ad-payment-ref"]}>
        <Routes>
          <Route path="/payment/return" element={<AdPaymentReturn />} />
          <Route path="/employer" element={<p>Campaigns</p>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Payment verified" })).toBeInTheDocument();
    await waitFor(() => expect(mockVerifyPayment).toHaveBeenCalledWith("ad-payment-ref"));
    expect(mockRefreshAds).toHaveBeenCalledOnce();
  });
});
