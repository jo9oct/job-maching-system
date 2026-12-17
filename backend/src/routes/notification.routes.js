import express from 'express';

import notificationController from '../controllers/notification.controller.js';
import authMiddleware from '../middleware/auth.middleware.js';
import validationMiddleware from '../middleware/validation.middleware.js';

import notificationValidator from '../validators/notification.validator.js';

const router = express.Router();

router.use(authMiddleware);

// Get list of notifications with pagination & filter
router.get(
  '/',
  validationMiddleware(
    notificationValidator.notificationQuerySchema,
    'query',
  ),
  notificationController.getNotifications,
);

// Create a notification
router.post(
  '/',
  validationMiddleware(
    notificationValidator.createNotificationSchema,
    'body',
  ),
  notificationController.createNotification,
);

// Get unread notification count
router.get(
  '/unread-count',
  notificationController.getUnreadCount,
);

// Mark all notifications as read (supports PATCH and PUT)
router.patch(
  '/read-all',
  notificationController.markAllAsRead,
);
router.put(
  '/read-all',
  notificationController.markAllAsRead,
);

// Get single notification by ID
router.get(
  '/:notificationId',
  validationMiddleware(
    notificationValidator.notificationParamsSchema,
    'params',
  ),
  notificationController.getNotification,
);

// Mark single notification as read (supports PATCH and PUT on /:id/read, and PATCH on /:id)
router.patch(
  '/:notificationId/read',
  validationMiddleware(
    notificationValidator.notificationParamsSchema,
    'params',
  ),
  notificationController.markAsRead,
);
router.put(
  '/:notificationId/read',
  validationMiddleware(
    notificationValidator.notificationParamsSchema,
    'params',
  ),
  notificationController.markAsRead,
);
router.patch(
  '/:notificationId',
  validationMiddleware(
    notificationValidator.notificationParamsSchema,
    'params',
  ),
  notificationController.markAsRead,
);

// Delete single notification
router.delete(
  '/:notificationId',
  validationMiddleware(
    notificationValidator.notificationParamsSchema,
    'params',
  ),
  notificationController.deleteNotification,
);

export default router;
