import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CompanyProfile from "./CompanyProfile";

const {
  employerProfile,
  updateEmployerProfile,
  uploadMediaFile,
  saveEmployerProfile,
} = vi.hoisted(() => ({
  employerProfile: {
    companyName: "Example Company",
    industry: "Technology",
    companySize: "11-50" as const,
    website: "",
    description: "",
    logoUrl: "",
    coverImageUrl: "",
    location: { country: "", city: "" },
  },
  updateEmployerProfile: vi.fn(),
  uploadMediaFile: vi.fn(),
  saveEmployerProfile: vi.fn(),
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({
    employerProfile,
    updateEmployerProfile,
    uploadMediaFile,
  }),
}));

vi.mock("@/lib/userApi", () => ({
  userApi: { updateEmployerProfile: saveEmployerProfile },
}));

vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

describe("company profile image persistence", () => {
  beforeEach(() => {
    updateEmployerProfile.mockReset();
    uploadMediaFile.mockReset();
    uploadMediaFile.mockResolvedValue({
      url: "https://res.cloudinary.com/example/image/upload/company-image.jpg",
    });
    saveEmployerProfile.mockReset();
    saveEmployerProfile.mockImplementation(async (patch) => ({
      ...employerProfile,
      ...patch,
    }));
  });

  it("shows the shared default cover until the employer uploads a company cover", () => {
    render(
      <MemoryRouter>
        <CompanyProfile />
      </MemoryRouter>,
    );

    expect(screen.getByRole("img", { name: "Default company cover" }).getAttribute("src"))
      .toBe("/profile-default-cover.svg");
  });

  it.each([
    ["company logo", "Upload company logo", "companyLogo", "logoUrl"],
    ["company cover", "Upload company cover image", "companyCoverImage", "coverImageUrl"],
  ])("saves an uploaded %s to the employer profile immediately", async (_label, inputLabel, apiField, stateField) => {
    render(
      <MemoryRouter>
        <CompanyProfile />
      </MemoryRouter>,
    );

    const image = new File(["image"], "company.jpg", { type: "image/jpeg" });
    fireEvent.change(screen.getByLabelText(inputLabel), { target: { files: [image] } });

    await waitFor(() => {
      expect(uploadMediaFile).toHaveBeenCalledWith(image, image.name);
      expect(saveEmployerProfile).toHaveBeenCalledWith({
        [apiField]: "https://res.cloudinary.com/example/image/upload/company-image.jpg",
      });
      expect(updateEmployerProfile).toHaveBeenCalledWith(expect.objectContaining({
        [stateField]: "https://res.cloudinary.com/example/image/upload/company-image.jpg",
      }));
    });
  });
});
