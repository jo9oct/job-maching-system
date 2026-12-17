import { Router } from 'express';
import passport from 'passport';

import authController from '../controllers/auth.controller.js';
import googleAuthController from '../controllers/google-auth.controller.js';
import userController from '../controllers/user.controller.js';
import authMiddleware, { optionalAuth } from '../middleware/auth.middleware.js';
import {
  authRateLimiter,
  passwordRateLimiter,
} from '../middleware/rateLimit.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';
import authValidator from '../validators/auth.validator.js';
import userValidator from '../validators/user.validator.js';
import asyncHandler from '../utils/asyncHandler.js';
import env from '../config/env.js';

const router = Router();

// Register
router.post(
  '/register',
  authRateLimiter,
  validationMiddleware(authValidator.registerSchema),
  authController.AuthRegister
);

// Verify Email
router.post(
  '/verify',
  validationMiddleware(authValidator.verifySchema),
  authController.VerifyAuth
);
router.post(
  '/verify-email',
  validationMiddleware(authValidator.verifySchema),
  authController.VerifyAuth
);

// Login
router.post(
  '/login',
  authRateLimiter,
  validationMiddleware(authValidator.loginSchema),
  authController.AuthLogin
);

router.patch(
  '/select-role',
  authMiddleware,
  validationMiddleware(authValidator.selectRoleSchema),
  authController.SelectRole
);

// Current authenticated user (check-auth & me)
router.get(
  '/check-auth',
  authMiddleware,
  authController.checkAuth
);
router.get(
  '/me',
  authMiddleware,
  authController.checkAuth
);

// Full user profile with role details
router.get(
  '/profile',
  authMiddleware,
  asyncHandler(userController.getMyProfile)
);
router.get(
  '/me/profile',
  authMiddleware,
  asyncHandler(userController.getMyProfile)
);

// Logout
router.post(
  '/logout',
  authMiddleware,
  authController.Logout
);

// Remove / Delete Account
router.delete(
  '/remove-account',
  authMiddleware,
  authController.deleteAccount
);

// Resend verification code (works authenticated or with email in body)
router.post(
  '/resend-verification-code',
  optionalAuth,
  authController.resendVerificationEmail
);

// Forgot Password
router.post(
  '/forget-password',
  passwordRateLimiter,
  validationMiddleware(authValidator.forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  '/forgot-password',
  passwordRateLimiter,
  validationMiddleware(authValidator.forgotPasswordSchema),
  authController.forgotPassword
);

// Reset Password
router.post(
  '/reset-password/:token',
  passwordRateLimiter,
  validationMiddleware(authValidator.resetPasswordByParamSchema),
  authController.resetPassword
);
router.post(
  '/reset-password',
  passwordRateLimiter,
  validationMiddleware(authValidator.resetPasswordSchema),
  authController.resetPassword
);

// Change Password
router.post(
  '/change-password',
  authMiddleware,
  passwordRateLimiter,
  validationMiddleware(authValidator.changePasswordSchema),
  authController.changePassword
);
router.post(
  '/change-password/:_id',
  authMiddleware,
  passwordRateLimiter,
  validationMiddleware(authValidator.changePasswordSchema),
  authController.changePassword
);

// Update Profile (basic fields)
router.put(
  '/update-profile',
  authMiddleware,
  authController.updateProfile
);
router.patch(
  '/update-profile',
  authMiddleware,
  authController.updateProfile
);
router.put(
  '/update-profile/:_id',
  authMiddleware,
  authController.updateProfile
);
router.patch(
  '/update-profile/:_id',
  authMiddleware,
  authController.updateProfile
);

// Update Job Seeker Profile (both PATCH and PUT)
router.patch(
  '/job-seeker-profile',
  authMiddleware,
  validationMiddleware(userValidator.jobSeekerProfileSchema),
  asyncHandler(userController.updateJobSeekerProfile)
);
router.put(
  '/job-seeker-profile',
  authMiddleware,
  validationMiddleware(userValidator.jobSeekerProfileSchema),
  asyncHandler(userController.updateJobSeekerProfile)
);
router.patch(
  '/me/job-seeker-profile',
  authMiddleware,
  validationMiddleware(userValidator.jobSeekerProfileSchema),
  asyncHandler(userController.updateJobSeekerProfile)
);
router.put(
  '/me/job-seeker-profile',
  authMiddleware,
  validationMiddleware(userValidator.jobSeekerProfileSchema),
  asyncHandler(userController.updateJobSeekerProfile)
);

// Update Employer Profile (both PATCH and PUT)
router.patch(
  '/employer-profile',
  authMiddleware,
  validationMiddleware(userValidator.employerProfileSchema),
  asyncHandler(userController.updateEmployerProfile)
);
router.put(
  '/employer-profile',
  authMiddleware,
  validationMiddleware(userValidator.employerProfileSchema),
  asyncHandler(userController.updateEmployerProfile)
);
router.patch(
  '/me/employer-profile',
  authMiddleware,
  validationMiddleware(userValidator.employerProfileSchema),
  asyncHandler(userController.updateEmployerProfile)
);
router.put(
  '/me/employer-profile',
  authMiddleware,
  validationMiddleware(userValidator.employerProfileSchema),
  asyncHandler(userController.updateEmployerProfile)
);

// Admin user management (from ZIP)
router.get(
  '/get-all-user',
  authMiddleware,
  authController.getAllUser
);
router.put(
  '/update-user/:_id',
  authMiddleware,
  validationMiddleware(authValidator.updateUserSchema),
  authController.updateUser
);
router.delete(
  '/delete-user/:_id',
  authMiddleware,
  authController.deleteUser
);

// Google OAuth
router.get('/google', (req, res, next) => {
  if (!env.google.clientId || !env.google.clientSecret) {
    return res.status(503).json({
      success: false,
      message: 'Google authentication is not configured.',
    });
  }
  return passport.authenticate('google', { scope: ['email', 'profile'] })(req, res, next);
});

router.get(
  '/google/callback',
  (req, res, next) => {
    if (!env.google.clientId || !env.google.clientSecret) {
      return res.redirect('/api/v1/auth/fail');
    }
    return passport.authenticate('google', {
      session: false,
      failureRedirect: '/api/v1/auth/fail',
    })(req, res, next);
  },
  googleAuthController.googleCallback
);

router.get('/google/profile', authMiddleware, googleAuthController.Profile);
router.get('/fail', googleAuthController.fail);

export default router;
