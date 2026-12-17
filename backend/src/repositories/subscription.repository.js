import Subscription from '../models/Subscription.js';

const create = async (subscriptionData) => {
  const data = { ...subscriptionData };
  if (data.user && !data.userId) {
    data.userId = data.user;
  }
  if (data.userId && !data.user) {
    data.user = data.userId;
  }
  return Subscription.create(data);
};

const findById = async (subscriptionId) =>
  Subscription.findById(subscriptionId);

const findByIdForUser = async (
  subscriptionId,
  userId,
) =>
  Subscription.findOne({
    _id: subscriptionId,
    $or: [{ user: userId }, { userId }],
  });

const findActiveByUser = async (userId) => {
  const now = new Date();
  return Subscription.findOne({
    $and: [
      { $or: [{ user: userId }, { userId }] },
      { status: 'active' },
      {
        $or: [
          { endDate: { $gt: now } },
          { expiresAt: { $gt: now } },
          { endDate: null, expiresAt: null },
        ],
      },
    ],
  }).sort({ endDate: -1, expiresAt: -1, createdAt: -1 });
};

const findLatestByUser = async (userId) =>
  Subscription.findOne({
    $or: [{ user: userId }, { userId }],
  }).sort({ createdAt: -1 });

const findByPayment = async (paymentId) =>
  Subscription.findOne({
    $or: [{ payment: paymentId }, { paymentId }],
  });

const findByTxRef = async (txRef) =>
  Subscription.findOne({ txRef });

const findByUser = async (
  userId,
  {
    page = 1,
    limit = 20,
    status,
  } = {},
) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));
  const skip = (pageNum - 1) * limitNum;

  const filter = {
    $or: [{ user: userId }, { userId }],
  };

  if (status) {
    filter.status = status;
  }

  return Subscription.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum);
};

const countByUser = async (
  userId,
  {
    status,
  } = {},
) => {
  const filter = {
    $or: [{ user: userId }, { userId }],
  };

  if (status) {
    filter.status = status;
  }

  return Subscription.countDocuments(filter);
};

const findMany = async ({
  page = 1,
  limit = 20,
  status,
} = {}) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));
  const skip = (pageNum - 1) * limitNum;

  const filter = {};

  if (status) {
    filter.status = status;
  }

  return Subscription.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum);
};

const count = async ({
  status,
} = {}) => {
  const filter = {};

  if (status) {
    filter.status = status;
  }

  return Subscription.countDocuments(filter);
};

const updateById = async (
  subscriptionId,
  updateData,
) =>
  Subscription.findByIdAndUpdate(
    subscriptionId,
    updateData,
    {
      new: true,
      runValidators: true,
    },
  );

const cancelById = async (
  subscriptionId,
  userId,
) =>
  Subscription.findOneAndUpdate(
    {
      _id: subscriptionId,
      $or: [{ user: userId }, { userId }],
      status: { $in: ['active', 'pending'] },
    },
    {
      status: 'cancelled',
      cancelledAt: new Date(),
      autoRenew: false,
    },
    {
      new: true,
      runValidators: true,
    },
  );

export default {
  create,
  findById,
  findByIdForUser,
  findActiveByUser,
  findLatestByUser,
  findByPayment,
  findByTxRef,
  findByUser,
  countByUser,
  findMany,
  count,
  updateById,
  cancelById,
};
