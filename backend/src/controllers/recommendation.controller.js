import recommendationService from '../services/recommendation.service.js';
import aiFeaturesService from '../services/aiFeatures.service.js';
import resumeScreeningService from '../services/resumeScreening.service.js';
import { successResponse } from '../utils/response.js';

export const getAIFeatures = async (req, res) => {
  const settings = await aiFeaturesService.getSettings();
  return successResponse(res, {
    statusCode: 200,
    message: 'AI feature settings retrieved successfully.',
    data: settings,
  });
};

export const screenApplicationResume = async (req, res) => {
  const result = await resumeScreeningService.screenApplication({
    applicationId: req.body.applicationId,
    employerId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Resume screening completed.',
    data: result,
  });
};

export const getJobMatches = async (req, res) => {
  const result = await recommendationService.getJobMatches({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
    skills: req.query.skills,
    experienceLevel: req.query.experienceLevel,
    workMode: req.query.workMode,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Job matches generated successfully.',
    data: result.matches,
    meta: result.meta,
  });
};

export const getJobMatch = async (req, res) => {
  const result = await recommendationService.getJobMatch({
    userId: req.user._id,
    jobId: req.params.jobId,
    skills: req.query.skills,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Job match generated successfully.',
    data: result.match,
  });
};

export const tailorForJob = async (req, res) => {
  const result = await recommendationService.tailorForJob({
    userId: req.user._id,
    jobId: req.params.jobId,
    mode: req.body?.mode || 'resume',
    skills: req.body?.skills,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Tailored job guidance generated successfully.',
    data: result,
  });
};

export const askAboutJob = async (req, res) => {
  const result = await recommendationService.askAboutJob({
    userId: req.user?._id || null,
    jobId: req.params.jobId,
    question: req.body.question,
    history: req.body.history,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'AI answer generated successfully.',
    data: result,
  });
};

export const generateRecommendations = async (req, res) => {
  const limit = req.query.limit || req.body?.limit || 10;
  const skills = req.query.skills || req.body?.skills;

  const result = await recommendationService.generateRecommendations({
    userId: req.user._id,
    limit: Number(limit),
    skills,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Recommendations generated successfully.',
    data: result.recommendations,
  });
};

export const getMyRecommendations = async (req, res) => {
  const result = await recommendationService.getMyRecommendations({
    userId: req.user._id,
    page: req.query.page,
    limit: req.query.limit,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Recommendations retrieved successfully.',
    data: result.recommendations,
    meta: result.meta,
  });
};

export const getLatestRecommendations = async (req, res) => {
  const result = await recommendationService.getLatestRecommendations({
    userId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Latest recommendation retrieved successfully.',
    data: result.recommendation,
  });
};

export const rankCandidates = async (req, res) => {
  const result = await recommendationService.rankCandidates({
    jobId: req.body.jobId,
    candidateIds: req.body.candidateIds,
    employerId: req.user._id,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Candidates ranked successfully.',
    data: result.ranking,
  });
};

export const getCandidateRecommendations = async (req, res) => {
  const limit = req.query.limit ? Number(req.query.limit) : 20;

  const result = await recommendationService.rankCandidates({
    jobId: req.params.jobId,
    employerId: req.user._id,
    limit,
    scope: req.query.scope,
  });

  return successResponse(res, {
    statusCode: 200,
    message: 'Candidate recommendations generated successfully.',
    data: result.ranking,
  });
};

export default {
  getAIFeatures,
  screenApplicationResume,
  getJobMatches,
  getJobMatch,
  tailorForJob,
  askAboutJob,
  generateRecommendations,
  getMyRecommendations,
  getLatestRecommendations,
  rankCandidates,
  getCandidateRecommendations,
};
