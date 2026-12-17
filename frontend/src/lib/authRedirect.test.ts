import { beforeEach, describe, expect, it } from "vitest";
import {
  consumePendingAuthRedirect,
  getActiveRole,
  getPostLoginDestination,
  getRoleHome,
  savePendingAuthRedirect,
} from "./authRedirect";

describe("auth redirects", () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it("returns to the protected route including its query and fragment", () => {
    expect(
      getPostLoginDestination(
        { from: { pathname: "/jobs/123", search: "?source=saved", hash: "#details" } },
        "employer"
      )
    ).toBe("/jobs/123?source=saved#details");
  });

  it("uses the role homepage when no safe return route was provided", () => {
    expect(getPostLoginDestination(null, "admin")).toBe("/admin");
    expect(getPostLoginDestination({ from: { pathname: "//example.com" } }, "user")).toBe("/feed");
  });

  it("keeps admins in the admin console even when a user route was requested", () => {
    expect(getPostLoginDestination({ from: { pathname: "/feed" } }, "admin")).toBe("/admin");
    savePendingAuthRedirect({ from: { pathname: "/profile" } });
    expect(consumePendingAuthRedirect("admin")).toBe("/admin");
  });

  it("uses the assigned admin role when the saved workspace role is stale", () => {
    expect(getActiveRole("user", ["admin"])).toBe("admin");
    expect(getActiveRole("employer", ["user", "employer"])).toBe("employer");
    expect(getActiveRole("employer", ["user"])).toBe("user");
  });

  it("preserves a protected route across the OAuth round trip and consumes it once", () => {
    savePendingAuthRedirect({ from: { pathname: "/applications", search: "?status=new" } });

    expect(consumePendingAuthRedirect("user")).toBe("/applications?status=new");
    expect(consumePendingAuthRedirect("employer")).toBe(getRoleHome("employer"));
  });
});
