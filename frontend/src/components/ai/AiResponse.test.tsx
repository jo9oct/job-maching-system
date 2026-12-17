import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AiResponse } from "./AiResponse";

describe("AI response formatting", () => {
  it("renders markdown emphasis and links without showing formatting markers", () => {
    const { container } = render(
      <AiResponse
        content={
          "**Job Title:** junire\n\n**Website:** [acme.example.com](https://acme.example.com)\n\n**Key Skill Required**\n- **React** (your profile already lists React)."
        }
      />,
    );

    expect(container.textContent).toContain("Job Title: junire");
    expect(container.textContent).toContain("Key Skill Required");
    expect(container.textContent).not.toContain("**");
    expect(container.textContent).not.toContain("[acme.example.com]");
    expect(container.querySelector("a")).toHaveAttribute("href", "https://acme.example.com");
    expect(container.querySelector("strong")).toHaveTextContent("Job Title:");
  });
});
