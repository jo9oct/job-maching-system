import Media from '../models/Media.js';

const create = async (mediaData) =>
  Media.create(mediaData);

const findById = async (mediaId) =>
  Media.findById(mediaId);

const findByIdForUser = async (
  mediaId,
  userId,
) =>
  Media.findOne({
    _id: mediaId,
    user: userId,
  });

const findByUrlForUser = async (
  url,
  userId,
) =>
  Media.findOne({
    url,
    user: userId,
  });

const findByUser = async (
  userId,
  {
    page = 1,
    limit = 20,
    type,
    skip: customSkip,
  } = {},
) => {
  const skip = customSkip !== undefined ? customSkip : (page - 1) * limit;

  const filter = {
    user: userId,
  };

  if (type) {
    filter.resourceType = type === 'document' ? 'raw' : type;
  }

  return Media.find(filter)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);
};

const countByUser = async (
  userId,
  {
    type,
  } = {},
) => {
  const filter = {
    user: userId,
  };

  if (type) {
    filter.resourceType = type === 'document' ? 'raw' : type;
  }

  return Media.countDocuments(filter);
};

const updateById = async (
  mediaId,
  updateData,
) =>
  Media.findByIdAndUpdate(
    mediaId,
    updateData,
    {
      new: true,
      runValidators: true,
    },
  );

const updateByIdForUser = async (
  mediaId,
  userId,
  updateData,
) =>
  Media.findOneAndUpdate(
    {
      _id: mediaId,
      user: userId,
    },
    { $set: updateData },
    {
      new: true,
      runValidators: true,
    },
  );

const deleteById = async (
  mediaId,
  userId,
) =>
  Media.findOneAndDelete({
    _id: mediaId,
    user: userId,
  });

export default {
  create,
  findById,
  findByIdForUser,
  findByUrlForUser,
  findByUser,
  countByUser,
  updateById,
  updateByIdForUser,
  deleteById,
};
