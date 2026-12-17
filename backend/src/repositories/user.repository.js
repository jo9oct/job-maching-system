import User from '../models/User.js';

const create = async (userData) => {
  return User.create(userData);
};

const findById = async (userId) => {
  return User.findById(userId);
};

const findActiveNotificationRecipients = async (userIds) => {
  if (!Array.isArray(userIds) || userIds.length === 0) {
    return [];
  }

  return User.find({
    _id: { $in: userIds },
    status: 'active',
  })
    .select('_id notificationPreferences')
    .lean();
};

const findConnectionRecommendationCandidates = async ({
  excludeIds = [],
  limit = 1000,
} = {}) =>
  User.find({
    _id: { $nin: excludeIds },
    role: { $in: ['job_seeker', 'employer', 'user'] },
    status: 'active',
  })
    .select('_id firstName lastName role roles headline profileImage avatarUrl location lastLogin updatedAt createdAt')
    .sort({ lastLogin: -1, updatedAt: -1, _id: 1 })
    .limit(Math.max(1, Math.min(Number(limit) || 1000, 5000)))
    .lean();

const findByIdWithPassword = async (userId) => {
  return User.findById(userId).select('+passwordHash +password');
};

const findByEmail = async (email) => {
  if (!email) {
    return null;
  }

  return User.findOne({
    email: email.toLowerCase().trim(),
  });
};

const findByEmailWithPassword = async (email) => {
  if (!email) {
    return null;
  }

  return User.findOne({
    email: email.toLowerCase().trim(),
  }).select('+passwordHash +password');
};

const findByVerificationToken = async (verificationToken, email = null) => {
  if (!verificationToken) {
    return null;
  }

  const query = {
    verificationToken: String(verificationToken).trim(),
    verificationTokenExpiresAt: { $gt: Date.now() },
  };

  if (email) {
    query.email = email.toLowerCase().trim();
  }

  return User.findOne(query);
};

const findByResetToken = async (resetToken, email = null) => {
  if (!resetToken) {
    return null;
  }

  const query = {
    resetPasswordToken: String(resetToken).trim(),
    resetpasswordExpiresAt: { $gt: Date.now() },
  };
  if (email) {
    query.email = email.toLowerCase().trim();
  }
  return User.findOne(query);
};

const findOne = async (filter) => {
  return User.findOne(filter);
};

const updateById = async (userId, updateData) => {
  return User.findByIdAndUpdate(userId, updateData, {
    new: true,
    runValidators: true,
  });
};

const deleteById = async (userId) => {
  return User.findByIdAndDelete(userId);
};

const count = async (filter = {}) => {
  return User.countDocuments(filter);
};

const findAll = async ({
  page = 1,
  limit = 20,
  filter = {},
  skip: customSkip,
} = {}) => {
  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const [items, total] = await Promise.all([
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('-passwordHash -password')
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page,
    limit,
  };
};

export default {
  create,
  findById,
  findActiveNotificationRecipients,
  findConnectionRecommendationCandidates,
  findByIdWithPassword,
  findByEmail,
  findByEmailWithPassword,
  findByVerificationToken,
  findByResetToken,
  findOne,
  updateById,
  deleteById,
  count,
  findAll,
};
