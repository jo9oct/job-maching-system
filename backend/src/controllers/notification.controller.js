import asyncHandler from '../utils/asyncHandler.js';
import notificationService from '../services/notification.service.js';
import {
  successResponse,
} from '../utils/response.js';

const getNotifications = asyncHandler(
  async (req, res) => {
    const result =
      await notificationService.getNotifications({
        userId: req.user._id,
        page: req.query.page,
        limit: req.query.limit,
        unreadOnly: req.query.unreadOnly,
      });

    return successResponse(res, {
      statusCode: 200,
      message: 'Notifications retrieved successfully.',
      data: result.notifications,
      meta: result.meta,
    });
  },
);

const getNotification = asyncHandler(
  async (req, res) => {
    const notification =
      await notificationService.getNotification({
        notificationId: req.params.notificationId,
        userId: req.user._id,
      });

    return successResponse(res, {
      statusCode: 200,
      message: 'Notification retrieved successfully.',
      data: notification,
    });
  },
);

const createNotification = asyncHandler(
  async (req, res) => {
    const recipient =
      req.body.recipientId ||
      req.body.user ||
      req.user._id;

    const notification =
      await notificationService.createNotification({
        user: recipient,
        recipientId: recipient,
        senderId: req.user._id,
        type: req.body.type,
        title: req.body.title,
        message: req.body.message,
        resourceType: req.body.resourceType,
        resourceId: req.body.resourceId,
        data: req.body.data || req.body.metadata,
        metadata: req.body.metadata || req.body.data,
      });

    return successResponse(res, {
      statusCode: 201,
      message: 'Notification created successfully.',
      data: notification,
    });
  },
);

const markAsRead = asyncHandler(
  async (req, res) => {
    const notification =
      await notificationService.markAsRead({
        notificationId: req.params.notificationId,
        userId: req.user._id,
      });

    return successResponse(res, {
      statusCode: 200,
      message: 'Notification marked as read.',
      data: notification,
    });
  },
);

const markAllAsRead = asyncHandler(
  async (req, res) => {
    const result =
      await notificationService.markAllAsRead({
        userId: req.user._id,
      });

    return successResponse(res, {
      statusCode: 200,
      message: 'All notifications marked as read.',
      data: result,
    });
  },
);

const getUnreadCount = asyncHandler(
  async (req, res) => {
    const unreadCount =
      await notificationService.getUnreadCount({
        userId: req.user._id,
      });

    return successResponse(res, {
      statusCode: 200,
      message: 'Unread notification count retrieved successfully.',
      data: {
        unreadCount,
      },
    });
  },
);

const deleteNotification = asyncHandler(
  async (req, res) => {
    await notificationService.deleteNotification({
      notificationId: req.params.notificationId,
      userId: req.user._id,
    });

    return successResponse(res, {
      statusCode: 200,
      message: 'Notification deleted successfully.',
      data: null,
    });
  },
);

export default {
  getNotifications,
  getNotification,
  createNotification,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
  deleteNotification,
};
