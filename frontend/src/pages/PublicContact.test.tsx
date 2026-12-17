import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { contactApi } from "@/lib/contactApi";
import PublicContact from "./PublicContact";

vi.mock("@/lib/contactApi", () => ({
  contactApi: {
    sendMessage: vi.fn(),
  },
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({ role: "user" }),
}));

const fillContactForm = () => {
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Jamie Example" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "jamie@example.com" } });
  fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "Account help" } });
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "I need help with my account." } });
};

describe("Public contact page", () => {
  beforeEach(() => {
    vi.mocked(contactApi.sendMessage).mockReset();
  });

  it("validates and sends the contact form, then confirms delivery", async () => {
    vi.mocked(contactApi.sendMessage).mockResolvedValue({
      success: true,
      message: "Your message was sent to GoldHire support.",
    });

    render(
      <MemoryRouter>
        <ThemeProvider>
          <PublicContact />
        </ThemeProvider>
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: "jops7326@gmail.com" }))
      .toHaveAttribute("href", "mailto:jops7326@gmail.com");

    const form = screen.getByRole("button", { name: /submit message/i }).closest("form")!;
    expect(form.checkValidity()).toBe(false);
    fillContactForm();
    expect(form.checkValidity()).toBe(true);
    fireEvent.submit(form);

    await waitFor(() => {
      expect(contactApi.sendMessage).toHaveBeenCalledWith({
        name: "Jamie Example",
        email: "jamie@example.com",
        subject: "Account help",
        message: "I need help with my account.",
      });
    });
    expect(await screen.findByRole("status")).toHaveTextContent(/your message has been sent/i);
  });

  it("offers the support email when delivery fails", async () => {
    vi.mocked(contactApi.sendMessage).mockRejectedValue(new Error("delivery unavailable"));

    render(
      <MemoryRouter>
        <ThemeProvider>
          <PublicContact />
        </ThemeProvider>
      </MemoryRouter>,
    );

    fillContactForm();
    fireEvent.click(screen.getByRole("button", { name: /submit message/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/we could not send your message/i);
    expect(within(alert).getByRole("link", { name: "jops7326@gmail.com" }))
      .toHaveAttribute("href", "mailto:jops7326@gmail.com");
  });
});
