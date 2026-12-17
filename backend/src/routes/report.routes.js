import express from 'express';

import {
  createReport,
  getReport,
  listMyReports,
  listReports,
  updateReport,
  startReview,
  resolveReport,
  rejectReport,
  dismissReport,
  deleteReport,
} from '../controllers/report.controller.js';

import authMiddleware from '../middleware/auth.middleware.js';
import roleMiddleware from '../middleware/role.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';

import {
  createReportSchema,
  updateReportSchema,
  reportIdParamsSchema,
  reportListQuerySchema,
} from '../validators/report.validator.js';

const router = express.Router();

router.use(authMiddleware);

// Create a report
router.post(
  '/',
  validationMiddleware(
    createReportSchema,
    'body',
  ),
  createReport,
);

// Get current user's submitted reports
router.get(
  '/mine',
  validationMiddleware(
    reportListQuerySchema,
    'query',
  ),
  listMyReports,
);

// List all reports (admins see all, non-admins default to their reports)
router.get(
  '/',
  validationMiddleware(
    reportListQuerySchema,
    'query',
  ),
  listReports,
);

// Get single report by ID
router.get(
  '/:id',
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  getReport,
);

// Update a report (PATCH or PUT)
router.patch(
  '/:id',
  roleMiddleware('admin'),
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  validationMiddleware(
    updateReportSchema,
    'body',
  ),
  updateReport,
);

router.put(
  '/:id',
  roleMiddleware('admin'),
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  validationMiddleware(
    updateReportSchema,
    'body',
  ),
  updateReport,
);

// Delete pending report
router.delete(
  '/:id',
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  deleteReport,
);

// Administrative / moderation workflow actions
router.post(
  '/:id/review',
  roleMiddleware('admin'),
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  startReview,
);

router.post(
  '/:id/resolve',
  roleMiddleware('admin'),
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  resolveReport,
);

router.post(
  '/:id/reject',
  roleMiddleware('admin'),
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  rejectReport,
);

router.post(
  '/:id/dismiss',
  roleMiddleware('admin'),
  validationMiddleware(
    reportIdParamsSchema,
    'params',
  ),
  dismissReport,
);

export default router;
