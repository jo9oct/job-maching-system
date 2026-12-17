import express from 'express';

import {
  listAuditLogs,
  listMyAuditLogs,
  getAuditLog,
  createAuditLog,
  deleteAuditLog,
  getAuditLogStats,
} from '../controllers/auditLog.controller.js';

import authMiddleware from '../middleware/auth.middleware.js';
import roleMiddleware from '../middleware/role.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';

import {
  auditLogQuerySchema,
  auditLogIdParamsSchema,
  createAuditLogSchema,
} from '../validators/auditLog.validator.js';

const router = express.Router();

// Require authentication for all audit log routes
router.use(authMiddleware);

// 1. Current user's own audit logs
router.get(
  '/mine',
  validationMiddleware(auditLogQuerySchema, 'query'),
  listMyAuditLogs,
);

// 2. Audit log statistics (Admin only)
router.get(
  '/stats',
  roleMiddleware('admin'),
  getAuditLogStats,
);

// 3. Record an audit log entry
router.post(
  '/',
  validationMiddleware(createAuditLogSchema, 'body'),
  createAuditLog,
);

// 4. Get specific audit log by ID (Owner or Admin)
router.get(
  '/:id',
  validationMiddleware(auditLogIdParamsSchema, 'params'),
  getAuditLog,
);

// 5. List all audit logs across the platform (Admin only)
router.get(
  '/',
  roleMiddleware('admin'),
  validationMiddleware(auditLogQuerySchema, 'query'),
  listAuditLogs,
);

// 6. Delete an audit log entry (Admin only)
router.delete(
  '/:id',
  roleMiddleware('admin'),
  validationMiddleware(auditLogIdParamsSchema, 'params'),
  deleteAuditLog,
);

export default router;
