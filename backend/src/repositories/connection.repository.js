import Connection from '../models/Connection.js';
import mongoose from 'mongoose';

const POPULATE_FIELDS =
  'firstName lastName email profilePicture avatar role headline company';

const create = async (connectionData) => {
  const requesterId =
    connectionData.requesterId || connectionData.requester;
  const recipientId =
    connectionData.recipientId || connectionData.recipient;

  return Connection.create({
    ...connectionData,
    requesterId,
    recipientId,
    requester: requesterId,
    recipient: recipientId,
  });
};

const findById = async (connectionId) =>
  Connection.findById(connectionId)
    .populate('requesterId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('requester', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS);

const findBetweenUsers = async (userId, otherUserId) =>
  Connection.findOne({
    $or: [
      { requesterId: userId, recipientId: otherUserId },
      { requesterId: otherUserId, recipientId: userId },
      { requester: userId, recipient: otherUserId },
      { requester: otherUserId, recipient: userId },
    ],
  })
    .populate('requesterId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('requester', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS);

const findPendingRequest = async (requesterId, recipientId) =>
  Connection.findOne({
    $or: [
      { requesterId, recipientId },
      { requester: requesterId, recipient: recipientId },
    ],
    status: 'pending',
  });

const findByUser = async (
  userId,
  {
    status,
    type,
    page = 1,
    limit = 20,
  } = {},
) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));
  const skip = (pageNum - 1) * limitNum;

  let userFilter = {
    $or: [
      { requesterId: userId },
      { recipientId: userId },
      { requester: userId },
      { recipient: userId },
    ],
  };

  if (type === 'sent') {
    userFilter = {
      $or: [{ requesterId: userId }, { requester: userId }],
    };
  } else if (type === 'received') {
    userFilter = {
      $or: [{ recipientId: userId }, { recipient: userId }],
    };
  }

  const filter = { ...userFilter };
  if (status) {
    filter.status = status;
  }

  return Connection.find(filter)
    .sort({ updatedAt: -1 })
    .skip(skip)
    .limit(limitNum)
    .populate('requesterId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('requester', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS);
};

const countByUser = async (
  userId,
  {
    status,
    type,
  } = {},
) => {
  let userFilter = {
    $or: [
      { requesterId: userId },
      { recipientId: userId },
      { requester: userId },
      { recipient: userId },
    ],
  };

  if (type === 'sent') {
    userFilter = {
      $or: [{ requesterId: userId }, { requester: userId }],
    };
  } else if (type === 'received') {
    userFilter = {
      $or: [{ recipientId: userId }, { recipient: userId }],
    };
  }

  const filter = { ...userFilter };
  if (status) {
    filter.status = status;
  }

  return Connection.countDocuments(filter);
};

const findAcceptedUserIds = async (userId) => {
  const connections = await Connection.find({
    status: 'accepted',
    $or: [
      { requesterId: userId },
      { recipientId: userId },
      { requester: userId },
      { recipient: userId },
    ],
  })
    .select('requesterId recipientId requester recipient')
    .lean();

  const userIdString = userId.toString();
  const connectedIds = new Set();

  connections.forEach((connection) => {
    [
      connection.requesterId,
      connection.recipientId,
      connection.requester,
      connection.recipient,
    ].forEach((connectedId) => {
      if (connectedId && connectedId.toString() !== userIdString) {
        connectedIds.add(connectedId.toString());
      }
    });
  });

  return Array.from(connectedIds);
};

const findRecommendationRelationshipIds = async (userId) => {
  const connections = await Connection.find({
    status: { $in: ['accepted', 'pending'] },
    $or: [
      { requesterId: userId },
      { recipientId: userId },
      { requester: userId },
      { recipient: userId },
    ],
  })
    .select('requesterId recipientId requester recipient status')
    .lean();

  const currentUserId = userId.toString();
  const excludedIds = new Set();
  const acceptedIds = new Set();

  connections.forEach((connection) => {
    const requesterId = (
      connection.requesterId || connection.requester
    )?.toString();
    const recipientId = (
      connection.recipientId || connection.recipient
    )?.toString();
    const otherUserId = requesterId === currentUserId
      ? recipientId
      : requesterId;

    if (!otherUserId || otherUserId === currentUserId) return;
    excludedIds.add(otherUserId);
    if (connection.status === 'accepted') acceptedIds.add(otherUserId);
  });

  return {
    excludedIds: Array.from(excludedIds),
    acceptedIds: Array.from(acceptedIds),
  };
};

const findMutualConnectionCounts = async (connectedUserIds, candidateUserIds) => {
  if (!connectedUserIds.length || !candidateUserIds.length) return [];

  const toObjectIds = (ids) => ids
    .filter((id) => mongoose.Types.ObjectId.isValid(id))
    .map((id) => new mongoose.Types.ObjectId(id.toString()));
  const connectedIds = toObjectIds(connectedUserIds);
  const candidateIds = toObjectIds(candidateUserIds);
  if (!connectedIds.length || !candidateIds.length) return [];

  const requester = { $ifNull: ['$requesterId', '$requester'] };
  const recipient = { $ifNull: ['$recipientId', '$recipient'] };

  return Connection.aggregate([
    {
      $match: {
        status: 'accepted',
        $or: [
          { requesterId: { $in: connectedIds }, recipientId: { $in: candidateIds } },
          { recipientId: { $in: connectedIds }, requesterId: { $in: candidateIds } },
          { requester: { $in: connectedIds }, recipient: { $in: candidateIds } },
          { recipient: { $in: connectedIds }, requester: { $in: candidateIds } },
        ],
      },
    },
    {
      $project: {
        requester,
        recipient,
      },
    },
    {
      $project: {
        friendId: {
          $cond: [
            { $in: ['$requester', connectedIds] },
            '$requester',
            '$recipient',
          ],
        },
        candidateId: {
          $cond: [
            { $in: ['$requester', candidateIds] },
            '$requester',
            '$recipient',
          ],
        },
      },
    },
    {
      $group: {
        _id: '$candidateId',
        mutualIds: { $addToSet: '$friendId' },
      },
    },
    {
      $project: {
        _id: 1,
        mutualCount: { $size: '$mutualIds' },
      },
    },
  ]);
};

const updateById = async (connectionId, updateData) =>
  Connection.findByIdAndUpdate(
    connectionId,
    updateData,
    {
      new: true,
      runValidators: true,
    },
  )
    .populate('requesterId', POPULATE_FIELDS)
    .populate('recipientId', POPULATE_FIELDS)
    .populate('requester', POPULATE_FIELDS)
    .populate('recipient', POPULATE_FIELDS);

const deleteById = async (connectionId) =>
  Connection.findByIdAndDelete(connectionId);

export default {
  create,
  findById,
  findBetweenUsers,
  findPendingRequest,
  findByUser,
  countByUser,
  findAcceptedUserIds,
  findRecommendationRelationshipIds,
  findMutualConnectionCounts,
  updateById,
  deleteById,
};
