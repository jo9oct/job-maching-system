import express from 'express';

import authenticate from '../middleware/auth.middleware.js';
import requireRole from '../middleware/role.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';

import {
  createJobSchema,
  updateJobSchema,
  jobSearchSchema,
  myJobsQuerySchema,
  jobIdParamSchema,
  jobReviewRequestSchema,
  changeJobStatusSchema,
} from '../validators/job.validator.js';

import {
  createJob,
  getJob,
  searchJobs,
  listMyJobs,
  createReviewRequest,
  updateJob,
  deleteJob,
  changeJobStatus,
} from '../controllers/job.controller.js';

import { getEmployerApplications } from '../controllers/application.controller.js';

const router = express.Router();

router.get(
  '/',
  validationMiddleware(jobSearchSchema, 'query'),
  asyncHandler(searchJobs),
);

router.get(
  '/mine',
  authenticate,
  requireRole('employer'),
  validationMiddleware(myJobsQuerySchema, 'query'),
  asyncHandler(listMyJobs),
);

router.post(
  '/:jobId/review-request',
  authenticate,
  requireRole('employer'),
  validationMiddleware(jobIdParamSchema, 'params'),
  validationMiddleware(jobReviewRequestSchema),
  asyncHandler(createReviewRequest),
);

router.get(
  '/:jobId',
  validationMiddleware(jobIdParamSchema, 'params'),
  asyncHandler(getJob),
);

router.get(
  '/:jobId/applications',
  authenticate,
  requireRole('employer'),
  validationMiddleware(jobIdParamSchema, 'params'),
  asyncHandler(getEmployerApplications),
);

router.post(
  '/',
  authenticate,
  requireRole('employer'),
  validationMiddleware(createJobSchema),
  asyncHandler(createJob),
);

router.patch(
  '/:jobId',
  authenticate,
  requireRole('employer'),
  validationMiddleware(jobIdParamSchema, 'params'),
  validationMiddleware(updateJobSchema),
  asyncHandler(updateJob),
);

router.delete(
  '/:jobId',
  authenticate,
  requireRole('employer'),
  validationMiddleware(jobIdParamSchema, 'params'),
  asyncHandler(deleteJob),
);

router.patch(
  '/:jobId/status',
  authenticate,
  requireRole('employer'),
  validationMiddleware(jobIdParamSchema, 'params'),
  validationMiddleware(changeJobStatusSchema),
  asyncHandler(changeJobStatus),
);

export default router;
