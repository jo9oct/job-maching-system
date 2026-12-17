import { afterEach, describe, expect, it } from "vitest";
import { getLanguage, setLanguage, translate } from "./language";
import { SOURCE_TRANSLATIONS } from "./languageCatalogs";

describe("language translations", () => {
  afterEach(() => {
    setLanguage("en");
  });

  it("translates shared interface text in every supported language", () => {
    for (const code of ["am", "om", "ti", "so"] as const) {
      const message = "Only job seekers can apply to jobs.";
      expect(translate(message, code)).not.toBe(message);
    }
  });

  it("translates sign-in, networking, and notification copy in every supported language", () => {
    const messages = [
      "Welcome back!",
      "Professional Network",
      "No notifications found",
    ];

    for (const code of ["am", "om", "ti", "so"] as const) {
      for (const message of messages) {
        expect(translate(message, code)).not.toBe(message);
      }
    }
  });

  it("leaves unregistered dynamic content unchanged", () => {
    expect(translate("A server-generated message", "am")).toBe("A server-generated message");
  });

  it("keeps every source-text catalog entry complete and keyed by its English phrase", () => {
    for (const [source, entry] of Object.entries(SOURCE_TRANSLATIONS)) {
      expect(entry).toHaveLength(5);
      expect(entry[0]).toBe(source);
      expect(entry.every(Boolean)).toBe(true);
    }
  });

  it("persists language selection and updates the document language", () => {
    setLanguage("ti");

    expect(getLanguage()).toBe("ti");
    expect(localStorage.getItem("jm_language_v1")).toBe("ti");
    expect(document.documentElement.lang).toBe("ti");
    expect(document.title).not.toBe("GoldHire — Find Your Next Opportunity");
  });
});
