import express from 'express';
import Joi from 'joi';

import {
  getDashboard,
  listUsers,
  getUser,
  updateUserStatus,
  updateUserRole,
  listJobs,
  listMediaPosts,
  setMediaPostRemoved,
  setMediaPostBlocked,
  decideMediaPostReview,
  getJob,
  updateJobStatus,
  setJobBlocked,
  decideJobReview,
  decideJobApproval,
  listReports,
  getReport,
  updateReport,
  activateAdvertisement,
  rejectAdvertisement,
  listAuditLogs,
  createSystemSetting,
  listSystemSettings,
  getSystemSetting,
  updateSystemSetting,
  upsertSystemSetting,
  deleteSystemSetting,
  listAdvertisements,
  rescheduleAdvertisement,
  listAdvertisementSchedule,
} from '../controllers/admin.controller.js';
import {
  listReportCases,
  getReportCase,
  moderateReportCase,
} from '../controllers/report.controller.js';

import authMiddleware from '../middleware/auth.middleware.js';
import roleMiddleware from '../middleware/role.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';

import {
  updateUserStatusSchema,
  updateUserRoleSchema,
  adminIdParamsSchema,
  adminPaginationSchema,
  systemSettingSchema,
  updateSystemSettingSchema,
} from '../validators/admin.validator.js';
import {
  advertisementScheduleSchema,
  advertisementScheduleQuerySchema,
} from '../validators/advertisement.validator.js';

import {
  reportListQuerySchema,
  reportCaseListQuerySchema,
  reportCaseParamsSchema,
  moderateReportCaseSchema,
  reportIdParamsSchema,
  updateReportSchema,
} from '../validators/report.validator.js';

import { auditLogQuerySchema } from '../validators/auditLog.validator.js';
import advertisementPricingController from '../controllers/advertisementPricing.controller.js';
import platformAdvertisementController from '../controllers/platformAdvertisement.controller.js';
import {
  advertisementPricingSchema,
  createPlatformAdvertisementSchema,
  updatePlatformAdvertisementSchema,
  platformAdvertisementParamsSchema,
  listPlatformAdvertisementsSchema,
} from '../validators/platformAdvertisement.validator.js';

const router = express.Router();

// Authentication and admin authorization
router.use(authMiddleware);
router.use(roleMiddleware('admin'));

// 1. Admin dashboard
router.get(
  '/dashboard',
  getDashboard,
);

// 2. User management
router.get(
  '/users',
  validationMiddleware(adminPaginationSchema, 'query'),
  listUsers,
);

router.get(
  '/users/:id',
  validationMiddleware(adminIdParamsSchema, 'params'),
  getUser,
);

router.patch(
  '/users/:id/status',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(updateUserStatusSchema, 'body'),
  updateUserStatus,
);
router.put(
  '/users/:id/status',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(updateUserStatusSchema, 'body'),
  updateUserStatus,
);

router.patch(
  '/users/:id/role',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(updateUserRoleSchema, 'body'),
  updateUserRole,
);
router.put(
  '/users/:id/role',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(updateUserRoleSchema, 'body'),
  updateUserRole,
);

// 3. Job management
router.get(
  '/jobs',
  validationMiddleware(adminPaginationSchema, 'query'),
  listJobs,
);

router.get(
  '/jobs/:id',
  validationMiddleware(adminIdParamsSchema, 'params'),
  getJob,
);

router.patch(
  '/jobs/:id/status',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      status: Joi.string()
        .valid(
          'draft',
          'open',
          'closed',
          'filled',
          'archived',
        )
        .required(),
    }).unknown(false),
    'body',
  ),
  updateJobStatus,
);

router.patch(
  '/jobs/:id/block',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      blocked: Joi.boolean().required(),
      reason: Joi.string().trim().min(10).max(1000).when('blocked', {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional(),
      }),
    }).unknown(false),
    'body',
  ),
  setJobBlocked,
);
router.patch(
  '/jobs/:id/review',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      decision: Joi.string().valid('approve', 'reject').required(),
      decisionReason: Joi.string().trim().max(1000).allow('').optional(),
    }).unknown(false),
    'body',
  ),
  decideJobReview,
);
router.patch(
  '/jobs/:id/approval',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      decision: Joi.string().valid('approve', 'reject').required(),
      decisionReason: Joi.string().trim().max(1000).allow('').optional(),
    }).unknown(false),
    'body',
  ),
  decideJobApproval,
);
router.put(
  '/jobs/:id/status',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      status: Joi.string()
        .valid(
          'draft',
          'open',
          'closed',
          'filled',
          'archived',
        )
        .required(),
    }).unknown(false),
    'body',
  ),
  updateJobStatus,
);

// 3a. Media post moderation
router.get(
  '/media/posts',
  validationMiddleware(adminPaginationSchema, 'query'),
  listMediaPosts,
);

