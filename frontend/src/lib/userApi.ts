import { authClient, BackendUser } from "./authApi";

export interface UserLocation {
  country?: string;
  city?: string;
  address?: string;
}

export interface UpdateUserPayload {
  firstName?: string;
  lastName?: string;
  phone?: string;
  bio?: string;
  headline?: string;
  profileImage?: string;
  followedCompanies?: string[];
  coverImage?: string;
  cover?: string;
  location?: UserLocation | string;
  notificationPreferences?: {
    jobRecommendations?: boolean;
  };
  advertisementPreferences?: {
    showAds?: boolean;
  };
}

export interface JobSeekerProjectItem {
  name?: string;
  title?: string;
  desc?: string;
  description?: string;
  tech?: string;
  role?: string;
  tags?: string[];
  year?: string;
  url?: string;
  link?: string;
  repo?: string;
}

export interface JobSeekerAchievementItem {
  title: string;
  kind?: string;
  badge?: string;
  organization?: string;
  year?: string;
  detail?: string;
  description?: string;
  issueDate?: string | Date | null;
  date?: string;
  desc?: string;
}

export interface JobSeekerDocumentItem {
  name?: string;
  title?: string;
  kind?: string;
  type?: string;
  url?: string;
  added?: string;
  size?: string;
  uploadedAt?: string | Date | null;
}

export interface JobSeekerResumeData {
  url?: string | null;
  originalName?: string | null;
  mimeType?: string | null;
  size?: number | null;
  uploadedAt?: string | Date | null;
}

export interface ProfessionalInfoData {
  department?: string;
  employeeId?: string;
  manager?: string;
  joiningDate?: string;
  employmentType?: string;
  workStatus?: string;
  company?: string;
  email?: string;
  phone?: string;
  careerSummary?: string;
}

export interface JobSeekerExperienceItem {
  company: string;
  position: string;
  location?: string;
  startDate: string | Date;
  endDate?: string | Date | null;
  current?: boolean;
  description?: string;
}

export interface JobSeekerEducationItem {
  institution: string;
  degree: string;
  fieldOfStudy?: string;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
  description?: string;
}

export interface JobSeekerProfileData {
  _id?: string;
  userId?: string;
  headline?: string;
  professionalSummary?: string;
  skills?: string[];
  languages?: string[];
  interests?: string[];
  projects?: JobSeekerProjectItem[];
  achievements?: JobSeekerAchievementItem[];
  documents?: JobSeekerDocumentItem[];
  professionalInfo?: ProfessionalInfoData;
  experience?: JobSeekerExperienceItem[];
  education?: JobSeekerEducationItem[];
  certifications?: Array<{
    name: string;
    issuer?: string;
    issuingOrganization?: string;
    credentialId?: string;
    issueDate?: string | Date | null;
    expiryDate?: string | Date | null;
    expirationDate?: string | Date | null;
    credentialUrl?: string;
  }>;
  portfolioUrl?: string;
  githubUrl?: string;
  linkedinUrl?: string;
  resume?: JobSeekerResumeData | null;
  extractedSkills?: string[];
  openToWork?: boolean;
  preferredJobTypes?: string[];
  preferredWorkModes?: string[];
  preferredLocations?: string[];
  expectedSalary?: {
    min?: number | null;
    max?: number | null;
    currency?: string;
  };
}

export interface EmployerProfileData {
  _id?: string;
  userId?: string;
  companyName: string;
  normalizedCompanyName?: string;
  description?: string;
  companyDescription?: string;
  companyLogo?: string;
  companyCoverImage?: string;
  industry?: string;
  companySize?: string;
  website?: string;
  location?: UserLocation | string;
  foundedYear?: number | null;
  verified?: boolean;
}

export interface MyProfileResponse {
  statusCode: number;
  message: string;
  data: {
    user: BackendUser;
    profile: JobSeekerProfileData | EmployerProfileData | null;
  };
}

export interface UpdateUserResponse {
  statusCode: number;
  message: string;
  data: {
    user: BackendUser;
  };
}

export interface PublicProfileData {
  id: string;
  firstName: string;
  lastName: string;
  role: string;
  roles?: Array<"job_seeker" | "employer">;
  bio: string;
  profileImage: string | null;
  avatarUrl: string | null;
  coverImage?: string | null;
  cover?: string | null;
  location: UserLocation | null;
  headline: string;
  profileViews: number;
  createdAt?: string;
  profile: JobSeekerProfileData | EmployerProfileData | null;
  jobSeekerProfile?: JobSeekerProfileData | null;
  employerProfile?: EmployerProfileData | null;
}

