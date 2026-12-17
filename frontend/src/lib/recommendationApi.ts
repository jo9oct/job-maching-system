import { authClient } from "./authApi";
import { backendJobToFrontend, type BackendJob } from "./jobApi";

export interface JobMatchItem {
  jobId: string;
  title: string;
  score: number;
  confidence: number;
  matchedSkills: string[];
  missingSkills: string[];
  matchingFactors: string[];
  gaps: string[];
  explanation: string;
  job?: BackendJob;
}

export interface TailorJobResult {
  mode: "resume" | "standout" | "cover";
  jobId: string;
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  title: string;
  summary: string;
  bulletSuggestions: string[];
  keywordsToInclude: string[];
  text: string;
  usedAi: boolean;
}

export interface CandidateRankingItem {
  candidateId: string;
  candidateName: string;
  score: number;
  matchedSkills: string[];
  missingSkills: string[];
  explanation: string;
  candidateAvatar?: string;
  candidateRole?: string;
}

export interface AIFeatureSettings {
  matchingThreshold: number;
  autoMatching: boolean;
  resumeScreening: boolean;
  postAssistant: boolean;
  autoModeration: boolean;
  providerEnabled: boolean;
}

export interface ResumeScreeningResult {
  score: number;
  confidence: number;
  matchedSkills: string[];
  missingSkills: string[];
  relevantExperience: string[];
  strengths: string[];
  gaps: string[];
  evidence: Array<{ requirement: string; evidence: string }>;
  recommendation: string;
}

export interface AIRecommendationDoc {
  _id: string;
  user: string;
  job?: string | {
    _id?: string;
    title?: string;
    company?: string;
    location?: string;
  };
  score: number;
  reason: string;
  matchedSkills: string[];
  missingSkills: string[];
  metadata?: {
    confidence?: number;
    matchingFactors?: string[];
    gaps?: string[];
  };
  model?: string;
  status: string;
  createdAt: string;
}

export const recommendationApi = {
  async getAIFeatures(): Promise<AIFeatureSettings> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: AIFeatureSettings;
    }>("/recommendations/features");
    return response.data.data;
  },

  async screenApplicationResume(applicationId: string): Promise<{
    applicationId: string;
    screening: ResumeScreeningResult;
  }> {
    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: { applicationId: string; screening: ResumeScreeningResult };
    }>("/recommendations/screen-resume", { applicationId });
    return response.data.data;
  },

  async generatePostAssistant(content: string): Promise<string> {
    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: { suggestion: string };
    }>("/posts/ai-assist", { content });
    return response.data.data.suggestion;
  },

  /**
   * Real-time job matches for current job seeker
   * GET /api/v1/recommendations/matches
   */
  async getJobMatches(params: {
    page?: number;
    limit?: number;
    skills?: string | string[];
    experienceLevel?: string;
    workMode?: string;
  } = {}): Promise<JobMatchItem[]> {
    const cleanParams: Record<string, unknown> = {};
    if (params.page) cleanParams.page = params.page;
    if (params.limit) cleanParams.limit = params.limit;
    if (params.experienceLevel) cleanParams.experienceLevel = params.experienceLevel;
    if (params.workMode) cleanParams.workMode = params.workMode;
    if (params.skills) {
      cleanParams.skills = Array.isArray(params.skills)
        ? params.skills.join(",")
        : params.skills;
    }

    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: JobMatchItem[];
    }>("/recommendations/matches", { params: cleanParams });

    return response.data?.data || [];
  },

  /**
   * Real-time match for a specific job
   * GET /api/v1/recommendations/matches/:jobId
   */
  async getJobMatch(
    jobId: string,
    params: { skills?: string | string[] } = {}
  ): Promise<JobMatchItem> {
    const cleanParams: Record<string, unknown> = {};
    if (params.skills) {
      cleanParams.skills = Array.isArray(params.skills)
        ? params.skills.join(",")
        : params.skills;
    }

    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: JobMatchItem;
    }>(`/recommendations/matches/${jobId}`, { params: cleanParams });

    return response.data?.data;
  },

  /**
   * Generate tailored resume summary, cover note, or stand-out tips for a specific job
   * POST /api/v1/recommendations/matches/:jobId/tailor
   */
  async tailorForJob(
    jobId: string,
    payload: { mode: "resume" | "standout" | "cover"; skills?: string[] }
  ): Promise<TailorJobResult> {
    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: TailorJobResult;
    }>(`/recommendations/matches/${jobId}/tailor`, payload);

    return response.data?.data;
  },

  /**
   * Ask AI a question about a specific job
   * POST /api/v1/recommendations/matches/:jobId/ask
   */
  async askAboutJob(
    jobId: string,
    payload: {
      question: string;
      history?: Array<{ role: "user" | "assistant"; content: string }>;
    }
  ): Promise<{ answer: string; usedAi: boolean }> {
    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: { answer: string; usedAi: boolean };
    }>(`/recommendations/matches/${jobId}/ask`, payload);

    return response.data?.data;
  },

  /**
   * Generate and persist new recommendations for job seeker
   * POST /api/v1/recommendations/generate
   */
  async generateRecommendations(payload: {
    limit?: number;
    skills?: string[];
  } = {}): Promise<AIRecommendationDoc[]> {
    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: AIRecommendationDoc[];
    }>("/recommendations/generate", payload);

    return response.data?.data || [];
  },

  /**
   * Get current user's saved recommendations (paginated)
   * GET /api/v1/recommendations
   */
  async getMyRecommendations(params: {
    page?: number;
    limit?: number;
    status?: string;
  } = {}): Promise<{
    recommendations: AIRecommendationDoc[];
    meta?: Record<string, unknown>;
  }> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: AIRecommendationDoc[];
      meta: Record<string, unknown>;
    }>("/recommendations", { params });

    return {
      recommendations: response.data?.data || [],
      meta: response.data?.meta,
    };
  },

  /**
   * Get latest recommendation document for current user
   * GET /api/v1/recommendations/latest
   */
  async getLatestRecommendations(): Promise<AIRecommendationDoc | null> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: AIRecommendationDoc;
    }>("/recommendations/latest");

    return response.data?.data || null;
  },

  /**
   * Generate candidate recommendations for an employer's job
   * GET /api/v1/recommendations/candidates/:jobId
   */
  async getCandidateRecommendations(
    jobId: string,
    limit: number = 20,
    scope: "all" | "applicants" = "all"
  ): Promise<CandidateRankingItem[]> {
    const response = await authClient.get<{
      statusCode: number;
      message: string;
      data: CandidateRankingItem[];
    }>(`/recommendations/candidates/${jobId}`, {
      params: { limit, scope },
    });

    return response.data?.data || [];
  },

  /**
   * Rank a specific list of candidates for an employer's job
   * POST /api/v1/recommendations/rank-candidates
   */
  async rankCandidates(
    jobId: string,
    candidateIds: string[]
  ): Promise<CandidateRankingItem[]> {
    const response = await authClient.post<{
      statusCode: number;
      message: string;
      data: CandidateRankingItem[];
    }>("/recommendations/rank-candidates", {
      jobId,
      candidateIds,
    });

    return response.data?.data || [];
  },
};

export default recommendationApi;
