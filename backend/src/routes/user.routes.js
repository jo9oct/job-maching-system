import express from 'express';

import authenticate from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import asyncHandler from '../utils/asyncHandler.js';

import userValidator from '../validators/user.validator.js';
import userController from '../controllers/user.controller.js';

const router = express.Router();

// Get current user's profile
router.get(
  '/me',
  authenticate,
  asyncHandler(userController.getMyProfile),
);

router.get(
  '/me/profile-views',
  authenticate,
  asyncHandler(userController.getMyProfileViews),
);

// Update current user's basic information (both PATCH and PUT)
router.patch(
  '/me',
  authenticate,
  validationMiddleware(userValidator.updateUserSchema),
  asyncHandler(userController.updateUser),
);
router.put(
  '/me',
  authenticate,
  validationMiddleware(userValidator.updateUserSchema),
  asyncHandler(userController.updateUser),
);

// Update job seeker profile (both PATCH and PUT)
router.patch(
  '/me/job-seeker-profile',
  authenticate,
  validationMiddleware(userValidator.jobSeekerProfileSchema),
  asyncHandler(userController.updateJobSeekerProfile),
);
router.put(
  '/me/job-seeker-profile',
  authenticate,
  validationMiddleware(userValidator.jobSeekerProfileSchema),
  asyncHandler(userController.updateJobSeekerProfile),
);

// Update employer profile (both PATCH and PUT)
router.patch(
  '/me/employer-profile',
  authenticate,
  validationMiddleware(userValidator.employerProfileSchema),
  asyncHandler(userController.updateEmployerProfile),
);
router.put(
  '/me/employer-profile',
  authenticate,
  validationMiddleware(userValidator.employerProfileSchema),
  asyncHandler(userController.updateEmployerProfile),
);

// Delete current user's profile
router.delete(
  '/me/profile',
  authenticate,
  asyncHandler(userController.deleteMyProfile),
);

// Get public user profile
router.get(
  '/:userId',
  authenticate,
  validationMiddleware(userValidator.userIdParamsSchema, 'params'),
  asyncHandler(userController.getPublicProfile),
);

export default router;