export interface UpdateJobSeekerProfileResponse {
  statusCode: number;
  message: string;
  data: {
    profile: JobSeekerProfileData;
  };
}

export interface UpdateEmployerProfileResponse {
  statusCode: number;
  message: string;
  data: {
    profile: EmployerProfileData;
  };
}

export const userApi = {
  /**
   * Get current authenticated user and role-specific profile
   * GET /api/v1/users/me
   */
  async getMyProfile(): Promise<{ user: BackendUser; profile: JobSeekerProfileData | EmployerProfileData | null }> {
    const response = await authClient.get<MyProfileResponse>("/users/me");
    if (response.data?.data) {
      if (response.data.data.user) {
        localStorage.setItem("auth_user", JSON.stringify(response.data.data.user));
      }
      return response.data.data;
    }
    return { user: {} as BackendUser, profile: null };
  },

  async getMyProfileViews(): Promise<number> {
    const response = await authClient.get<{
      data: { profileViews: number };
    }>("/users/me/profile-views");
    return response.data.data.profileViews;
  },

  /**
   * Update basic user account info (firstName, lastName, phone, bio, location, profileImage)
   * PATCH /api/v1/users/me
   */
  async updateUser(payload: UpdateUserPayload): Promise<BackendUser> {
    const response = await authClient.patch<UpdateUserResponse>("/users/me", payload);
    const updated = response.data?.data?.user;
    if (updated) {
      localStorage.setItem("auth_user", JSON.stringify(updated));
    }
    return updated;
  },

  /**
   * Update Job Seeker Profile (skills, headline, experience, education, languages)
   * PATCH /api/v1/users/me/job-seeker-profile
   */
  async updateJobSeekerProfile(
    payload: Partial<JobSeekerProfileData>
  ): Promise<JobSeekerProfileData> {
    const response = await authClient.patch<UpdateJobSeekerProfileResponse>(
      "/users/me/job-seeker-profile",
      payload
    );
    return response.data?.data?.profile;
  },

  /**
   * Update Employer Profile (companyName, description, industry, companySize, website, location)
   * PATCH /api/v1/users/me/employer-profile
   */
  async updateEmployerProfile(
    payload: Partial<EmployerProfileData>
  ): Promise<EmployerProfileData> {
    const response = await authClient.patch<UpdateEmployerProfileResponse>(
      "/users/me/employer-profile",
      payload
    );
    return response.data?.data?.profile;
  },

  /**
   * Get public profile by user ID
   * GET /api/v1/users/:userId
   */
  async getPublicProfile(userId: string): Promise<PublicProfileData> {
    const response = await authClient.get<{
      statusCode: number;
      data: { profile: PublicProfileData };
    }>(
      `/users/${userId}`
    );
    return response.data?.data?.profile;
  },

  /**
   * Delete current user profile
   * DELETE /api/v1/users/me/profile
   */
  async deleteMyProfile(): Promise<{ message: string }> {
    const response = await authClient.delete<{ statusCode: number; message: string }>(
      "/users/me/profile"
    );
    return { message: response.data?.message || "Profile deleted successfully." };
  },
};

/**
 * Utility to convert human-readable years string (e.g. "2024 – Present", "2020 - 2024", "2023")
 * into valid ISO dates for database storage.
 */
export function parseYearsToDates(yearsStr?: string): {
  startDate: string;
  endDate: string | null;
  current: boolean;
} {
  if (!yearsStr || !yearsStr.trim()) {
    return {
      startDate: new Date().toISOString(),
      endDate: null,
      current: true,
    };
  }

  const parts = yearsStr.split(/[–\-—to]/i).map((s) => s.trim()).filter(Boolean);
  const startYear = parseInt(parts[0], 10);
  const startDate = !isNaN(startYear) && startYear > 1950 && startYear < 2100
    ? new Date(startYear, 0, 1).toISOString()
    : new Date().toISOString();

  let endDate: string | null = null;
  let current = true;

  if (parts.length > 1) {
    const endStr = parts[1].toLowerCase();
    if (endStr.includes("present") || endStr.includes("current") || endStr.includes("now")) {
      current = true;
      endDate = null;
    } else {
      const endYear = parseInt(parts[1], 10);
      if (!isNaN(endYear) && endYear > 1950 && endYear < 2100) {
        endDate = new Date(endYear, 11, 31).toISOString();
        current = false;
      }
    }
  }

  return { startDate, endDate, current };
}

export default userApi;
