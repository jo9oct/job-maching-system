import { describe, expect, it } from "vitest";
import { canDeleteAdvertisement } from "./advertisementApi";

describe("canDeleteAdvertisement", () => {
  it("allows unpaid, failed, and completed campaigns", () => {
    expect(canDeleteAdvertisement({ status: "pending_payment", paymentStatus: "unpaid" })).toBe(true);
    expect(canDeleteAdvertisement({ status: "payment_failed", paymentStatus: "failed" })).toBe(true);
    expect(canDeleteAdvertisement({ status: "completed", paymentStatus: "verified" })).toBe(true);
  });

  it("does not allow live or paused campaigns to be deleted", () => {
    expect(canDeleteAdvertisement({ status: "active", paymentStatus: "verified" })).toBe(false);
    expect(canDeleteAdvertisement({ status: "paused", paymentStatus: "verified" })).toBe(false);
  });

  it("allows deleting an unpaid campaign with a pending checkout", () => {
    expect(canDeleteAdvertisement({ status: "pending_payment", paymentStatus: "pending" })).toBe(true);
  });
});
