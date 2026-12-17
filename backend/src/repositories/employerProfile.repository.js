import EmployerProfile from '../models/EmployerProfile.js';

const findByUserId = async (userId) => {
  if (!userId) return null;
  return EmployerProfile.findOne({
    userId,
  });
};

const findByUser = findByUserId;

const findByUserIds = async (userIds) => {
  if (!Array.isArray(userIds) || userIds.length === 0) return [];

  return EmployerProfile.find({ userId: { $in: userIds } })
    .select('userId companyName industry description location companySize')
    .lean();
};

const create = async (profileData) => {
  const data = { ...profileData };
  if (data.companyName && !data.normalizedCompanyName) {
    data.normalizedCompanyName = data.companyName.toLowerCase().trim();
  }
  return EmployerProfile.create(data);
};

const createOrUpdate = async (userId, profileData) => {
  const updateData = {
    ...profileData,
    userId,
  };

  if (profileData.companyName) {
    updateData.normalizedCompanyName = profileData.companyName.toLowerCase().trim();
  }

  return EmployerProfile.findOneAndUpdate(
    { userId },
    {
      $set: updateData,
    },
    {
      new: true,
      upsert: true,
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );
};

const updateByUserId = async (userId, profileData) => {
  const updateData = { ...profileData };
  if (profileData.companyName) {
    updateData.normalizedCompanyName = profileData.companyName.toLowerCase().trim();
  }

  return EmployerProfile.findOneAndUpdate(
    { userId },
    {
      $set: updateData,
    },
    {
      new: true,
      runValidators: true,
    },
  );
};

const updateByUser = updateByUserId;

const deleteByUserId = async (userId) => {
  return EmployerProfile.findOneAndDelete({
    userId,
  });
};

const deleteByUser = deleteByUserId;

export default {
  findByUserId,
  findByUser,
  findByUserIds,
  create,
  createOrUpdate,
  updateByUserId,
  updateByUser,
  deleteByUserId,
  deleteByUser,
};