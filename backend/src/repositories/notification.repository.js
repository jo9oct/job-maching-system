import Notification from '../models/Notification.js';

const SENDER_POPULATE_FIELDS = 'firstName lastName email profilePicture avatar role headline company';
const RECIPIENT_POPULATE_FIELDS = 'firstName lastName email profilePicture avatar';

const create = async (notificationData) => {
  const payload = { ...notificationData };
  if (payload.user && !payload.recipientId) {
    payload.recipientId = payload.user;
  }
  if (payload.recipientId && !payload.user) {
    payload.user = payload.recipientId;
  }
  if (payload.data && !payload.metadata) {
    payload.metadata = payload.data;
  }
  if (payload.metadata && !payload.data) {
    payload.data = payload.metadata;
  }
  return Notification.create(payload);
};

const findById = async (notificationId) =>
  Notification.findById(notificationId)
    .populate('senderId', SENDER_POPULATE_FIELDS)
    .populate('recipientId', RECIPIENT_POPULATE_FIELDS)
    .populate('user', RECIPIENT_POPULATE_FIELDS);

const findByUser = async (
  userId,
  {
    page = 1,
    limit = 20,
    unreadOnly = false,
    skip: customSkip,
  } = {},
) => {
  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const filter = {
    $or: [{ recipientId: userId }, { user: userId }],
  };

  if (unreadOnly) {
    filter.readAt = null;
  }

  return Notification.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('senderId', SENDER_POPULATE_FIELDS);
};

const countByUser = async (
  userId,
  {
    unreadOnly = false,
  } = {},
) => {
  const filter = {
    $or: [{ recipientId: userId }, { user: userId }],
  };

  if (unreadOnly) {
    filter.readAt = null;
  }

  return Notification.countDocuments(filter);
};

const countUnread = async (userId) =>
  Notification.countDocuments({
    $or: [{ recipientId: userId }, { user: userId }],
    readAt: null,
  });

const existsForUserAndResource = async ({
  userId,
  type,
  resourceId,
}) =>
  Notification.exists({
    type,
    resourceId,
    $or: [{ recipientId: userId }, { user: userId }],
  });

const markAsRead = async (
  notificationId,
  userId,
) => {
  const filter = {
    _id: notificationId,
  };

  if (userId) {
    filter.$or = [{ recipientId: userId }, { user: userId }];
  }

  return Notification.findOneAndUpdate(
    filter,
    {
      readAt: new Date(),
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('senderId', SENDER_POPULATE_FIELDS);
};

const markAllAsRead = async (userId) =>
  Notification.updateMany(
    {
      $or: [{ recipientId: userId }, { user: userId }],
      readAt: null,
    },
    {
      $set: {
        readAt: new Date(),
      },
    },
  );

const deleteById = async (
  notificationId,
  userId,
) => {
  const filter = {
    _id: notificationId,
  };

  if (userId) {
    filter.$or = [{ recipientId: userId }, { user: userId }];
  }

  return Notification.findOneAndDelete(filter);
};

export default {
  create,
  findById,
  findByUser,
  countByUser,
  countUnread,
  existsForUserAndResource,
  markAsRead,
  markAllAsRead,
  deleteById,
};
