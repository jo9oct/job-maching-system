import mongoose from 'mongoose';
import Message from '../models/Message.js';

const POPULATE_FIELDS = 'firstName lastName email profilePicture avatar';

const create = async (messageData) => {
  const senderId = messageData.senderId || messageData.sender;
  const recipientId = messageData.recipientId || messageData.recipient;

  return Message.create({
    ...messageData,
    senderId,
    recipientId,
    sender: senderId,
    recipient: recipientId,
  });
};

const findById = async (messageId) =>
  Message.findById(messageId)
    .populate('senderId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('sender', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS)
    .populate('replyTo', 'content senderId messageType attachment createdAt deletedAt');

const updateAttachment = async (messageId, attachment) =>
  Message.findByIdAndUpdate(
    messageId,
    { $set: { attachment } },
    { new: true, runValidators: true },
  );

const findConversation = async (
  userId,
  otherUserId,
  {
    page = 1,
    limit = 50,
  } = {},
) => {
  const skip = (page - 1) * limit;

  return Message.find({
    $or: [
      { senderId: userId, recipientId: otherUserId },
      { senderId: otherUserId, recipientId: userId },
      { sender: userId, recipient: otherUserId },
      { sender: otherUserId, recipient: userId },
    ],
    deletedAt: null,
    deletedFor: { $ne: userId },
  })
    .sort({ createdAt: 1 })
    .skip(skip)
    .limit(limit)
    .populate('senderId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('sender', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS)
    .populate('replyTo', 'content senderId messageType attachment createdAt deletedAt')
    .lean();
};

const countConversation = async (userId, otherUserId) =>
  Message.countDocuments({
    $or: [
      { senderId: userId, recipientId: otherUserId },
      { senderId: otherUserId, recipientId: userId },
      { sender: userId, recipient: otherUserId },
      { sender: otherUserId, recipient: userId },
    ],
    deletedAt: null,
    deletedFor: { $ne: userId },
  });

const findByRecipient = async (
  recipientId,
  {
    page = 1,
    limit = 50,
    unreadOnly = false,
  } = {},
) => {
  const skip = (page - 1) * limit;

  const filter = {
    $or: [
      { recipientId },
      { recipient: recipientId },
    ],
    deletedAt: null,
    deletedFor: { $ne: recipientId },
  };

  if (unreadOnly) {
    filter.readAt = null;
  }

  return Message.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .populate('senderId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('sender', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS)
    .populate('replyTo', 'content senderId messageType attachment createdAt deletedAt');
};

const countByRecipient = async (recipientId, { unreadOnly = false } = {}) => {
  const filter = {
    $or: [
      { recipientId },
      { recipient: recipientId },
    ],
    deletedAt: null,
    deletedFor: { $ne: recipientId },
  };

  if (unreadOnly) {
    filter.readAt = null;
  }

  return Message.countDocuments(filter);
};

const countUnread = async (recipientId) =>
  Message.countDocuments({
    $or: [
      { recipientId },
      { recipient: recipientId },
    ],
    readAt: null,
    deletedAt: null,
    deletedFor: { $ne: recipientId },
  });

const findConversationsList = async (userId) => {
  const userObjId =
    typeof userId === 'string'
      ? new mongoose.Types.ObjectId(userId)
      : userId;

  return Message.aggregate([
    {
      $match: {
        $or: [
          { senderId: userObjId },
          { recipientId: userObjId },
          { sender: userObjId },
          { recipient: userObjId },
        ],
        deletedAt: null,
        deletedFor: { $ne: userObjId },
      },
    },
    {
      $sort: { createdAt: -1 },
    },
    {
      $project: {
        _id: 1,
        content: 1,
        messageType: 1,
        readAt: 1,
        createdAt: 1,
        senderId: { $ifNull: ['$senderId', '$sender'] },
        recipientId: { $ifNull: ['$recipientId', '$recipient'] },
        partnerId: {
          $cond: {
            if: {
              $eq: [{ $ifNull: ['$senderId', '$sender'] }, userObjId],
            },
            then: { $ifNull: ['$recipientId', '$recipient'] },
            else: { $ifNull: ['$senderId', '$sender'] },
          },
        },
      },
    },
    {
      $group: {
        _id: '$partnerId',
        lastMessage: { $first: '$$ROOT' },
        unreadCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$recipientId', userObjId] },
                  { $eq: ['$readAt', null] },
                ],
              },
              1,
              0,
            ],
          },
        },
        totalMessages: { $sum: 1 },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'partner',
      },
    },
    {
      $unwind: {
        path: '$partner',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 0,
        partnerId: '$_id',
        partner: {
          _id: '$partner._id',
          firstName: '$partner.firstName',
          lastName: '$partner.lastName',
          email: '$partner.email',
          profilePicture: '$partner.profilePicture',
          role: '$partner.role',
        },
        lastMessage: {
          _id: '$lastMessage._id',
          content: '$lastMessage.content',
          messageType: '$lastMessage.messageType',
          createdAt: '$lastMessage.createdAt',
          readAt: '$lastMessage.readAt',
          senderId: '$lastMessage.senderId',
          recipientId: '$lastMessage.recipientId',
        },
        unreadCount: 1,
        totalMessages: 1,
      },
    },
    {
      $sort: { 'lastMessage.createdAt': -1 },
    },
  ]);
};

