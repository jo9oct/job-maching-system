import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Job } from "@/lib/mockData";
import { JobApplicationDialog } from "./JobApplicationDialog";

const { applyToJobMock, uploadMediaFileMock, savedDocumentsMock } = vi.hoisted(() => ({
  applyToJobMock: vi.fn(),
  uploadMediaFileMock: vi.fn(),
  savedDocumentsMock: [] as Array<{ name: string; kind: string; url?: string }>,
}));

vi.mock("@/store/AppStore", () => ({
  useApp: () => ({
    applyToJob: applyToJobMock,
    documents: savedDocumentsMock,
    mediaFiles: [
      { id: "message-file", name: "message-attachment.pdf", url: "https://files.example.com/message.pdf", type: "document" },
    ],
    uploadMediaFile: uploadMediaFileMock,
  }),
}));

vi.mock("sonner", () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

const job: Job = {
  id: "65f000000000000000000001",
  title: "Frontend Engineer",
  company: "Example Company",
  companyLogo: "",
  location: "Remote",
  type: "Full-time",
  salary: "Not specified",
  posted: "Today",
  match: 0,
  skills: [],
  description: "Build and maintain user-facing application features.",
  applicants: 0,
};

describe("job application dialog", () => {
  beforeAll(() => {
    Element.prototype.scrollIntoView = vi.fn();
  });

  beforeEach(() => {
    applyToJobMock.mockReset();
    applyToJobMock.mockResolvedValue({});
    uploadMediaFileMock.mockReset();
    savedDocumentsMock.length = 0;
    uploadMediaFileMock.mockResolvedValue({
      url: "https://files.example.com/my-resume.pdf",
      name: "my-resume.pdf",
      type: "document",
    });
  });

  it("requires a description while allowing an application without a resume", async () => {
    render(<JobApplicationDialog job={job} applied={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    const description = screen.getByLabelText("Application description (required)");
    const submit = screen.getByRole("button", { name: "Submit application" });
    expect(description).toBeRequired();
    expect(submit).toBeDisabled();

    fireEvent.change(description, { target: { value: "   " } });
    expect(submit).toBeDisabled();

    fireEvent.change(description, {
      target: { value: "My experience matches the skills required for this role." },
    });
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() => {
      expect(applyToJobMock).toHaveBeenCalledWith(job.id, {
        coverLetter: "My experience matches the skills required for this role.",
        resumeUrl: undefined,
      });
    });
  });

  it("uploads a local resume and submits its URL with the application", async () => {
    render(<JobApplicationDialog job={job} applied={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    fireEvent.change(screen.getByLabelText("Application description (required)"), {
      target: { value: "I am interested in this role." },
    });

    const resumeFile = new File(["resume contents"], "my-resume.pdf", { type: "application/pdf" });
    fireEvent.change(screen.getByLabelText("Upload a resume from your device"), {
      target: { files: [resumeFile] },
    });

    await waitFor(() => expect(uploadMediaFileMock).toHaveBeenCalledWith(resumeFile));
    await waitFor(() => {
      expect(screen.getByText("my-resume.pdf (Document)")).toBeInTheDocument();
    });
    expect(screen.getByText("Selected resume: my-resume.pdf")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));

    await waitFor(() => {
      expect(applyToJobMock).toHaveBeenCalledWith(job.id, {
        coverLetter: "I am interested in this role.",
        resumeUrl: "https://files.example.com/my-resume.pdf",
      });
    });
  });

  it("offers saved resumes but excludes other documents and message attachments", async () => {
    savedDocumentsMock.push(
      { name: "saved-resume.pdf", kind: "CV/Resume", url: "https://files.example.com/saved-resume.pdf" },
      { name: "certificate.pdf", kind: "Certificate", url: "https://files.example.com/certificate.pdf" },
      { name: "portfolio.pdf", kind: "Portfolio", url: "https://files.example.com/portfolio.pdf" },
    );
    render(<JobApplicationDialog job={job} applied={false} />);

    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    fireEvent.click(screen.getByRole("combobox", { name: "Resume (optional)" }));

    const savedResume = await screen.findByRole("option", { name: "saved-resume.pdf (CV/Resume)" });
    expect(savedResume).toBeInTheDocument();
    expect(screen.queryByRole("option", { name: /certificate|portfolio|message-attachment/i })).not.toBeInTheDocument();

    fireEvent.click(savedResume);
    fireEvent.change(screen.getByLabelText("Application description (required)"), {
      target: { value: "Please consider my application." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Submit application" }));

    await waitFor(() => {
      expect(applyToJobMock).toHaveBeenCalledWith(job.id, {
        coverLetter: "Please consider my application.",
        resumeUrl: "https://files.example.com/saved-resume.pdf",
      });
    });
  });

  it("disables applications after the deadline has passed", () => {
    const expiredJob = {
      ...job,
      applicationDeadline: "2020-01-01T00:00:00.000Z",
    };

    render(<JobApplicationDialog job={expiredJob} applied={false} />);

    const applyButton = screen.getByRole("button", { name: "Applications closed" });
    expect(applyButton).toBeDisabled();
    expect(screen.getByText(/^Applications closed /)).toBeInTheDocument();

    fireEvent.click(applyButton);
    expect(applyToJobMock).not.toHaveBeenCalled();
  });
});
