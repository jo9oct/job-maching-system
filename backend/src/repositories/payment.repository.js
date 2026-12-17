import Payment from '../models/Payment.js';

const create = async (paymentData) => {
  const data = { ...paymentData };
  if (data.user && !data.userId) {
    data.userId = data.user;
  }
  if (data.userId && !data.user) {
    data.user = data.userId;
  }
  return Payment.create(data);
};

const findById = async (paymentId) =>
  Payment.findById(paymentId);

const findByIdForUser = async (
  paymentId,
  userId,
) =>
  Payment.findOne({
    _id: paymentId,
    $or: [{ user: userId }, { userId }],
  });

const findByTxRef = async (txRef) =>
  Payment.findOne({
    txRef,
  });

const findByChapaReference = async (
  chapaReference,
) =>
  Payment.findOne({
    $or: [{ chapaReference }, { chapaTransactionId: chapaReference }],
  });

const findByUser = async (
  userId,
  {
    page = 1,
    limit = 20,
  } = {},
) => {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.max(1, Math.min(Number(limit) || 20, 100));
  const skip = (pageNum - 1) * limitNum;

  return Payment.find({
    $or: [{ user: userId }, { userId }],
  })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limitNum);
};

const countByUser = async (userId) =>
  Payment.countDocuments({
    $or: [{ user: userId }, { userId }],
  });

const updateById = async (
  paymentId,
  updateData,
) =>
  Payment.findByIdAndUpdate(
    paymentId,
    updateData,
    {
      new: true,
      runValidators: true,
    },
  );

const updateByTxRef = async (
  txRef,
  updateData,
) =>
  Payment.findOneAndUpdate(
    { txRef },
    updateData,
    {
      new: true,
      runValidators: true,
    },
  );

export default {
  create,
  findById,
  findByIdForUser,
  findByTxRef,
  findByChapaReference,
  findByUser,
  countByUser,
  updateById,
  updateByTxRef,
};
