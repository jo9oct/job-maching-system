import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Applications from "./Applications";

const {
  applications,
  refreshApplications,
  updateApplicationStatusApi,
  screenApplicationResumeApi,
  appLayoutVariant,
} = vi.hoisted(() => ({
  applications: [] as Array<Record<string, unknown>>,
  refreshApplications: vi.fn(),
  updateApplicationStatusApi: vi.fn(),
  screenApplicationResumeApi: vi.fn(),
  appLayoutVariant: vi.fn(),
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({
    applications,
    withdrawApplication: vi.fn(),
    refreshApplications,
    role: "employer",
  }),
}));

vi.mock("@/lib/applicationApi", () => ({
  applicationApi: { updateApplicationStatus: updateApplicationStatusApi },
  mapFrontendStatusToBackend: (status: string) => status.toLowerCase(),
}));

vi.mock("@/lib/recommendationApi", () => ({
  recommendationApi: {
    screenApplicationResume: screenApplicationResumeApi,
  },
}));

vi.mock("@/hooks/useAIFeatures", () => ({
  useAIFeatures: () => ({
    features: {
      resumeScreening: true,
      providerEnabled: false,
    },
    loading: false,
  }),
}));

vi.mock("@/components/layout/AppLayout", () => ({
  AppLayout: ({
    children,
    rightVariant,
  }: {
    children: React.ReactNode;
    rightVariant?: string;
  }) => {
    appLayoutVariant(rightVariant);
    return <div>{children}</div>;
  },
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe("employer applications page", () => {
  beforeEach(() => {
    applications.length = 0;
    applications.push({
      id: "application-1",
      candidateId: "candidate-1",
      candidateName: "Ada Lovelace",
      candidateAvatar: "",
      candidateRole: "Software Engineer",
      jobId: "job-1",
      jobTitle: "Frontend Engineer",
      company: "Example Company",
      companyLogo: "",
      appliedDate: "Dec 10, 2026",
      status: "Pending",
      withdrawn: false,
      matchScore: 92,
      coverLetter: "I have experience building accessible web applications.",
      resumeUrl: "https://files.example.com/ada-resume.pdf",
      hasReadableResume: true,
    });
    refreshApplications.mockReset();
    refreshApplications.mockResolvedValue(undefined);
    updateApplicationStatusApi.mockReset();
    updateApplicationStatusApi.mockResolvedValue(undefined);
    screenApplicationResumeApi.mockReset();
    screenApplicationResumeApi.mockResolvedValue({
      applicationId: "application-1",
      screening: {
        score: 88,
        recommendation: "Resume evidence matches the role requirements.",
        matchedSkills: ["React"],
        missingSkills: [],
        relevantExperience: [],
        strengths: [],
        gaps: [],
        evidence: [],
        confidence: 90,
      },
    });
    appLayoutVariant.mockReset();
  });

  it("shows received candidate applications and keeps the applications sidebar", () => {
    render(
      <MemoryRouter>
        <Applications />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { name: "Applications Received" })).toBeTruthy();
    expect(screen.getByText("Ada Lovelace")).toBeTruthy();
    expect(screen.getByText("Frontend Engineer")).toBeTruthy();
    expect(appLayoutVariant).toHaveBeenCalledWith("applications");
  });

  it("shows the submitted description and updates the application's status", async () => {
    render(
      <MemoryRouter>
        <Applications />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: "View Application" }));
    expect(await screen.findAllByText("I have experience building accessible web applications.")).toHaveLength(2);

    fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "Update Status" }));
    fireEvent.click(screen.getByRole("button", { name: "Save Status" }));

    await waitFor(() => {
      expect(updateApplicationStatusApi).toHaveBeenCalledWith(
        "application-1",
        { status: "reviewing", notes: "", employerNotes: "" },
      );
    });
  });

  it("shows AI screening in the employer Applications page and displays its result", async () => {
    applications[0].hasReadableResume = false;
    render(
      <MemoryRouter>
        <Applications />
      </MemoryRouter>,
    );

    const screeningButton = screen.getByRole("button", { name: "AI screen" });
    expect(screeningButton).not.toHaveProperty("disabled", true);
    fireEvent.click(screeningButton);

    expect(await screen.findByText("AI screening: 88%")).toBeTruthy();
    expect(screen.getByText("Resume evidence matches the role requirements.")).toBeTruthy();
    expect(screenApplicationResumeApi).toHaveBeenCalledWith("application-1");
  });
});
