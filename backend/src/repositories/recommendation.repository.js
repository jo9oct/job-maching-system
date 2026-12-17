import AIRecommendation from '../models/AIRecommendation.js';

const create = async (recommendationData) => {
  return AIRecommendation.create(recommendationData);
};

const createMany = async (recommendations) => {
  return AIRecommendation.insertMany(recommendations);
};

const upsertJobRecommendation = async (recommendationData) => {
  const userId = recommendationData.userId || recommendationData.user;
  const jobId = recommendationData.targetId || recommendationData.job;
  const filter = {
    type: 'job',
    $and: [
      { $or: [{ userId }, { user: userId }] },
      { $or: [{ targetId: jobId }, { job: jobId }] },
    ],
  };
  const existing = await AIRecommendation.findOne(filter)
    .sort({ updatedAt: -1 });

  if (existing?.status === 'dismissed') {
    return null;
  }

  return AIRecommendation.findOneAndUpdate(
    filter,
    {
      $set: {
        ...recommendationData,
        user: userId,
        userId,
        job: jobId,
        targetId: jobId,
        generatedAt: new Date(),
      },
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );
};

const findById = async (recommendationId) => {
  return AIRecommendation.findById(recommendationId)
    .populate('job')
    .populate('user', 'firstName lastName email avatarUrl');
};

const findByUser = async (
  userId,
  {
    limit = 20,
    skip = 0,
    status,
  } = {},
) => {
  const filter = {
    $or: [{ user: userId }, { userId }],
  };

  if (status) {
    filter.status = status;
  }

  return AIRecommendation.find(filter)
    .populate({
      path: 'job',
      select:
        'title description company location employmentType workMode experienceLevel salary skills',
    })
    .sort({
      createdAt: -1,
    })
    .skip(skip)
    .limit(limit)
    .lean();
};

const countByUser = async (
  userId,
  { status } = {},
) => {
  const filter = {
    $or: [{ user: userId }, { userId }],
  };

  if (status) {
    filter.status = status;
  }

  return AIRecommendation.countDocuments(filter);
};

const findLatestByUser = async (userId) => {
  return AIRecommendation.findOne({
    $or: [{ user: userId }, { userId }],
  })
    .populate('job')
    .sort({
      createdAt: -1,
    })
    .lean();
};

const deleteByUser = async (userId) => {
  return AIRecommendation.deleteMany({
    $or: [{ user: userId }, { userId }],
  });
};

export default {
  create,
  createMany,
  upsertJobRecommendation,
  findById,
  findByUser,
  countByUser,
  findLatestByUser,
  deleteByUser,
};
