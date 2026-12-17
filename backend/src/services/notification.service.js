import notificationRepository from '../repositories/notification.repository.js';
import {
  getPagination,
  buildPaginationMeta,
} from '../utils/pagination.js';
import {
  emitNotificationCreated,
  emitNotificationRead,
  emitNotificationDeleted,
} from '../events/notification.events.js';

const createError = (message, statusCode = 400) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
};

const getEntityId = (entity) => {
  if (!entity) return null;
  if (typeof entity === 'string') return entity;
  if (entity._id) return entity._id.toString();
  if (typeof entity.toString === 'function') return entity.toString();
  return null;
};

const createNotification = async ({
  user,
  recipientId,
  senderId = null,
  type,
  title,
  message,
  resourceType = null,
  resourceId = null,
  data = {},
  metadata = {},
}) => {
  const targetUser = recipientId || user;

  if (!targetUser || !type || !title || !message) {
    throw createError(
      'Target user, type, title, and message are required.',
      400,
    );
  }

  const notification = await notificationRepository.create({
    recipientId: targetUser,
    user: targetUser,
    senderId,
    type,
    title,
    message,
    resourceType,
    resourceId,
    data: Object.keys(data).length > 0 ? data : metadata,
    metadata: Object.keys(metadata).length > 0 ? metadata : data,
  });

  try {
    emitNotificationCreated(notification);
  } catch (err) {
    // Non-blocking event emission
  }

  return notification;
};

const getNotifications = async ({
  userId,
  page = 1,
  limit = 20,
  unreadOnly = false,
}) => {
  const pagination = getPagination(page, limit);

  const [notifications, total] = await Promise.all([
    notificationRepository.findByUser(userId, {
      skip: pagination.skip,
      limit: pagination.limit,
      unreadOnly,
    }),
    notificationRepository.countByUser(userId, {
      unreadOnly,
    }),
  ]);

  return {
    notifications,
    meta: buildPaginationMeta({
      page: pagination.page,
      limit: pagination.limit,
      total,
    }),
  };
};

const getMyNotifications = async ({
  userId,
  page,
  limit,
  unreadOnly,
}) => {
  return getNotifications({
    userId,
    page,
    limit,
    unreadOnly,
  });
};

const getNotification = async ({
  notificationId,
  userId,
}) => {
  const notification =
    await notificationRepository.findById(notificationId);

  if (!notification) {
    throw createError('Notification not found.', 404);
  }

  const ownerId =
    getEntityId(notification.recipientId) ||
    getEntityId(notification.user);

  if (ownerId && ownerId !== userId.toString()) {
    throw createError(
      'You are not allowed to view this notification.',
      403,
    );
  }

  return notification;
};

const markAsRead = async ({
  userId,
  notificationId,
}) => {
  const notification =
    await notificationRepository.findById(notificationId);

  if (!notification) {
    throw createError('Notification not found.', 404);
  }

  const ownerId =
    getEntityId(notification.recipientId) ||
    getEntityId(notification.user);

  if (ownerId && ownerId !== userId.toString()) {
    throw createError(
      'You are not allowed to modify this notification.',
      403,
    );
  }

  const updatedNotification =
    await notificationRepository.markAsRead(
      notificationId,
      userId,
    );

  try {
    emitNotificationRead(updatedNotification || notification);
  } catch (err) {
    // Non-blocking event emission
  }

  return updatedNotification || notification;
};

const markAllAsRead = async ({ userId }) => {
  const result = await notificationRepository.markAllAsRead(userId);

  return {
    matchedCount: result.matchedCount ?? result.n ?? 0,
    modifiedCount: result.modifiedCount ?? result.nModified ?? 0,
  };
};

const getUnreadCount = async ({ userId }) => {
  return notificationRepository.countUnread(userId);
};

const deleteNotification = async ({
  userId,
  notificationId,
}) => {
  const notification =
    await notificationRepository.findById(notificationId);

  if (!notification) {
    throw createError('Notification not found.', 404);
  }

  const ownerId =
    getEntityId(notification.recipientId) ||
    getEntityId(notification.user);

  if (ownerId && ownerId !== userId.toString()) {
    throw createError(
      'You are not allowed to delete this notification.',
      403,
    );
  }

  await notificationRepository.deleteById(
    notificationId,
    userId,
  );

  try {
    emitNotificationDeleted(notification);
  } catch (err) {
    // Non-blocking event emission
  }

  return notification;
};

export default {
  createNotification,
  getNotifications,
  getMyNotifications,
  getNotification,
  markAsRead,
  markAllAsRead,
  getUnreadCount,
  deleteNotification,
};
