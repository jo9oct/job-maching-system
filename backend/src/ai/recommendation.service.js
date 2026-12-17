import jobSeekerProfileRepository from '../repositories/jobSeekerProfile.repository.js';
import jobRepository from '../repositories/job.repository.js';

import openaiService from './openai.service.js';
import {
  normalizeStringArray,
  normalizeText,
  clampNumber,
} from './ai.utils.js';

const MAX_JOBS = 50;
const MAX_SKILLS = 50;
const MAX_DESCRIPTION_LENGTH = 12000;

const buildCandidateProfile = (profile) => ({
  skills: normalizeStringArray(profile?.skills).slice(0, MAX_SKILLS),
  experience: normalizeText(profile?.experience),
  education: normalizeText(profile?.education),
  summary: normalizeText(profile?.summary),
});

const buildJobData = (job) => ({
  jobId: job._id.toString(),
  title: normalizeText(job.title),
  description: normalizeText(job.description).slice(
    0,
    MAX_DESCRIPTION_LENGTH
  ),
  skills: normalizeStringArray(job.skills).slice(0, MAX_SKILLS),
  location: normalizeText(job.location),
  employmentType: normalizeText(job.employmentType),
  workMode: normalizeText(job.workMode),
  experienceLevel: normalizeText(job.experienceLevel),
});

const generateRecommendations = async ({
  userId,
  limit = 10,
} = {}) => {
  if (!userId) {
    const error = new Error('User ID is required.');
    error.statusCode = 400;
    error.isOperational = true;
    throw error;
  }

  const profile = await jobSeekerProfileRepository.findByUser(userId);

  if (!profile) {
    const error = new Error(
      'Job seeker profile is required before generating recommendations.'
    );
    error.statusCode = 404;
    error.isOperational = true;
    throw error;
  }

  const jobs = await jobRepository.findOpenJobs({
    limit: MAX_JOBS,
  });

  if (!jobs.length) {
    return {
      recommendations: [],
    };
  }

  const candidateProfile = buildCandidateProfile(profile);

  const jobsForAI = jobs.map(buildJobData);

  const result = await openaiService.generateRecommendation({
    candidateProfile,
    jobs: jobsForAI,
  });

  const recommendations = Array.isArray(result?.recommendations)
    ? result.recommendations
    : [];

  const jobIds = new Set(
    jobs.map((job) => job._id.toString())
  );

  return {
    recommendations: recommendations
      .filter(
        (item) =>
          item &&
          jobIds.has(String(item.jobId))
      )
      .slice(0, Math.max(1, Math.min(Number(limit) || 10, 20)))
      .map((item) => ({
        ...item,
        score: clampNumber(
          Number(item.score) || 0,
          0,
          100
        ),
      })),
  };
};

export default {
  generateRecommendations,
};