import { describe, expect, it } from "vitest";
import {
  backendJobToFrontend,
  mapEmploymentTypeToFrontend,
  type BackendJob,
} from "./jobApi";

describe("backend job mapping", () => {
  it("uses database job fields without inventing match, company, logo, or salary data", () => {
    const backendJob: BackendJob = {
      _id: "65f000000000000000000001",
      title: "Frontend Engineer",
      description: "Build and maintain user-facing application features.",
      employmentType: "full_time",
      workMode: "onsite",
      experienceLevel: "mid",
      applicationDeadline: "2026-12-20T10:00:00.000Z",
      status: "open",
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
    };

    const job = backendJobToFrontend(backendJob);

    expect(job).toMatchObject({
      id: backendJob._id,
      title: backendJob.title,
      company: "Employer",
      companyLogo: "",
      location: "Not specified",
      salary: "Not specified",
      match: 0,
      applicants: 0,
      applicationDeadline: "2026-12-20T10:00:00.000Z",
    });
  });

  it("maps remote mode and temporary employment from the database", () => {
    const job = backendJobToFrontend({
      _id: "65f000000000000000000002",
      title: "Support Specialist",
      description: "Support customers and coordinate technical issue resolution.",
      employmentType: "temporary",
      workMode: "remote",
      experienceLevel: "entry",
      location: { city: "Addis Ababa", country: "Ethiopia" },
      status: "open",
      createdAt: "2026-12-01T10:00:00.000Z",
      updatedAt: "2026-12-01T10:00:00.000Z",
    });

    expect(job.type).toBe("Temporary");
    expect(job.workMode).toBe("remote");
    expect(job.location).toBe("Remote");
    expect(mapEmploymentTypeToFrontend("temporary")).toBe("Temporary");
  });
});
