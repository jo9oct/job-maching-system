import { describe, expect, it } from "vitest";
import { getApplicationDeadlineInfo } from "./jobDeadline";

describe("job application deadline", () => {
  it("marks a deadline at or before now as expired", () => {
    const now = Date.parse("2026-12-10T12:00:00.000Z");

    expect(getApplicationDeadlineInfo("2026-12-10T12:00:00.000Z", now)?.expired).toBe(true);
    expect(getApplicationDeadlineInfo("2026-12-10T11:59:59.000Z", now)?.expired).toBe(true);
  });

  it("keeps a future deadline open and ignores invalid values", () => {
    const now = Date.parse("2026-12-10T12:00:00.000Z");

    expect(getApplicationDeadlineInfo("2026-12-10T12:00:01.000Z", now)?.expired).toBe(false);
    expect(getApplicationDeadlineInfo("not-a-date")).toBeNull();
  });
});
