import { Router } from 'express';

import recommendationController from '../controllers/recommendation.controller.js';
import authMiddleware, { optionalAuth } from '../middleware/auth.middleware.js';
import requireRole from '../middleware/role.middleware.js';
import { aiRateLimiter } from '../middleware/rateLimit.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';

import recommendationValidator, {
  jobIdParamSchema,
  generateRecommendationSchema,
  candidateRankingSchema,
  tailorForJobSchema,
  askAboutJobSchema,
  jobMatchQuerySchema,
  candidateRecommendationQuerySchema,
  resumeScreeningSchema,
} from '../validators/recommendation.validator.js';

const router = Router();

// Ask AI a question about a specific job (works for authenticated users and guests)
router.post(
  '/matches/:jobId/ask',
  optionalAuth,
  aiRateLimiter,
  validationMiddleware(jobIdParamSchema, 'params'),
  validationMiddleware(askAboutJobSchema, 'body'),
  asyncHandler(recommendationController.askAboutJob),
);

router.use(authMiddleware);

router.get(
  '/features',
  asyncHandler(recommendationController.getAIFeatures),
);

router.post(
  '/screen-resume',
  requireRole('employer'),
  aiRateLimiter,
  validationMiddleware(resumeScreeningSchema),
  asyncHandler(recommendationController.screenApplicationResume),
);

// 1. Get current user's saved recommendations (paginated)
router.get(
  '/',
  validationMiddleware(
    recommendationValidator.recommendationQuerySchema,
    'query',
  ),
  asyncHandler(recommendationController.getMyRecommendations),
);

// 2. Get latest recommendation
router.get(
  '/latest',
  asyncHandler(recommendationController.getLatestRecommendations),
);

// 3. Real-time job matches for current job seeker (can pass ?skills=Node,React&workMode=remote)
router.get(
  '/matches',
  validationMiddleware(jobMatchQuerySchema, 'query'),
  asyncHandler(recommendationController.getJobMatches),
);

// 4. Real-time match for a specific job
router.get(
  '/matches/:jobId',
  validationMiddleware(jobIdParamSchema, 'params'),
  asyncHandler(recommendationController.getJobMatch),
);

// 4b. Tailor resume summary / cover / stand-out tips for a specific job
router.post(
  '/matches/:jobId/tailor',
  validationMiddleware(jobIdParamSchema, 'params'),
  validationMiddleware(tailorForJobSchema, 'body'),
  asyncHandler(recommendationController.tailorForJob),
);

// 5. Generate and persist new recommendations for job seeker
router.post(
  '/',
  aiRateLimiter,
  validationMiddleware(generateRecommendationSchema),
  asyncHandler(recommendationController.generateRecommendations),
);

router.post(
  '/generate',
  aiRateLimiter,
  validationMiddleware(generateRecommendationSchema),
  asyncHandler(recommendationController.generateRecommendations),
);

// 6. Rank candidates for an employer's job (POST with specific candidateIds or auto-discovering)
router.post(
  '/rank-candidates',
  requireRole('employer'),
  aiRateLimiter,
  validationMiddleware(candidateRankingSchema),
  asyncHandler(recommendationController.rankCandidates),
);

// 7. Generate candidate recommendations for an employer's job (GET auto-discovery)
router.get(
  '/candidates/:jobId',
  requireRole('employer'),
  validationMiddleware(jobIdParamSchema, 'params'),
  validationMiddleware(candidateRecommendationQuerySchema, 'query'),
  asyncHandler(recommendationController.getCandidateRecommendations),
);

export default router;
