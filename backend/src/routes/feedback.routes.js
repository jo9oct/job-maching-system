import { Router } from 'express';

import feedbackController from '../controllers/feedback.controller.js';
import authMiddleware, { optionalAuth } from '../middleware/auth.middleware.js';
import roleMiddleware from '../middleware/role.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import { feedbackRateLimiter } from '../middleware/rateLimit.middleware.js';
import {
  feedbackIdParamsSchema,
  feedbackListQuerySchema,
  submitFeedbackSchema,
  updateFeedbackSchema,
} from '../validators/feedback.validator.js';

const router = Router();

router.post(
  '/',
  feedbackRateLimiter,
  optionalAuth,
  validationMiddleware(submitFeedbackSchema),
  feedbackController.submitFeedback,
);

router.get(
  '/mine',
  authMiddleware,
  validationMiddleware(feedbackListQuerySchema, 'query'),
  feedbackController.listMine,
);

router.get(
  '/admin',
  authMiddleware,
  roleMiddleware('admin'),
  validationMiddleware(feedbackListQuerySchema, 'query'),
  feedbackController.listAll,
);

router.patch(
  '/admin/:feedbackId',
  authMiddleware,
  roleMiddleware('admin'),
  validationMiddleware(feedbackIdParamsSchema, 'params'),
  validationMiddleware(updateFeedbackSchema),
  feedbackController.updateAsAdmin,
);

export default router;
