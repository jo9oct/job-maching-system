import { Router } from 'express';

import contactController from '../controllers/contact.controller.js';
import { contactRateLimiter } from '../middleware/rateLimit.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import { sendContactMessageSchema } from '../validators/contact.validator.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

router.post(
  '/',
  contactRateLimiter,
  validationMiddleware(sendContactMessageSchema),
  asyncHandler(contactController.sendContactMessage),
);

export default router;
