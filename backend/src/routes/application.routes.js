import express from 'express';

import authenticate from '../middleware/auth.middleware.js';
import requireRole from '../middleware/role.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';

import {
  createApplicationSchema,
  updateApplicationStatusSchema,
  applicationSearchSchema,
  applicationIdParamSchema,
  jobIdParamSchema,
} from '../validators/application.validator.js';

import {
  createApplication,
  getApplication,
  getMyApplications,
  getEmployerApplications,
  updateApplicationStatus,
  withdrawApplication,
} from '../controllers/application.controller.js';

const router = express.Router();

router.use(authenticate);

// Get current job seeker's applications
router.get(
  '/my',
  requireRole('job_seeker'),
  validationMiddleware(applicationSearchSchema, 'query'),
  asyncHandler(getMyApplications),
);

// Get applications received by employer
router.get(
  '/received',
  requireRole('employer'),
  validationMiddleware(applicationSearchSchema, 'query'),
  asyncHandler(getEmployerApplications),
);

// Get a specific application
router.get(
  '/:applicationId',
  validationMiddleware(applicationIdParamSchema, 'params'),
  asyncHandler(getApplication),
);

// Submit a job application
router.post(
  '/jobs/:jobId',
  requireRole('job_seeker'),
  validationMiddleware(jobIdParamSchema, 'params'),
  validationMiddleware(createApplicationSchema),
  asyncHandler(createApplication),
);

// Update application status
router.patch(
  '/:applicationId/status',
  requireRole('employer'),
  validationMiddleware(applicationIdParamSchema, 'params'),
  validationMiddleware(updateApplicationStatusSchema),
  asyncHandler(updateApplicationStatus),
);

// Withdraw application
router.patch(
  '/:applicationId/withdraw',
  requireRole('job_seeker'),
  validationMiddleware(applicationIdParamSchema, 'params'),
  asyncHandler(withdrawApplication),
);

export default router;