router.patch(
  '/media/posts/:id/moderation',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      removed: Joi.boolean().required(),
      reason: Joi.string().trim().min(10).max(1000).when('removed', {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional().allow(''),
      }),
    }).unknown(false),
    'body',
  ),
  setMediaPostRemoved,
);

router.patch(
  '/media/posts/:id/block',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      blocked: Joi.boolean().required(),
      reason: Joi.string().trim().min(10).max(1000).when('blocked', {
        is: true,
        then: Joi.required(),
        otherwise: Joi.optional().allow(''),
      }),
    }).unknown(false),
    'body',
  ),
  setMediaPostBlocked,
);

router.patch(
  '/media/posts/:id/review',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(
    Joi.object({
      decision: Joi.string().valid('approve', 'reject').required(),
      decisionReason: Joi.string().trim().max(1000).allow('').optional(),
    }).unknown(false),
    'body',
  ),
  decideMediaPostReview,
);

// 4. Report management
router.get(
  '/reports/cases',
  validationMiddleware(reportCaseListQuerySchema, 'query'),
  listReportCases,
);

router.get(
  '/reports/cases/:targetType/:targetId',
  validationMiddleware(reportCaseParamsSchema, 'params'),
  validationMiddleware(reportCaseListQuerySchema, 'query'),
  getReportCase,
);

router.patch(
  '/reports/cases/:targetType/:targetId',
  validationMiddleware(reportCaseParamsSchema, 'params'),
  validationMiddleware(moderateReportCaseSchema, 'body'),
  moderateReportCase,
);

router.get(
  '/reports',
  validationMiddleware(reportListQuerySchema, 'query'),
  listReports,
);

router.get(
  '/reports/:id',
  validationMiddleware(reportIdParamsSchema, 'params'),
  getReport,
);

router.patch(
  '/reports/:id',
  validationMiddleware(reportIdParamsSchema, 'params'),
  validationMiddleware(updateReportSchema, 'body'),
  updateReport,
);
router.put(
  '/reports/:id',
  validationMiddleware(reportIdParamsSchema, 'params'),
  validationMiddleware(updateReportSchema, 'body'),
  updateReport,
);

// 5. Advertisement management
router.get(
  '/advertisements/pricing',
  advertisementPricingController.getAdminPricing,
);
router.put(
  '/advertisements/pricing',
  validationMiddleware(advertisementPricingSchema, 'body'),
  advertisementPricingController.saveAdminPricing,
);
router.get(
  '/advertisements',
  validationMiddleware(adminPaginationSchema, 'query'),
  listAdvertisements,
);
router.get(
  '/advertisements/schedule',
  validationMiddleware(advertisementScheduleQuerySchema, 'query'),
  listAdvertisementSchedule,
);
router.patch(
  '/advertisements/:id/schedule',
  validationMiddleware(adminIdParamsSchema, 'params'),
  validationMiddleware(advertisementScheduleSchema, 'body'),
  rescheduleAdvertisement,
);
router.get(
  '/platform-advertisements',
  validationMiddleware(listPlatformAdvertisementsSchema, 'query'),
  platformAdvertisementController.listPlatformAdvertisements,
);
router.post(
  '/platform-advertisements',
  validationMiddleware(createPlatformAdvertisementSchema, 'body'),
  platformAdvertisementController.createPlatformAdvertisement,
);
router.patch(
  '/platform-advertisements/:id',
  validationMiddleware(platformAdvertisementParamsSchema, 'params'),
  validationMiddleware(updatePlatformAdvertisementSchema, 'body'),
  platformAdvertisementController.updatePlatformAdvertisement,
);
router.delete(
  '/platform-advertisements/:id',
  validationMiddleware(platformAdvertisementParamsSchema, 'params'),
  platformAdvertisementController.deletePlatformAdvertisement,
);

router.post(
  '/advertisements/:id/activate',
  validationMiddleware(adminIdParamsSchema, 'params'),
  activateAdvertisement,
);

router.post(
  '/advertisements/:id/reject',
  validationMiddleware(adminIdParamsSchema, 'params'),
  rejectAdvertisement,
);

// 6. Audit logs
router.get(
  '/audit-logs',
  validationMiddleware(auditLogQuerySchema, 'query'),
  listAuditLogs,
);

// 7. System settings
router.post(
  '/settings',
  validationMiddleware(systemSettingSchema, 'body'),
  createSystemSetting,
);

router.get(
  '/settings',
  validationMiddleware(adminPaginationSchema, 'query'),
  listSystemSettings,
);

router.get(
  '/settings/:key',
  getSystemSetting,
);

router.patch(
  '/settings/:key',
  validationMiddleware(updateSystemSettingSchema, 'body'),
  updateSystemSetting,
);
router.put(
  '/settings/:key',
  validationMiddleware(updateSystemSettingSchema, 'body'),
  upsertSystemSetting,
);

router.delete(
  '/settings/:key',
  deleteSystemSetting,
);

export default router;