const markAsRead = async (messageId, recipientId) =>
  Message.findOneAndUpdate(
    {
      _id: messageId,
      $or: [
        { recipientId },
        { recipient: recipientId },
      ],
      deletedFor: { $ne: recipientId },
    },
    {
      readAt: new Date(),
    },
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('senderId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('sender', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS);

const markConversationAsRead = async (
  recipientId,
  senderId,
) =>
  Message.updateMany(
    {
      $or: [
        { recipientId, senderId },
        { recipient: recipientId, sender: senderId },
        { recipientId, sender: senderId },
        { recipient: recipientId, senderId },
      ],
      readAt: null,
      deletedAt: null,
      deletedFor: { $ne: recipientId },
    },
    {
      $set: {
        readAt: new Date(),
      },
    },
  );

const markConversationAsUnread = async (
  recipientId,
  senderId,
) => {
  const latestIncoming = await Message.findOne({
    $or: [
      { recipientId, senderId },
      { recipient: recipientId, sender: senderId },
      { recipientId, sender: senderId },
      { recipient: recipientId, senderId },
    ],
    deletedAt: null,
    deletedFor: { $ne: recipientId },
  })
    .sort({ createdAt: -1 })
    .select('_id');

  if (!latestIncoming) {
    return { matchedCount: 0, modifiedCount: 0 };
  }

  return Message.updateOne(
    { _id: latestIncoming._id },
    { $set: { readAt: null } },
  );
};

const deleteConversationForUser = async (
  userId,
  otherUserId,
) =>
  Message.updateMany(
    {
      $or: [
        { senderId: userId, recipientId: otherUserId },
        { senderId: otherUserId, recipientId: userId },
        { sender: userId, recipient: otherUserId },
        { sender: otherUserId, recipient: userId },
      ],
      deletedAt: null,
      deletedFor: { $ne: userId },
    },
    { $addToSet: { deletedFor: userId } },
  );

const deleteById = async (messageId, senderId) =>
  Message.findOneAndDelete({
    _id: messageId,
    $or: [
      { senderId },
      { sender: senderId },
    ],
  });

export default {
  create,
  findById,
  updateAttachment,
  findConversation,
  countConversation,
  findByRecipient,
  countByRecipient,
  countUnread,
  findConversationsList,
  markAsRead,
  markConversationAsRead,
  markConversationAsUnread,
  deleteConversationForUser,
  deleteById,
};
